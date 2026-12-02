"use client";
import { FileInput } from "@astryxdesign/core/FileInput";
import { DraftSendButton } from "./chat-draft-input";

import { ActionButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";



import { ContextInput, useContextReferences } from "./context-input";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Text } from "@astryxdesign/core/Text";
import { Grid } from "@astryxdesign/core/Grid";
import { VStack, HStack } from "@astryxdesign/core/Layout";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Selector } from "@astryxdesign/core/Selector";
import { Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAnimatedLayout } from "@astryxdesign/core/hooks";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { api, type Agent, type Conversation, type Deployment, type UserProfile } from "@/lib/api";
import { appendAttachments } from "@/lib/attachments";
import { PendingAttachments } from "./pending-attachments";
import { readView, updateView, viewKey } from "@/lib/conversation-view-state";
import { mentionPayload } from "@/lib/mentions";
import { defaultChatPermission } from "@/lib/message-submission";
import { startConversation } from "@/lib/start-conversation";
import { PermissionMode } from "./permission-mode";
import { ProductGlyph } from "./product-glyph";

export function NewConversationComposer({ deployments, user, projectId, projectName, initialAgentSlug }: { deployments: Deployment[]; user: UserProfile; projectId?:string; projectName?:string; initialAgentSlug?: string }) {
  const t = useT();

  const router = useRouter();
  const storageKey = viewKey(user.user_id, user.workspace_id, `new.${projectId || "default"}`);
  const [contexts, setContexts] = useContextReferences(storageKey);
  const [text, setText] = useState(() => readView(storageKey).text);
  const [files, setFiles] = useState<File[]>(() => readView(storageKey).files);
  const [missing, setMissing] = useState(() => readView(storageKey).missingFiles);
  const [model, setModel] = useState(deployments.find((item) => item.is_default)?.id || deployments[0]?.id || "");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentSlug, setAgentSlug] = useState(initialAgentSlug || readView(storageKey).agentSlug);
  const executionMode = "execute" as const;
  const [permissionMode, setPermissionMode] = useState(() => readView(storageKey).permissionMode);
  const [agentError, setAgentError] = useState("");
  useEffect(() => { let active=true; api<{agents:Agent[]}>("/api/v1/agents").then(result=>{if(active){setAgents(result.agents);setAgentSlug(current=>result.agents.some(a=>a.slug===current)?current:"lester");}}).catch(reason=>{if(active)setAgentError(reason instanceof Error?reason.message:"Agent 加载失败");});return()=>{active=false}; }, []);
  useEffect(() => { updateView(storageKey,{agentSlug}); }, [storageKey,agentSlug]);
  const selectedAgent = agents.find(a=>a.slug===agentSlug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attachmentNotice, setAttachmentNotice] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const input = useRef<HTMLInputElement>(null);
  const messageInput = useRef<HTMLDivElement>(null);
  const landing = useRef<HTMLDivElement>(null);
  const animatedLayout = useAnimatedLayout({ containerRef: landing });
  const [examplesOpen, setExamplesOpen] = useState(false);
  useEffect(() => { if (!busy && error) messageInput.current?.focus({ preventScroll: true }); }, [busy, error]);
  const returnTo = projectId ? `/app/p/${encodeURIComponent(projectId)}` : "/app";
  const modelSettingsURL = `/app/settings/models?returnTo=${encodeURIComponent(returnTo)}`;
  function chooseExample(prompt: string) {
    setExamplesOpen(false);
    setText(prompt);
    updateView(storageKey, { text: prompt });
    messageInput.current?.focus();

  }
  const hasDraft = Boolean(text.trim() || files.length || contexts.length || missing.length);
  const examples = [
    { title: t("整理需求文档"), label: t("文档"), prompt: t("帮我整理产品需求，生成一份包含目标、功能范围和验收标准的评审文档。"), icon: "document" as const },
    { title: t("分析一份表格"), label: t("表格"), prompt: t("分析我上传的表格，找出主要趋势和异常，并整理成简明报告。"), icon: "analysis" as const },
    { title: t("制作一个网页"), label: t("网页"), prompt: t("帮我制作一个产品介绍网页，先和我确认目标用户、内容和视觉风格。"), icon: "web" as const },
  ];
  const changeFiles = (next: File[]) => { setFiles(next); updateView(storageKey, { files: next }); };
  const addFiles = (incoming: File[]) => {
    if (busy) return;
    const next = appendAttachments(readView(storageKey).files, incoming);
    changeFiles(next.files);
    setAttachmentNotice([...next.oversized.map(name => t("{0} 超过 25 MiB，请选择更小的文件。", [name])), ...next.duplicates.map(name => t("已忽略重复附件：{0}", [name]))].join(" "));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim() === "/recap") { setError(t("请在已有会话中使用 /recap。")); return; }
    if (submitting.current || (!text.trim() && !files.length) || !model) return;
    submitting.current = true;
    setBusy(true); setError("");
    let created: Conversation | undefined;
    const clear = () => {
      const draft = readView(storageKey);
      // Navigation may have let the user start a different draft meanwhile.
      if (JSON.stringify(draft.contexts) === JSON.stringify(contexts) && draft.text === text && draft.files.length === files.length && draft.files.every((file, i) => file === files[i])) {
        updateView(storageKey, { contexts: [], ...(draft.permissionMode === permissionMode ? { permissionMode: defaultChatPermission } : {}), agentSlug:"lester", text: "", files: [], missingFiles: [] });
      }
    };
    try {
      const conversation = await startConversation(text, files, model, (item) => {
        created = item;
        // Preserve the submitted draft before uploads/send; never auto-resend on reload.
        updateView(viewKey(user.user_id, user.workspace_id, item.id), { contexts, text, files, missingFiles: missing, executionMode, permissionMode });
      },projectId,mentionPayload(contexts).context_ids,agentSlug,mentionPayload(contexts).references || [],executionMode,permissionMode);
      updateView(viewKey(user.user_id, user.workspace_id, conversation.id), { contexts: [], text: "", files: [], missingFiles: [], sendNotice: "" });
      clear();
      if (mounted.current) {
        router.push(`/app/c/${conversation.id}`);
      }
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : t("发送失败");
      if (created) {
        updateView(viewKey(user.user_id, user.workspace_id, created.id), { sendNotice: t("会话已创建，但首条消息未确认发送成功：{0}。草稿已保留，请先检查消息和运行状态，再决定是否重新发送。", [t(message)]) });
        clear();
        if (mounted.current) {
          router.push(`/app/c/${created.id}`);
        }
      } else {
        setError(message);
        submitting.current = false; setBusy(false);
      }
    }
  }

  return <div className="new-chat-home" ref={landing}><VStack gap={8} className="chat-landing-content">
    <VStack gap={1}><HStack gap={2} vAlign="center"><Sparkles size={20} />{projectName?<Text type="large"><Link href={`/app/p/${projectId}/overview`} aria-label={t("打开项目 {0}", [projectName])}>{projectName}</Link></Text>:null}</HStack>
    <Text type="display-2" as="h1">{t("有什么想交给 {0}？", [selectedAgent?.builtin ? t(selectedAgent.name) : selectedAgent?.name || "Lester"])}</Text></VStack>
    <form className="composer new-chat-composer" onSubmit={submit} aria-label={t("开始新对话")} aria-busy={busy}>
      {busy ? <p role="status" className="composer-status active"><T>{"正在创建会话并发送消息…"}</T></p> : null}
      <div className="compose-box">
        {missing.length ? <p className="draft-attachment-notice" role="status"><T>{"请重新选择刷新前的附件："}</T>{missing.join("、")}<ActionButton label={t("知道了")} variant="ghost" type="button" onClick={() => { setMissing([]); updateView(storageKey, { missingFiles: [] }); }} /></p> : null}
        {attachmentNotice ? <p className="attachment-notice" role="status">{attachmentNotice}</p> : null}
        <ContextInput attachments={files.length ? <PendingAttachments files={files} disabled={busy} onRemove={index => { changeFiles(files.filter((_, i) => i !== index)); setAttachmentNotice(""); }} /> : undefined} draftKey={storageKey} inputRef={messageInput} references={contexts} onReferences={setContexts} autoFocus aria-label={t("消息输入框")} placeholder={t("描述你的目标，上传文件或粘贴图片…")} value={text} disabled={busy} onText={(value) => { setText(value); updateView(storageKey, { text: value }); }} onFiles={addFiles} onUpload={() => input.current?.click()} menuTools={<AgentPicker agents={agents} selected={agentSlug} disabled={busy} onSelect={value => { setAgentSlug(value); updateView(storageKey, { agentSlug: value }); }} />} sendButton={<DraftSendButton aria-label={t("发送消息")} disabled={busy || !model || (!text.trim() && !files.length)} />} tools={<>

          <div hidden><FileInput ref={input} label={t("添加附件")} isMultiple value={null} onChange={files => { if (Array.isArray(files)) addFiles(files); }} /></div>
          <PermissionMode mode={permissionMode} disabled={busy} onChange={mode => { setPermissionMode(mode); updateView(storageKey, { permissionMode: mode }); }} />
          <Selector label={t("当前模型")} containerClassName="composer-model-picker" isLabelHidden variant="ghost" size="sm" isDisabled={busy || !deployments.length} value={model} onChange={setModel} placeholder={t("请先配置模型")} options={deployments.map(item => ({ value: item.id, label: item.name }))} />

        </>} />
      </div>
      <div className="new-chat-options">
      {deployments.length ? <p className="new-chat-hint"><T>{"Enter 发送 · Shift + Enter 换行"}</T></p> : null}</div>
      {agentError ? <p role="alert" className="compose-error">{t(agentError)}</p> : null}
      {error ? <p role="alert" className="compose-error">{t(error)}</p> : null}
      {!deployments.length ? <div className="model-setup-prompt"><div><strong><T>{"再准备一个模型，就可以开始了"}</T></strong><p><T>{"连接你的模型服务，或使用管理员提供的共享模型。你的草稿会保留。"}</T></p></div><Link className="primary-button" href={modelSettingsURL}><T>{"配置第一个模型"}</T><ArrowRight size={16} /></Link></div> : null}
    </form>
    <div className="home-task-examples">{hasDraft ? <Collapsible animatedLayout={animatedLayout} className="task-examples" trigger={t("试试一个任务")} isOpen={examplesOpen} onOpenChange={setExamplesOpen} onKeyDown={event => {
      if (event.key !== "Escape" || !examplesOpen) return;
      event.preventDefault();
      event.stopPropagation();
      setExamplesOpen(false);
      event.currentTarget.querySelector<HTMLElement>(".astryx-collapsible-trigger")?.focus();
    }}><div className="task-example-buttons" role="group" aria-label={t("任务示例")}>{examples.map(({ title, prompt }) => <ActionButton label={title} size="sm" key={title} isDisabled={busy} onClick={() => chooseExample(prompt)} />)}</div></Collapsible> : <Grid columns={{minWidth: 180}} gap={3} role="group" aria-label={t("任务示例")}>{examples.map(({ title, label, prompt, icon }) => <ClickableCard key={title} label={title} variant="muted" padding={3} onClick={() => chooseExample(prompt)}>
      <VStack gap={1}><ProductGlyph kind={icon} size={18} /><Text type="label">{title}</Text><Text type="supporting" color="secondary">{label}</Text></VStack>
    </ClickableCard>)}</Grid>}</div>
  </VStack></div>;
}

function AgentPicker({ agents, selected, disabled, onSelect }: { agents: Agent[]; selected: string; disabled: boolean; onSelect: (slug: string) => void }) {
  const t = useT();
  const name = (agent: Agent) => agent.builtin ? t(agent.name) : agent.name;
  const agent = agents.find(item => item.slug === selected);
  return <DropdownMenu placement="above" button={{ label: t("选择 Agent"), children: agent ? name(agent) : "Lester",
    variant: "ghost", size: "sm", isDisabled: disabled || !agents.length, icon: <ProductGlyph kind="agent" size={17} /> }}
    items={[
      ...agents.map(item => ({ label: name(item), endContent: item.slug === selected ? <Check size={16} /> : undefined, onClick: () => onSelect(item.slug) })),
      { type: "divider" },
      { label: t("了解这个 Agent"), href: `/app/agents/${encodeURIComponent(selected)}` },
      { label: t("管理 Agent"), href: "/app/agents" },
    ]} />;
}
