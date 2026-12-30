"use client";
import { LoadingStatus } from "@/components/activity-mark";

import { Banner } from "@astryxdesign/core/Banner";

import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Step, Stepper } from "@astryxdesign/core/Stepper";
import { Selector } from "@astryxdesign/core/Selector";
import { Card } from "@astryxdesign/core/Card";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { FormCheckbox, FormTextArea, FormTextInput } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { FormEvent, Fragment, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, ShieldCheck } from "@/components/action-icons";
import { ProductGlyph } from "@/components/product-glyph";
import { ModelEditor } from "@/components/model-editor";
import { canVerifyModel, ModelDeploymentControls } from "@/components/model-deployment-controls";
import { api, Deployment } from "@/lib/api";
import { workspaceReturnPath } from "@/lib/workspace-return";
import "./model-settings.css";

export type Connection = {
  id: string;
  name: string;
  provider: string;
  protocol: string;
  endpoint: string;
  config: Record<string, unknown>;
};

const cloudProviders = ["azure_openai", "bedrock", "vertex", "foundry"];

const providers = [
  ["openai", "OpenAI Official", "OpenAI"],
  ["azure_openai", "Azure OpenAI", "OpenAI"],
  ["openai_compatible", "OpenAI Compatible", "OpenAI"],
  ["anthropic", "Anthropic Official", "Anthropic"],
  ["bedrock", "AWS Bedrock Claude", "Anthropic"],
  ["vertex", "Google Vertex Claude", "Anthropic"],
  ["foundry", "Microsoft Foundry Claude", "Anthropic"],
  ["anthropic_compatible", "Anthropic Compatible", "Anthropic"],
];

function SetupFields({ admin, title, children }: { admin: boolean; title: string; children: ReactNode }) {
  if (admin) return <Card padding={5}><FormLayout><Heading level={2}>{title}</Heading>{children}</FormLayout></Card>;
  return <FormLayout className="model-fields">{children}</FormLayout>;
}

export function ModelSettings({ admin = false, requestedReturn = "/app", onReturn }: { admin?: boolean; requestedReturn?: string; onReturn?: () => void }) {
  const t = useT();
  const costHintId = useId();

  const returnTo = workspaceReturnPath(requestedReturn);
  const [step, setStep] = useState<"connection" | "model" | "list">("connection");
  const [connectionRevision, setConnectionRevision] = useState(0);
  const [deploymentRevision, setDeploymentRevision] = useState(0);
  const [selectedConnectionID, setSelectedConnectionID] = useState("");
  const base = admin ? "/api/v1/admin" : "/api/v1";
  const pending = useRef(false);
  const modelInput = useRef<HTMLInputElement>(null);
  const connectionInput = useRef<HTMLButtonElement>(null);
  const addModelButton = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Connection | Deployment | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [provider, setProvider] = useState("openai");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [configError, setConfigError] = useState("");
  const configInput = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"connection" | "deployment" | "refresh" | "">("");
  const [loading, setLoading] = useState(true);

  function showSetup(next: "connection" | "model") {
    setStep(next);
    // Focusing an editor on touch screens can scroll the viewport long after
    // the step switches, dismissing a menu the user has just opened.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const origin = document.activeElement;
    requestAnimationFrame(() => {
      if (document.activeElement !== origin && document.activeElement !== document.body) return;
      (next === "connection" ? connectionInput.current : modelInput.current)?.focus();
    });
  }
  function showList() {
    setStep("list");
    requestAnimationFrame(() => addModelButton.current?.focus());
  }

  const load = useCallback((initial = false, signal?: AbortSignal) => Promise.all([
    api<{ connections: Connection[] }>(`${base}/model-connections`, { signal }),
    api<{ deployments: Deployment[] }>(`${base}/model-deployments`, { signal }),
  ]).then(([c, d]) => {
    if (signal?.aborted) return;
    setConnections(c.connections);
    setDeployments(d.deployments);
    // Only the first successful read chooses the setup step. Later refreshes keep the draft open.
    if (initial) {
      setStep(d.deployments.some(item => item.enabled !== false) ? "list" : c.connections.length ? "model" : "connection");
      setLoading(false);
    }
  }), [base]);

  useEffect(() => {
    const request = new AbortController();
    void load(true, request.signal).catch((reason: unknown) => {
      if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : "模型配置加载失败");
    });
    return () => request.abort();
  }, [load]);

  async function refreshConfiguration() {
    if (pending.current) return;
    pending.current = true;
    setBusy("refresh");
    try {
      await load(loading);
      setError("");
    } catch {
      setError("配置刷新失败，请稍后重试。");
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  async function addConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const data = new FormData(event.currentTarget);
    let config: Record<string, unknown>;
    try {
      config = parseJSON(String(data.get("config") || "{}"));
    } catch {
      setConfigError("Provider config 不是合法 JSON");
      setAdvancedOpen(true);
      requestAnimationFrame(() => configInput.current?.focus());
      return;
    }
    pending.current = true;
    setBusy("connection");
    setError("");
    setMessage("");
    try {
      const saved = await api<Connection>(`${base}/model-connections`, {
        method: "POST",
        body: JSON.stringify({
          name: String(data.get("name") || "").trim() || providers.find(item => item[0] === provider)?.[1] || provider,
          provider,
          endpoint: data.get("endpoint"),
          credential: data.get("credential"),
          config,
        }),
      });
      setConnectionRevision(revision => revision + 1);
      setAdvancedOpen(cloudProviders.includes(provider));
      setConnections(previous => [...previous, saved]);
      setSelectedConnectionID(saved.id);
      showSetup("model");
      setMessage("连接已保存。接下来添加你要使用的模型。");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "模型连接保存失败");
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  async function addDeployment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy("deployment");
    setError("");
    setMessage("");
    try {
      await api<Deployment>(`${base}/model-deployments`, {
        method: "POST",
        body: JSON.stringify({
          connection_id: data.get("connection"),
          name: String(data.get("name") || "").trim() || String(data.get("model") || "").trim(),
          model_id: data.get("model"),
          is_default: data.get("default") === "on",
        }),
      });
      setDeploymentRevision(revision => revision + 1);
      try {
        await load();
        setMessage("模型已保存，可以返回工作区开始任务。");
        if (!admin) showList();
      } catch {
        setError("模型已保存，但列表刷新失败。请刷新配置，无需再次提交。");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "模型保存失败");
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  const selectedConnection = connections.find(item => item.id === selectedConnectionID) || connections[0];
  const needsEndpoint = ["openai_compatible", "anthropic_compatible"].includes(provider);
  const structuredCredential = provider === "bedrock";
  const cloudConfiguration = cloudProviders.includes(provider);
  const hasAvailableModel = deployments.some(item => item.enabled !== false);
  const showListPanel = admin || step === "list" || !hasAvailableModel;

  const savedConnections = (
        <Collapsible className="saved-connections" defaultIsOpen={admin} trigger={<>{t("服务商连接")} ({connections.length})</>}>
        {!admin && <p className="model-provider-note">{t("个人连接仅供自己使用，也可以直接选用管理员提供的共享模型。")}</p>}
        <div className="provider-list">
          {connections.length === 0 ? (
            <p className="muted-block">{t("还没有配置模型连接。")}</p>
          ) : (
            connections.map((item) => (
              <article key={item.id}>
                {admin && <span className="status-dot" aria-label={t("已保存")} />}
                <div>
                  <strong>{item.name}</strong>
                  <small>{providers.find((providerItem) => providerItem[0] === item.provider)?.[1] || item.provider}</small>
                </div>
                {admin && <ContentButton type="button" className="admin-edit" onClick={() => setEditing(item)}><T>{"编辑连接"}</T></ContentButton>}
              </article>
            ))
          )}
        </div>
        {!admin && <div className="model-provider-actions">
          <span><ShieldCheck size={15} aria-hidden />{t("凭证加密保存")}</span>
          <ActionButton label={t("添加连接")} variant="ghost" icon={<Plus size={15} />} type="button" className="text-button" isDisabled={loading || busy !== ""} onClick={() => showSetup("connection")} />
        </div>}
        </Collapsible>
  );
  const savedDeployments = (
        <div className="deployment-list">
          {deployments.map((item) => (
            <article key={item.id}>
              <div className="model-identity">
                {!admin && <ProductGlyph kind="model" size={24} />}
                <div>
                  <div className="model-name">
                    <strong>{item.name}</strong>
                    {!admin && item.shared && <span><T>{"共享"}</T></span>}
                    {!admin && item.is_default && <span><T>{"默认"}</T></span>}
                    {!admin && item.enabled === false && <span><T>{"已停用"}</T></span>}
                  </div>
                  {(admin || item.model_id !== item.name) && <small>{item.model_id}</small>}
                  {item.source === "device" ? <small>{item.device_name ? <>{item.device_name} · </> : null}{t(item.online ? "在线" : "离线")}</small> : null}
                </div>
              </div>
              {admin && <div className="admin-model-actions">{item.is_default && <span><T>{"默认"}</T></span>}{item.enabled === false && <span><T>{"已停用"}</T></span>}{!item.read_only && item.source !== "device" && <ContentButton type="button" className="admin-edit" onClick={() => setEditing(item)}><T>{"编辑模型"}</T></ContentButton>}</div>}
              <ModelDeploymentControls key={[item.id,item.model_id,item.connection_id,item.enabled].join(":")} item={item} admin={admin} onSaved={load} costHintId={admin ? undefined : costHintId} />
            </article>
          ))}
        </div>
  );

  return (
    <>
      <header className="settings-heading">
        <div>
          <h1>{admin ? t("共享模型") : hasAvailableModel ? t("模型") : t("准备你的模型")}</h1>
          {admin && <p>{t("统一配置供所有成员使用的模型。密钥加密保存，不向成员公开。")}</p>}
          {!admin && !loading && !connections.length && !deployments.length && <p>{t("个人连接仅供自己使用，也可以直接选用管理员提供的共享模型。")}</p>}
        </div>
        {admin && <span className="secure-badge"><ShieldCheck /><T>{"凭证加密保存"}</T></span>}
      </header>
      {message && (
        <Banner className="success-banner" status="success" role="status" title={t(message)}
          endContent={onReturn && step === "list" && hasAvailableModel ? <ActionButton type="button" variant="secondary" label={t("返回工作区")} onClick={onReturn} /> : undefined} />
      )}
      {error ? <Banner className="settings-error" status="error" role="alert" title={t(error)} endContent={<ActionButton label={t("刷新配置")} isLoading={busy === "refresh"} loadingLabel={t("正在加载模型配置…")} variant="ghost" type="button" className="text-button" isDisabled={busy !== ""} onClick={refreshConfiguration} />} /> : null}
      {!admin && step !== "list" && !loading && <div className="model-setup-navigation">
        <Stepper className="model-setup-steps" label={t("模型配置步骤")} density="compact"
          activeStep={step === "connection" ? 0 : 1}
          horizontalOptions={{ minimumStepWidth: 140, collapsedVariant: "withLabelAndControls" }}
          onStepClick={index => {
            if (busy) return;
            if (index === 0) showSetup("connection");
            else if (index === 1 && connections.length) showSetup("model");
          }}>
          <Step step={0} label={t("连接服务商")} status={connections.length ? "success" : undefined} isDisabled={Boolean(busy)} />
          <Step step={1} label={t("添加模型")} isDisabled={Boolean(busy) || !connections.length} />
        </Stepper>
        {hasAvailableModel ? <ActionButton label={t("返回模型列表")} variant="ghost" type="button" className="text-button" isDisabled={busy !== ""} onClick={showList} /> : null}
      </div>}
      {loading && !error && <LoadingStatus className="field-help" label={t("正在加载模型配置…")} />}
      <section className={admin ? "settings-grid" : "settings-grid model-setup-grid"}>
        <form key={`connection-${connectionRevision}`} className="model-setup-form" onSubmit={addConnection} hidden={loading || (!admin && step !== "connection")} aria-label={t("服务商连接")} aria-busy={busy === "connection"}>
          <SetupFields admin={admin} title={t("服务商连接")}>
            <Selector label={t("模型服务商")} ref={connectionInput} presentation="adaptive"
              hasSearch value={provider} isDisabled={busy !== "" || loading} onChange={next => {
                setProvider(next);
                setAdvancedOpen(cloudProviders.includes(next));
                setConfigError("");
              }}
              options={providers.map(([value, label, protocol]) => ({ value, label, description: protocol }))} />
            {/* Keep the selector focused, but never reuse another provider's credentials or endpoint. */}
            <Fragment key={provider}>
              <FormTextInput label={t("连接名称（可选）")} name="name" maxLength={120} disabled={busy !== "" || loading} placeholder={providers.find(item => item[0] === provider)?.[1]} />
              {needsEndpoint && <FormTextInput label={t("服务地址（Endpoint）")} description={t("填写服务商提供的完整接口地址。")} name="endpoint" type="url" required disabled={busy !== "" || loading} placeholder={t("https://你的模型服务地址")} />}
              {structuredCredential
                ? <FormTextArea label={t("服务商凭证（JSON）")} description={t("凭证加密保存，仅用于调用你配置的模型服务。")} name="credential" required rows={4} disabled={busy !== "" || loading} autoComplete="off" placeholder={t("填写服务商要求的 JSON 凭证")} />
                : <FormTextInput label={provider === "vertex" ? "Access Token" : "API Key"} description={t("凭证加密保存，仅用于调用你配置的模型服务。")} name="credential" type="password" required disabled={busy !== "" || loading} autoComplete="off" placeholder={t("粘贴你的 API Key")} />}
              <Collapsible className="model-advanced" isOpen={advancedOpen} onOpenChange={setAdvancedOpen} trigger={
                <span className="model-advanced-label">
                  <span><T>{"高级设置"}</T></span>{" "}
                  <small><T>{"自定义地址与服务商参数"}</T></small>
                </span>
              }>
                <FormLayout>
                  {!needsEndpoint && <FormTextInput label={t("自定义服务地址（可选）")} name="endpoint" type="url" disabled={busy !== "" || loading} placeholder={cloudConfiguration ? t("留空由服务商参数生成") : t("留空使用官方地址")} />}
                  <FormTextArea ref={configInput} label={t("服务商参数（JSON）")}
                    status={configError ? { type: "error", message: t(configError) } : undefined} onChange={() => setConfigError("")}
                    description={t("按服务商要求填写，例如云服务的区域、项目或 API 版本；无需额外参数时保留空对象。")} name="config" rows={3} defaultValue="{}" disabled={busy !== "" || loading} />
                </FormLayout>
              </Collapsible>
            </Fragment>
            <footer><ActionButton isLoading={busy === "connection"} label={admin ? t("保存连接") : t("保存连接，继续")} loadingLabel={t("保存中…")} variant="primary" icon={<Plus />} isDisabled={busy !== "" || loading} type="submit" /></footer>
          </SetupFields>
        </form>
        <form key={`deployment-${deploymentRevision}`} className="model-setup-form" onSubmit={addDeployment} hidden={loading || (!admin && step !== "model")} aria-label={t("添加模型")} aria-busy={busy === "deployment"}>
          <SetupFields admin={admin} title={t("添加模型")}>
            <Selector label={t("连接")} aria-label={t("连接")} htmlName="connection" isRequired presentation="adaptive"
              placeholder={t("选择连接")} value={selectedConnection?.id} onChange={setSelectedConnectionID}
              isDisabled={busy !== "" || loading || !connections.length} hasSearch={connections.length > 6}
              options={connections.map(item => ({ value: item.id, label: item.name }))} />
            <FormTextInput label={t("显示名称（可选）")} name="name" maxLength={120} disabled={busy !== "" || loading} placeholder={t("留空使用 Model ID，例如 Claude Sonnet")} />
            <FormTextInput label="Model ID" ref={modelInput} name="model" required maxLength={240} disabled={busy !== "" || loading} placeholder={t("填写服务商提供的模型标识")} description={t("从服务商控制台复制模型标识。Azure OpenAI 使用部署名称；它与上面的显示名称不同。")} />
            <FormCheckbox key={deployments.length === 0 ? "first-model" : "additional-model"} name="default"
              label={admin ? t("设为系统默认模型") : t("设为个人默认模型")} defaultChecked={deployments.length === 0} disabled={busy !== "" || loading} />
            <footer><ActionButton isLoading={busy === "deployment"} label={t("保存模型")} loadingLabel={t("保存中…")} variant="primary" icon={<Plus />} isDisabled={busy !== "" || loading || connections.length === 0} type="submit" /></footer>
          </SetupFields>
        </form>
      </section>
      {!loading && (admin || deployments.length > 0 || connections.length > 0) && <section hidden={!showListPanel} className={`saved-section ${admin ? "" : "personal-model-list"}`}>
        {(admin || deployments.length > 0) && <header className="model-list-toolbar">
          <div>
            <h2>{admin ? t("已保存的配置") : t("已保存的模型")}</h2>
            {!admin && deployments.some(canVerifyModel) && <p id={costHintId} className="model-cost-hint">{t("验证连接会向服务商发送一次短文本请求，可能产生费用。")}</p>}
          </div>
          {!admin && step === "list" && <ActionButton label={t("添加模型")} variant="primary" icon={<Plus size={16} />} type="button" isDisabled={busy !== ""} ref={addModelButton} onClick={() => showSetup(connections.length ? "model" : "connection")} />}
        </header>}
        {admin ? savedConnections : null}
        {savedDeployments}
        {!admin ? savedConnections : null}
        {!admin && hasAvailableModel && step === "list" && !onReturn && <div className="model-ready">
          <p><T>{"配置已保存；实际调用将在任务运行时确认。"}</T></p>
          <Link href={returnTo}><T>{"返回工作区"}</T><ArrowRight size={15} aria-hidden /></Link>
        </div>}
      </section>}
      {editing && <ModelEditor item={editing} connections={connections} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setMessage("配置已更新"); try { await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : "刷新失败"); } }} />}
    </>
  );
}

function parseJSON(value: string): Record<string, unknown> {
  try {
    const result: unknown = JSON.parse(value);
    if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("配置必须是 JSON 对象");
    return result as Record<string, unknown>;
  } catch {
    throw new Error("Provider config 不是合法 JSON");
  }
}
