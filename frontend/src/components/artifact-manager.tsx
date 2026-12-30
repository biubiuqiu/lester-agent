"use client";

import { DropdownMenu, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { Dialog } from "@astryxdesign/core/Dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { FormTextInput } from "@/components/form-field";
import { Card } from "@astryxdesign/core/Card";
import { LoadingStatus } from "@/components/activity-mark";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useI18n, useT } from "@/components/i18n";


import { ProductGlyph } from "./product-glyph";
import { ArtifactIcon, ProjectIcon } from "./workspace-icons";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Eye,
  Plus,
  RefreshCw,
  X,
} from "@/components/action-icons";
import { api, type Artifact, type Conversation, type Project } from "@/lib/api";

type PublishChoice = {
  conversationId: string;
  sourcePath: string;
  name?: string;
  artifact?: Artifact;
};
export function DeployDialog({
  choice,
  conversations,
  onClose,
  onPublished,
}: {
  choice: PublishChoice;
  conversations?: Conversation[];
  onClose: () => void;
  onPublished?: (item: Artifact) => void;
}) {
  const t = useT();

  const [conversation, setConversation] = useState(choice.conversationId);
  const [source, setSource] = useState(choice.sourcePath);
  const [name, setName] = useState(
    choice.name || choice.sourcePath.split("/").pop() || t("我的站点"),
  );
  const [entry, setEntry] = useState(
    choice.artifact && !/\.html?$/i.test(choice.sourcePath)
      ? choice.artifact.entry_path.replace(
          new RegExp(
            `^${choice.sourcePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/`,
          ),
          "",
        )
      : "index.html",
  );
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Artifact | null>(null);
  const [copied, setCopied] = useState(false);
  async function deploy() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const a = await api<Artifact>(
        `/api/v1/conversations/${conversation}/artifacts`,
        {
          method: "POST",
          body: JSON.stringify({
            name,
            source_path: source,
            entry,
            artifact_id: choice.artifact?.id,
          }),
        },
      );
      setResult(a);
      onPublished?.(a);
    } catch (e) {
      setError(e instanceof Error ? e.message : "部署失败");
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }
  return (
    <Dialog className="deploy-dialog" isOpen purpose="form" width={620} maxHeight="90dvh"
      aria-label={result ? t("站点已部署") : t(choice.artifact ? "更新部署" : "部署 HTML 站点")}
      onOpenChange={open => { if (!open && !pending.current) onClose(); }}>
      <header>
        <div>
          <p className="eyebrow">PUBLISH</p>
          <h2>
            {result
              ? t("站点已部署")
              : choice.artifact
                ? t("更新部署")
                : t("部署 HTML 站点")}
          </h2>
        </div>
        <ContentButton
          type="button"
          className="icon-button"
          disabled={busy}
          aria-label={t("关闭部署窗口")}
          onClick={onClose}
        >
          <X />
        </ContentButton>
      </header>
      {result ? (
        <div className="deploy-result">
          <ArtifactIcon />
          <p><T>{"页面和本地资源已保存。拥有链接的人可以直接访问。"}</T></p>
          <a href={result.url} target="_blank" rel="noopener noreferrer">
            <T>{"打开站点"}</T><ExternalLink size={14} />
          </a>
          <div className="site-url">
            <code>{result.url}</code>
            <ContentButton
              className="icon-button"
              aria-label={t("复制站点链接")}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result.url);
                  setCopied(true);
                } catch {
                  setError("复制失败，请手动复制链接");
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
            </ContentButton>
          </div>
          {result.warnings?.map((w) => (
            <p className="deployment-warning" key={w}>
              {w}
            </p>
          ))}
          <p>
            {result.file_count} <T>{"个文件 ·"}</T>{formatSize(result.size_bytes)}
          </p>
          <Link href={`/app/artifacts?returnTo=${encodeURIComponent(`/app/c/${conversation}`)}`}><T>{"查看已发布站点"}</T></Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void deploy();
          }}
        >
          <p className="deployment-note">
            <T>{"部署后生成公开链接，可在已发布站点中下线。只选择你希望分享的页面和资源。"}</T></p>
          {conversations ? (
            <label className="field">
              <T>{"来源会话"}</T><NativeSelect
                aria-label={t("来源会话")}
                value={conversation}
                disabled={busy || !!choice.artifact}
                onChange={(e) => setConversation(e.target.value)}
              >
                <option value=""><T>{"选择会话"}</T></option>
                {conversations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : null}
          <FormTextInput fieldClassName="field" label={t("站点名称")} aria-label={t("站点名称")}
              required
              maxLength={120}
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)} />
          <FormTextInput fieldClassName="field" label={t("HTML 文件或站点目录")} aria-label={t("部署源路径")}
              required
              value={source}
              disabled={busy}
              placeholder={t("index.html 或 website")}
              onChange={(e) => setSource(e.target.value)} />
          {!/\.html?$/i.test(source) ? (
            <FormTextInput fieldClassName="field" label={t("目录入口")} aria-label={t("站点入口")}
                required
                value={entry}
                disabled={busy}
                onChange={(e) => setEntry(e.target.value)} />
          ) : null}
          <p className="deployment-note">
            <T>{"单文件会收集其本地引用；目录会包含静态资源。支持图片、视频、CSS 和 JavaScript。单文件上限 25 MiB，站点上限 100 MiB / 256 个文件。"}</T></p>
          <ActionButton type="submit" variant="primary"
            label={choice.artifact ? t("更新并发布") : t("部署并生成链接")}
            isLoading={busy} loadingLabel={t("正在收集资源并部署…")}
            icon={<ArtifactIcon size={16} />}
            isDisabled={busy || !conversation || !source.trim() || !name.trim()} />
        </form>
      )}
      {error ? (
        <p role="alert" className="form-error">
          {t(error)}
        </p>
      ) : null}
    </Dialog>
  );
}
export function PublishFileButton({
  conversationId,
  path,
}: {
  conversationId: string;
  path: string;
}) {
  const t = useT();

  const [open, setOpen] = useState(false);
  return (
    <>
      <ContentButton
        type="button"
        className="file-ask-agent"
        aria-label={t("部署 HTML 站点")}
        title={t("部署并生成公开链接")}
        onClick={() => setOpen(true)}
      >
        <ArtifactIcon size={15} />
        <span><T>{"部署"}</T></span>
      </ContentButton>
      {open ? (
        <DeployDialog
          choice={{ conversationId, sourcePath: path }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
export function ArtifactManager({
  projects,
  conversations,
  initialProject = "",
}: {
  projects: Project[];
  conversations: Conversation[];
  initialProject?: string;
}) {
  const { locale, t } = useI18n();

  const [items, setItems] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const publishedDuringRead = useRef(new Set<string>());
  const [busy, setBusy] = useState("");
  const [search, setSearch] = useState("");
  const [project, setProject] = useState(() => projects.some(item => item.id === initialProject) ? initialProject : "");
  const [choice, setChoice] = useState<PublishChoice | null>(null);
  const [copied, setCopied] = useState("");
  const [preview, setPreview] = useState<Artifact | null>(null);
  // A slow catalogue must not block a deployment or overwrite a newer publication.
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    const published = new Set<string>();
    publishedDuringRead.current = published;
    api<{ artifacts: Artifact[] }>("/api/v1/artifacts", { signal })
      .then(({ artifacts }) => {
        if (controller.signal.aborted) return;
        setItems(prev => [
          ...prev.filter(item => published.has(item.id)),
          ...artifacts.filter(item => !published.has(item.id)),
        ]);
        setError("");
      })
      .catch(() => { if (!controller.signal.aborted) setError("产物加载失败"); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);
  function refresh() {
    if (loading || busy || choice) return;
    setLoading(true);
    setAttempt(value => value + 1);
  }
  async function unpublish(a: Artifact) {
    if (busy || loading) return;
    setBusy(a.id);
    setError("");
    try {
      await api(`/api/v1/artifacts/${a.id}/unpublish`, { method: "POST" });
      setItems((prev) =>
        prev.map((i) => (i.id === a.id ? { ...i, status: "unpublished" } : i)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "下线失败");
    } finally {
      setBusy("");
    }
  }
  const sourceConversations = conversations.filter(c => !project || c.project_id === project);
  const scopedItems = items.filter(item => !project || item.project_id === project);
  const awaitingList = loading && !items.length && !error;
  const filtered = scopedItems.filter(
    (a) =>
      a.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  return (
    <div className="artifact-manager">
      <header className="artifact-heading">
        <div>
          <p className="eyebrow">YOUR PUBLISHED WORK</p>
          <h1><T>{"已发布站点"}</T></h1>
          <p><T>{"把对话中的成果变成可分享的页面。"}</T></p>
        </div>
        <ActionButton label={t("部署站点")} variant="primary" icon={<Plus size={16} />} isDisabled={!!busy || !sourceConversations.length} onClick={() =>
            setChoice({
              conversationId: "",
              sourcePath: "index.html",
            })
          } />
      </header>
      <div className="artifact-summary" aria-label={t("部署概况")}>
        <span><strong>{awaitingList ? "–" : scopedItems.length}</strong> <T>{"全部站点"}</T></span>
        <span><i /> <strong>{awaitingList ? "–" : scopedItems.filter(a => a.status === "published").length}</strong> <T>{"已发布"}</T></span>
        <span><strong>{awaitingList ? "–" : scopedItems.filter(a => a.status === "unpublished").length}</strong> <T>{"已下线"}</T></span>
      </div>
      <div className="artifact-filters">
        <FormTextInput label={t("搜索已发布站点")} isLabelHidden placeholder={t("搜索站点名称")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <NativeSelect
          aria-label={t("按项目筛选站点")}
          value={project}
          onChange={(e) => setProject(e.target.value)}
        >
          <option value=""><T>{"所有项目"}</T></option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
        <ContentButton
          className="icon-button"
          aria-label={t("刷新站点")} disabled={loading || !!busy}
          isLoading={loading && !error && !awaitingList} loadingLabel={t("正在载入产物…")}
          onClick={refresh}
        >
          <RefreshCw />
        </ContentButton>
      </div>
      {error ? (
        <p role="alert" className="workspace-error">
          {t(error)}
          <ContentButton disabled={loading || !!busy} isLoading={loading} loadingLabel={t("正在载入产物…")} onClick={refresh}><T>{"重试"}</T></ContentButton>
        </p>
      ) : null}
      {awaitingList ? (
        <div className="artifact-page-loading"><LoadingStatus label={t("正在载入已发布站点…")} /></div>
      ) : error && !items.length ? null : !filtered.length ? (
        <div className="artifact-empty">
          <ProductGlyph kind="publish" size={42} />
          <h2>{scopedItems.length ? t("没有匹配的站点") : t("让成果拥有自己的链接")}</h2>
          <p>
            <T>{"在对话中生成 HTML 后，点击文件工具栏的“部署”，或让 Lester 帮你发布。"}</T></p>
        </div>
      ) : (
        <div className="artifact-grid">
          {filtered.map((a) => {
            const ownerProject = projects.find(p => p.id === a.project_id);
            return (
            <Card role="article" className="published-site-card" key={a.id}>
              <div className={`artifact-cover ${a.status}`}>
                <span className="artifact-cover-icon"><ArtifactIcon size={30} /></span>
                <span className={`site-status ${a.status}`}>{busy === a.id ? <LoadingStatus label={t("正在下线…")} /> : a.status === "published" ? t("已发布") : t("已下线")}</span>
                {a.status === "published" ? <ContentButton className="artifact-preview-button" onClick={() => setPreview(a)} aria-label={t("预览 {0}", [a.name])}><Eye size={15} /><T>{"预览页面"}</T></ContentButton> : <span className="artifact-offline-note"><T>{"站点已下线"}</T></span>}
              </div>
              <div className="artifact-card-body">
              <p className="artifact-project"><ProjectIcon size={13} personal={ownerProject?.is_default} />{ownerProject?.name || t("项目")}</p>
              <h2>{a.name}</h2>
              <p className="artifact-date"><T>{"更新于"}</T>{new Date(a.updated_at).toLocaleDateString(locale)}</p>
              <div className="artifact-actions">
                {a.status === "published" ? (
                  <>
                    <a href={a.url} target="_blank" rel="noopener noreferrer">
                      <T>{"打开页面"}</T><ExternalLink size={13} />
                    </a>
                    <ContentButton
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(a.url);
                          setCopied(a.id);
                        } catch {
                          setError("复制失败，请打开站点后复制地址");
                        }
                      }}
                    >
                      {copied === a.id ? t("已复制") : t("复制链接")}
                    </ContentButton>
                  </>
                ) : null}
                <div className="artifact-more">
                  <DropdownMenu alignment="end" menuWidth={224}
                    button={{ label: t("{0} 的更多操作", [a.name]), isIconOnly: true, icon: <MoreHorizontal size={18} />, variant: "ghost", size: "sm" }}
                    footer={<small className="artifact-file-detail">{a.source_path}<br />{a.file_count} <T>{"个文件 ·"}</T>{formatSize(a.size_bytes)}</small>}>
                    <DropdownMenuItem label={t("来源会话")} href={`/app/c/${a.conversation_id}`} />
                    <DropdownMenuItem label={a.status === "published" ? t("更新部署") : t("重新部署")} isDisabled={loading || !!busy}
                      onClick={() => setChoice({ conversationId: a.conversation_id, sourcePath: a.source_path, name: a.name, artifact: a })} />
                    {a.status === "published" ? <DropdownMenuItem label={busy === a.id ? t("正在下线…") : t("下线")} variant="destructive"
                      isDisabled={loading || !!busy} onClick={() => void unpublish(a)} /> : null}
                  </DropdownMenu>
                </div>
              </div>
              </div>
            </Card>
            );
          })}
        </div>
      )}
      {preview ? <ArtifactPreview artifact={preview} onClose={() => setPreview(null)} /> : null}
      {choice ? (
        <DeployDialog
          choice={choice}
          conversations={choice.artifact ? conversations : sourceConversations}
          onClose={() => setChoice(null)}
          onPublished={(a) => {
            if (loading) publishedDuringRead.current.add(a.id);
            setItems(prev => [a, ...prev.filter(item => item.id !== a.id)]);
          }}
        />
      ) : null}
    </div>
  );
}
function formatSize(n: number) {
  return n >= 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;
}

function ArtifactPreview({ artifact, onClose }: { artifact: Artifact; onClose: () => void }) {
  const t = useT();
  const [loaded, setLoaded] = useState(false);

  return <Dialog className="artifact-preview-dialog" isOpen purpose="info" padding={0} width="min(1120px, 96vw)" maxHeight="92dvh"
    aria-label={t("{0} 的预览", [artifact.name])} onOpenChange={open => { if (!open) onClose(); }}>
    <header><strong>{artifact.name}</strong><a href={artifact.url} target="_blank" rel="noopener noreferrer"><T>{"打开页面"}</T><ExternalLink size={14} /></a><ContentButton className="icon-button" aria-label={t("关闭预览")} onClick={onClose}><X /></ContentButton></header>
    {!loaded ? <div className="artifact-preview-loading"><LoadingStatus label={t("正在加载 HTML 预览…")} /></div> : null}
    <iframe onLoad={() => setLoaded(true)} src={artifact.url} title={t("{0} 的预览", [artifact.name])} sandbox="allow-scripts" referrerPolicy="no-referrer" />
  </Dialog>;
}
