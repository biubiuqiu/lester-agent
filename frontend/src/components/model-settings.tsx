"use client";

import { Banner } from "@astryxdesign/core/Banner";

import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Step, Stepper } from "@astryxdesign/core/Stepper";
import { NativeSelect } from "@/components/ui/native-select";
import { FormCheckbox, FormTextArea, FormTextInput } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, ShieldCheck } from "lucide-react";
import { ProductGlyph } from "./product-glyph";
import { ModelEditor } from "@/components/model-editor";
import { ModelDeploymentControls } from "@/components/model-deployment-controls";
import { api, Deployment } from "@/lib/api";
import { workspaceReturnPath } from "@/lib/workspace-return";

export type Connection = {
  id: string;
  name: string;
  provider: string;
  protocol: string;
  endpoint: string;
  config: Record<string, unknown>;
};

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

export function ModelSettings({ admin = false, requestedReturn = "/app" }: { admin?: boolean; requestedReturn?: string }) {
  const t = useT();

  const returnTo = workspaceReturnPath(requestedReturn);
  const [step, setStep] = useState<"connection" | "model" | "list">("connection");
  const [connectionRevision, setConnectionRevision] = useState(0);
  const [deploymentRevision, setDeploymentRevision] = useState(0);
  const [selectedConnectionID, setSelectedConnectionID] = useState("");
  const base = admin ? "/api/v1/admin" : "/api/v1";
  const pending = useRef(false);
  const modelInput = useRef<HTMLInputElement>(null);
  const connectionInput = useRef<HTMLSelectElement>(null);
  const addModelButton = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Connection | Deployment | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [provider, setProvider] = useState("openai");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"connection" | "deployment" | "">("");
  const [loading, setLoading] = useState(true);

  function showSetup(next: "connection" | "model") {
    setStep(next);
    requestAnimationFrame(() => (next === "connection" ? connectionInput.current : modelInput.current)?.focus());
  }
  function showList() {
    setStep("list");
    requestAnimationFrame(() => addModelButton.current?.focus());
  }

  async function load() {
    const [c, d] = await Promise.all([
      api<{ connections: Connection[] }>(`${base}/model-connections`),
      api<{ deployments: Deployment[] }>(`${base}/model-deployments`),
    ]);
    setConnections(c.connections);
    setDeployments(d.deployments);
  }

  useEffect(() => {
    let active = true;
    void Promise.all([
      api<{ connections: Connection[] }>(`${base}/model-connections`),
      api<{ deployments: Deployment[] }>(`${base}/model-deployments`),
    ]).then(([c, d]) => {
      if (!active) return;
      setConnections(c.connections);
      setDeployments(d.deployments);
      setStep(d.deployments.some(item => item.enabled !== false) ? "list" : c.connections.length ? "model" : "connection");
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "模型配置加载失败");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base]);

  async function addConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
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
          config: parseJSON(String(data.get("config") || "{}")),
        }),
      });
      setConnectionRevision(revision => revision + 1);
      setConnections(previous => [...previous, saved]);
      setSelectedConnectionID(saved.id);
      setStep("model");
      setMessage("连接已保存。接下来添加你要使用的模型。");
      requestAnimationFrame(() => modelInput.current?.focus());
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
      setMessage("模型已保存，可以返回工作区开始任务。");
      try {
        await load();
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
  const cloudConfiguration = ["azure_openai", "bedrock", "vertex", "foundry"].includes(provider);
  const hasAvailableModel = deployments.some(item => item.enabled !== false);

  const savedConnections = (
        <Collapsible className="saved-connections" defaultIsOpen={admin} trigger={<><T>{"服务商连接 ·"}</T>{connections.length}</>}>
        <div className="provider-list">
          {connections.length === 0 ? (
            <p className="muted-block">{loading ? t("正在载入…") : t("还没有配置模型连接。")}</p>
          ) : (
            connections.map((item) => (
              <article key={item.id}>
                <span className="status-dot" aria-label={t("已保存")} />
                <div>
                  <strong>{item.name}</strong>
                  <small>{providers.find((providerItem) => providerItem[0] === item.provider)?.[1] || item.provider}</small>
                </div>
                {admin && <ContentButton type="button" className="admin-edit" onClick={() => setEditing(item)}><T>{"编辑连接"}</T></ContentButton>}
              </article>
            ))
          )}
        </div>
        {!admin ? <ActionButton label={t("添加连接")} variant="ghost" icon={<Plus size={15} />} type="button" className="text-button" isDisabled={loading || busy !== ""} onClick={() => showSetup("connection")} /> : null}
        </Collapsible>
  );
  const savedDeployments = (
        <div className="deployment-list">
          {deployments.map((item) => (
            <article key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <small>{item.model_id}</small>
                {item.source === "device" ? <small>{item.device_name ? <>{item.device_name} · </> : null}{t(item.online ? "在线" : "离线")}</small> : null}
              </div>
              <div className="admin-model-actions">{item.shared && !admin && <span><T>{"共享"}</T></span>}{item.is_default && <span><T>{"默认"}</T></span>}{item.enabled === false && <span><T>{"已停用"}</T></span>}{admin && !item.read_only && item.source !== "device" && <ContentButton type="button" className="admin-edit" onClick={() => setEditing(item)}><T>{"编辑模型"}</T></ContentButton>}</div>
              <ModelDeploymentControls key={[item.id,item.model_id,item.connection_id,item.enabled].join(":")} item={item} admin={admin} onSaved={load} />
            </article>
          ))}
        </div>
  );

  return (
    <>
      <header className="settings-heading">
        <div>
          <p className="eyebrow">{admin ? "Administration / Models" : "Settings / Models"}</p>
          <h1>{admin ? t("共享模型") : hasAvailableModel ? t("模型") : t("准备你的模型")}</h1>
          <p>{admin ? t("统一配置供所有成员使用的模型。密钥加密保存，不向成员公开。") : t("个人连接仅供自己使用，也可以直接选用管理员提供的共享模型。")}</p>
        </div>
        <span className="secure-badge">
          <ShieldCheck /><T>{"凭证加密保存"}</T></span>
      </header>
      {message && (
        <Banner className="success-banner" status="success" role="status" title={t(message)} />
      )}
      {error ? <Banner className="settings-error" status="error" role="alert" title={t(error)} endContent={<ActionButton label={t("刷新配置")} variant="ghost" type="button" className="text-button" isDisabled={busy !== ""} onClick={async () => { setError(""); try { await load(); } catch { setError("配置刷新失败，请稍后重试。"); } }} />} /> : null}
      {!admin && <>
        {step !== "list" && !loading ? <div className="model-setup-navigation">
        <Stepper className="model-setup-steps" label={t("模型配置步骤")} density="compact"
          activeStep={step === "connection" ? 0 : 1}
          horizontalOptions={{ minimumStepWidth: 140, collapsedVariant: "withLabelAndControls" }}
          onStepClick={index => {
            if (busy) return;
            if (index === 0) showSetup("connection");
            else if (index === 1 && connections.length) showSetup("model");
          }}>
          <Step step={0} label={t("连接服务商")} status={connections.length ? "success" : undefined} isDisabled={Boolean(busy)} />
          <Step step={1} label={t("添加模型")} status={hasAvailableModel ? "success" : undefined} isDisabled={Boolean(busy) || !connections.length} />
          <Step step={2} label={t("开始任务")} isDisabled />
        </Stepper>
        {hasAvailableModel ? <ActionButton label={t("返回模型列表")} variant="ghost" type="button" className="text-button" isDisabled={busy !== ""} onClick={showList} /> : null}
        </div> : null}
        {hasAvailableModel && step === "list" && <div className="model-ready"><div><strong><T>{"可以开始任务了"}</T></strong><p><T>{"配置已保存；实际调用将在任务运行时确认。"}</T></p></div><Link className="primary-button" href={returnTo}><T>{"返回工作区"}</T><ArrowRight size={16} /></Link></div>}
      </>}
      {loading && <p role="status" className="field-help"><T>{"正在加载模型配置…"}</T></p>}
      <section className={admin ? "settings-grid" : "settings-grid model-setup-grid"}>
        <form key={`connection-${connectionRevision}`} className="settings-card" onSubmit={addConnection} hidden={loading || (!admin && step !== "connection")} aria-label={t("服务商连接")} aria-busy={busy === "connection"}>
          <header>
            <span className="card-icon">
              <ProductGlyph kind="connections" size={28} />
            </span>
            <div>
              <h2><T>{"服务商连接"}</T></h2>
              <p><T>{"端点、协议与密钥"}</T></p>
            </div>
          </header>
          <label className="field">
            <T>{"模型服务商"}</T><NativeSelect ref={connectionInput} value={provider} disabled={busy !== "" || loading} onChange={(event) => setProvider(event.target.value)}>
              {providers.map(([value, label, protocol]) => (
                <option key={value} value={value}>
                  {label} · {protocol}
                </option>
              ))}
            </NativeSelect>
          </label>
          <FormTextInput fieldClassName="field" label={t("连接名称（可选）")} name="name" maxLength={120} disabled={busy !== "" || loading} placeholder={providers.find(item => item[0] === provider)?.[1]} />
          {needsEndpoint && <FormTextInput fieldClassName="field" label={t("服务地址（Endpoint）")} description={t("填写服务商提供的完整接口地址。")} name="endpoint" type="url" required disabled={busy !== "" || loading} placeholder={t("https://你的模型服务地址")} />}
          {structuredCredential
            ? <FormTextArea fieldClassName="field" label={t("服务商凭证（JSON）")} description={t("凭证加密保存，仅用于调用你配置的模型服务。")} name="credential" required rows={4} disabled={busy !== "" || loading} autoComplete="off" placeholder={t("填写服务商要求的 JSON 凭证")} />
            : <FormTextInput fieldClassName="field" label={provider === "vertex" ? "Access Token" : "API Key"} description={t("凭证加密保存，仅用于调用你配置的模型服务。")} name="credential" type="password" required disabled={busy !== "" || loading} autoComplete="off" placeholder={t("粘贴你的 API Key")} />}
          <Collapsible className="model-advanced" key={provider} defaultIsOpen={cloudConfiguration} trigger={
            <span className="model-advanced-label">
              <span><T>{"高级设置"}</T></span>{" "}
              <small><T>{"自定义地址与服务商参数"}</T></small>
            </span>
          }>
            {!needsEndpoint && <FormTextInput fieldClassName="field" label={t("自定义服务地址（可选）")} name="endpoint" type="url" disabled={busy !== "" || loading} placeholder={cloudConfiguration ? t("留空由服务商参数生成") : t("留空使用官方地址")} />}
            <FormTextArea fieldClassName="field" label={t("服务商参数（JSON）")} description={t("按服务商要求填写，例如云服务的区域、项目或 API 版本；无需额外参数时保留空对象。")} name="config" rows={3} defaultValue="{}" disabled={busy !== "" || loading} />
          </Collapsible>
          <ActionButton label={busy === "connection" ? t("保存中…") : admin ? t("保存连接") : t("保存连接，继续")} variant="primary" icon={<Plus />} isDisabled={busy !== "" || loading} type="submit" />
        </form>
        <form key={`deployment-${deploymentRevision}`} className="settings-card" onSubmit={addDeployment} hidden={loading || (!admin && step !== "model")} aria-label={t("添加模型")} aria-busy={busy === "deployment"}>
          <header>
            <span className="card-icon">
              <ProductGlyph kind="model" size={28} />
            </span>
            <div>
              <h2><T>{"添加模型"}</T></h2>
              <p><T>{"选择连接，填写模型标识"}</T></p>
            </div>
          </header>
          <label className="field">
            <T>{"连接"}</T><NativeSelect name="connection" required disabled={busy !== "" || loading} value={selectedConnection?.id || ""} onChange={event => setSelectedConnectionID(event.target.value)}>
              <option value=""><T>{"选择连接"}</T></option>
              {connections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <FormTextInput fieldClassName="field" label={t("显示名称（可选）")} name="name" maxLength={120} disabled={busy !== "" || loading} placeholder={t("留空使用 Model ID，例如 Claude Sonnet")} />
          <FormTextInput fieldClassName="field" label="Model ID" ref={modelInput} name="model" required maxLength={240} disabled={busy !== "" || loading} placeholder={t("填写服务商提供的模型标识")} description={t("从服务商控制台复制模型标识。Azure OpenAI 使用部署名称；它与上面的显示名称不同。")} />
          <FormCheckbox key={deployments.length === 0 ? "first-model" : "additional-model"} name="default"
            label={admin ? t("设为系统默认模型") : t("设为个人默认模型")} defaultChecked={deployments.length === 0} disabled={busy !== "" || loading} />
          <ActionButton label={busy === "deployment" ? t("保存中…") : t("保存模型")} variant="primary" icon={<Plus />} isDisabled={busy !== "" || loading || connections.length === 0} type="submit" />
        </form>
      </section>
      <section className={`saved-section ${admin ? "" : "personal-model-list"}`}>
        <header className="model-list-toolbar"><h2>{admin ? t("已保存的配置") : t("已保存的模型")}</h2>{!admin && step === "list" ? <ActionButton label={t("添加模型")} variant="primary" icon={<Plus size={16} />} type="button" isDisabled={loading || busy !== ""} ref={addModelButton} onClick={() => showSetup(connections.length ? "model" : "connection")} /> : null}</header>
        {admin ? savedConnections : null}
        {savedDeployments}
        {!admin ? savedConnections : null}
      </section>
      {editing && <ModelEditor item={editing} connections={connections} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setMessage("配置已更新"); try { await load(); } catch (reason) { setError(reason instanceof Error ? reason.message : "刷新失败"); } }} />}
    </>
  );
}

function parseJSON(value: string) {
  try {
    const result: unknown = JSON.parse(value);
    if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("配置必须是 JSON 对象");
    return result;
  } catch {
    throw new Error("Provider config 不是合法 JSON");
  }
}
