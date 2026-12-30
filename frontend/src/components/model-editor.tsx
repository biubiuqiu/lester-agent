"use client";
import { Banner } from "@astryxdesign/core/Banner";

import { Selector } from "@astryxdesign/core/Selector";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Dialog } from "@astryxdesign/core/Dialog";
import { FormCheckbox, FormTextInput, FormTextArea } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { FormEvent, useRef, useState } from "react";
import { X } from "@/components/action-icons";
import { api, type Deployment } from "@/lib/api";
import type { Connection } from "./model-settings";

export function ModelEditor({ item, connections, onClose, onSaved }: { item: Connection | Deployment; connections: Connection[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const t = useT();

  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const deployment = "model_id" in item ? item : null;
  const connection = "provider" in item ? item : null;
  const [connectionId, setConnectionId] = useState(deployment?.connection_id || connections[0]?.id || "");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      const body = deployment ? { name: data.get("name"), connection_id: data.get("connection"), model_id: data.get("model"), enabled: data.get("enabled") === "on", is_default: data.get("default") === "on" } : { name: data.get("name"), endpoint: data.get("endpoint"), credential: data.get("credential"), config: JSON.parse(String(data.get("config") || "{}")) };
      if ("config" in body && (!body.config || typeof body.config !== "object" || Array.isArray(body.config))) throw new Error("配置必须是 JSON 对象");
      await api(`/api/v1/admin/${deployment ? "model-deployments" : "model-connections"}/${item.id}`, { method: "PATCH", body: JSON.stringify(body) });
      await onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "保存失败"); }
    finally { pending.current = false; setBusy(false); }
  }
  return <Dialog className="admin-dialog" isOpen purpose="form" width={520} maxHeight="calc(100dvh - 24px)" aria-label={deployment ? t("编辑共享模型") : t("编辑模型连接")} onOpenChange={open => { if (!open && !pending.current) onClose(); }}><form onSubmit={save}>
    <header><h2>{deployment ? t("编辑共享模型") : t("编辑模型连接")}</h2><ContentButton type="button" aria-label={t("关闭")} disabled={busy} onClick={onClose}><X size={20} /></ContentButton></header>
    {error && <Banner className="settings-error" status="error" role="alert" title={t(error)} />}
    <FormLayout>
      <FormTextInput label={t("名称")} name="name" required maxLength={120} defaultValue={item.name} autoFocus />
      {deployment && <>
        <Selector label={t("连接")} aria-label={t("连接")} htmlName="connection" isRequired presentation="adaptive"
          value={connectionId} onChange={setConnectionId} isDisabled={busy}
          options={connections.map(item => ({ value: item.id, label: item.name }))} />
        <FormTextInput label="Model ID" name="model" required maxLength={240} defaultValue={deployment.model_id} />
        <FormCheckbox name="enabled" defaultChecked={deployment.enabled} label={t("启用模型")} />
        <FormCheckbox name="default" defaultChecked={deployment.is_default} label={t("设为系统默认模型")} />
        <p className="admin-help"><T>{"停用后，成员无法再使用此模型发起请求，历史会话会保留。已开始的请求不受影响。"}</T></p>
      </>}
      {connection && <>
        <p className="admin-help"><T>{"服务商："}</T>{connection.provider}</p>
        <FormTextInput label="Endpoint" name="endpoint" defaultValue={connection.endpoint} />
        <FormTextArea label={t("新凭证（留空保留原凭证）")} name="credential" rows={3} autoComplete="off" placeholder={t("不会显示已保存的密钥")} />
        <FormTextArea label="Provider config JSON" name="config" rows={4} defaultValue={JSON.stringify(connection.config || {}, null, 2)} />
      </>}
    </FormLayout>
    <footer><ContentButton type="button" disabled={busy} onClick={onClose}><T>{"取消"}</T></ContentButton><ActionButton label={t("保存")} loadingLabel={t("保存中…")} variant="primary" isDisabled={busy || Boolean(deployment && !connections.some(item => item.id === connectionId))} isLoading={busy} type="submit" /></footer>
  </form></Dialog>;
}
