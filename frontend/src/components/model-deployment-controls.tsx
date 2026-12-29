"use client";
import { Banner } from "@astryxdesign/core/Banner";

import { Collapsible } from "@astryxdesign/core/Collapsible";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { ActionButton } from "@/components/action-button";

import { FormEvent, useEffect, useRef, useState } from "react";
import { T, useT } from "@/components/i18n";
import { api, type Deployment, type ModelVerification } from "@/lib/api";

const budgetRefreshError = "预算已保存，但列表刷新失败。请刷新配置。";
const verificationErrors: Record<string, string> = {
  authentication: "验证失败：请检查服务商凭证。",
  rate_limit: "验证失败：服务商限流，请稍后再试。",
  context_length_exceeded: "验证失败：服务商拒绝了请求长度。",
  cancelled: "验证已取消。",
  transport: "验证失败：无法连接服务商。",
  protocol: "验证失败：服务商返回格式不兼容。",
};

export function canVerifyModel(item: Deployment) {
  return item.enabled !== false && (item.source !== "device" || item.online === true);
}

export function ModelDeploymentControls({ item, admin, onSaved, costHintId }: { item: Deployment; admin: boolean; onSaved: () => Promise<void>; costHintId?: string }) {
  const t = useT();
  const base = admin ? "/api/v1/admin" : "/api/v1";
  const canVerify = canVerifyModel(item);
  const canEditBudget = !item.read_only && item.source !== "device" && (!item.shared || admin);
  const [checking, setChecking] = useState(false);
  const [budgetAction, setBudgetAction] = useState<"save" | "refresh" | null>(null);
  const saving = budgetAction !== null;
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const pendingCheck = useRef(false);
  const pendingSave = useRef(false);
  const abortCheck = useRef<AbortController | null>(null);
  useEffect(() => () => abortCheck.current?.abort(), []);

  async function verify() {
    if (pendingCheck.current || pendingSave.current || !canVerify) return;
    pendingCheck.current = true;
    setChecking(true); setNotice(""); setError("");
    const controller = new AbortController();
    abortCheck.current = controller;
    try {
      const result = await api<ModelVerification>(`${base}/model-deployments/${item.id}/test`, { method: "POST", signal: controller.signal });
      if (controller.signal.aborted) return;
      if (result.ok && result.verified && result.status === "verified_text_call" && result.capability_scope === "text_call_only") {
        setNotice("文本调用已验证；工具与附件尚未验证。");
      } else {
        setError(verificationErrors[result.error_kind || ""] || "验证失败，请检查模型与服务商配置。");
      }
    } catch {
      if (!controller.signal.aborted) setError("验证结果未确认，请稍后再试。");
    } finally {
      if (!controller.signal.aborted) setChecking(false);
      pendingCheck.current = false;
    }
  }

  // A confirmed budget write is complete even if the following read fails.
  // Retry only the read and keep the entered limits in place.
  async function refreshAfterSave() {
    try { await onSaved(); setError(""); setNotice("模型预算已保存。"); }
    catch { setError(budgetRefreshError); }
  }

  async function retryRefresh() {
    if (pendingSave.current || pendingCheck.current) return;
    pendingSave.current = true;
    setBudgetAction("refresh");
    try { await refreshAfterSave(); }
    finally { pendingSave.current = false; setBudgetAction(null); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingSave.current || pendingCheck.current || !canEditBudget) return;
    const form = new FormData(event.currentTarget);
    const budget = Object.fromEntries(["context_window", "output_reserve", "policy_window"].map(name => [name, form.get(name) ? Number(form.get(name)) : NaN]));
    if (Object.values(budget).some(value => !Number.isSafeInteger(value) || value < 0 || value > 2147483647)) {
      setError("预算必须为非负整数。"); return;
    }
    pendingSave.current = true;
    setBudgetAction("save"); setNotice(""); setError("");
    try {
      await api(`${base}/model-deployments/${item.id}`, { method: "PATCH", body: JSON.stringify(budget) });
      await refreshAfterSave();
    } catch { setError("模型预算保存失败，请稍后重试。"); }
    finally { pendingSave.current = false; setBudgetAction(null); }
  }

  return <div className="model-deployment-controls">
    <ActionButton label={t("验证连接")} isLoading={checking} loadingLabel={t("正在验证文本调用…")} variant={admin ? "ghost" : "secondary"} type="button" className="text-button"
      aria-describedby={canVerify ? costHintId : undefined} isDisabled={checking || saving || !canVerify} onClick={verify} />
    {admin && <small className="field-help"><T>{"会向服务商发送一次短文本请求，可能产生费用。"}</T></small>}
    {item.source === "device" ? <small className="field-help"><T>{"请在桌面客户端管理此模型。"}</T></small> : null}
    {notice && <p role="status" className="field-help">{t(notice)}</p>}
    {error && <Banner className="settings-error" status="error" role="alert" title={t(error)}
      endContent={error === budgetRefreshError ? <ActionButton label={t("刷新配置")} type="button" variant="ghost" className="text-button"
        isLoading={budgetAction === "refresh"} loadingLabel={t("正在加载模型配置…")} isDisabled={saving || checking} onClick={retryRefresh} /> : undefined} />}
    {canEditBudget && <Collapsible className="model-budget-settings" defaultIsOpen={false} trigger={<><T>{"上下文预算"}</T></>}>
      <form onSubmit={save} aria-label={t("上下文预算")} aria-busy={saving}>
        <BudgetField label={t("模型上下文窗口（tokens）")} name="context_window" defaultValue={item.context_window || 0} disabled={saving} />
        <BudgetField label={t("输出预留（tokens）")} name="output_reserve" defaultValue={item.output_reserve || 0} disabled={saving} />
        <BudgetField label={t("本地上下文策略（tokens）")} name="policy_window" defaultValue={item.policy_window || 0} disabled={saving} />
        <p className="field-help"><T>{"0 表示窗口未知、自动预留或默认 64k 策略。策略预算不代表模型上限，预留不会限制普通回复长度。"}</T></p>
        <ActionButton label={t("保存预算")} isLoading={budgetAction === "save"} loadingLabel={t("保存中…")} variant="ghost" type="submit" className="text-button" isDisabled={saving || checking} />
      </form>
    </Collapsible>}
  </div>;
}

function BudgetField({ label, name, defaultValue, disabled }: { label: string; name: string; defaultValue: number; disabled: boolean }) {
  const [value, setValue] = useState<number | null>(defaultValue);
  return <NumberInput label={label} containerClassName="field" htmlName={name} min={0} max={2147483647} step={1}
    value={value} onChange={setValue} hasClear isDisabled={disabled} />;
}
