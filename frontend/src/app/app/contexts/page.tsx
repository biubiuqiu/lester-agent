"use client";
import { LoadingStatus } from "@/components/activity-mark";
import { Banner } from "@astryxdesign/core/Banner";

import { FormTextInput, FormTextArea } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { AssistantLauncherSlot } from "@/components/personal-assistant-dock";
import { T, useT } from "@/components/i18n";

import { GuideLauncher } from "@/components/user-guide";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "@/components/action-icons";
import { ProductGlyph } from "@/components/product-glyph";
import { api, type ContextEntry } from "@/lib/api";

export default function ContextLibrary() {
  const t = useT();

  const [entries, setEntries] = useState<ContextEntry[]>([]);
  const [query, setQuery] = useState(""); const [editing, setEditing] = useState<ContextEntry | "new" | null>(null);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false); const [action, setAction] = useState<"save" | "delete" | null>(null);
  const busy = action !== null;
  const [listLoading, setListLoading] = useState(true), [listError, setListError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dirty, setDirty] = useState(false);
  const pending = useRef(false); const request = useRef(0), listRequest = useRef(0);
  function canLeave() { return !dirty || window.confirm(t("尚有未保存的修改，确定放弃吗？")); }
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function load() {
    const token = ++listRequest.current; setListLoading(true); setListError("");
    try { const result = await api<{ entries: ContextEntry[] }>("/api/v1/contexts"); if (token === listRequest.current) setEntries(result.entries); }
    catch (reason) { if (token === listRequest.current) setListError(reason instanceof Error ? reason.message : "加载失败"); }
    finally { if (token === listRequest.current) setListLoading(false); }
  }
  useEffect(() => {
    let active = true; const token = ++listRequest.current;
    api<{ entries: ContextEntry[] }>("/api/v1/contexts").then(result => { if (active && token === listRequest.current) setEntries(result.entries); })
      .catch((reason: unknown) => { if (active && token === listRequest.current) setListError(reason instanceof Error ? reason.message : "加载失败"); })
      .finally(() => { if (active && token === listRequest.current) setListLoading(false); });
    return () => { active = false; };
  }, []);
  async function open(id: string) {
    if (pending.current || !canLeave()) return;
    setDirty(false);
    const token = ++request.current; setError(""); setNotice(""); setEditing(null); setConfirmDelete(false); setLoading(true);
    try { const entry = await api<ContextEntry>(`/api/v1/contexts/${id}`); if (token === request.current) setEditing(entry); }
    catch (e) { if (token === request.current) setError(e instanceof Error ? e.message : "词条加载失败"); }
    finally { if (token === request.current) setLoading(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending.current || !editing) return;
    const data = new FormData(event.currentTarget); const item = editing;
    pending.current = true; setAction("save"); setError(""); setNotice("");
    try {
      const result = await api<ContextEntry>(`/api/v1/contexts${item === "new" ? "" : `/${item.id}`}`, { method: item === "new" ? "POST" : "PATCH", body: JSON.stringify({ title: data.get("title"), description: data.get("description"), content: data.get("content"), version: item === "new" ? 0 : item.version }) });
      setDirty(false); setEditing(result); setNotice("词条已保存。下次引用时将使用最新版本。"); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "保存失败"); }
    finally { pending.current = false; setAction(null); }
  }
  async function remove() {
    if (pending.current || !editing || editing === "new") return;
    pending.current = true; setAction("delete"); setError("");
    try { await api(`/api/v1/contexts/${editing.id}`, { method: "DELETE", body: JSON.stringify({ version: editing.version }) }); setDirty(false); setEditing(null); setConfirmDelete(false); setNotice("词条已删除，历史消息中的引用快照保留。"); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "删除失败"); }
    finally { pending.current = false; setAction(null); }
  }
  const selected = editing && editing !== "new" ? editing : null;
  const visible = entries.filter((e) => `${e.title} ${e.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="context-library">
    <header className="context-library-header"><Link href="/app" onClick={(e) => { if (busy || !canLeave()) e.preventDefault(); }}><ArrowLeft size={16} /><T>{"返回工作区"}</T></Link><span><ProductGlyph kind="context" size={20} /><T>{"个人上下文库"}</T></span><AssistantLauncherSlot /><GuideLauncher /></header>
    <section className="context-library-main">
      <div className="settings-heading"><div><p className="eyebrow">Context library</p><h1><T>{"把常用背景，留在手边"}</T></h1><p><T>{"维护术语、项目背景与写作要求。在聊天中输入 @，按需引用。"}</T></p></div><ActionButton label={t("新建词条")} variant="primary" icon={<Plus size={16} />} isDisabled={busy} onClick={() => { if (!canLeave()) return; setDirty(false); request.current++; setLoading(false); setEditing("new"); setConfirmDelete(false); setError(""); setNotice(""); }} /></div>
      {error && <Banner className="settings-error" status="error" role="alert" title={t(error)} />}{notice && <Banner className="success-banner" status="success" role="status" title={t(notice)} />}
      {listError ? <Banner className="settings-error context-list-error" status="error" role="alert" title={t(listError)} endContent={<ActionButton label={t("重试")} variant="ghost" type="button" className="text-button" isDisabled={listLoading || busy} onClick={() => void load()} />} /> : null}
      <div className="context-library-grid">
        <aside className="context-library-list"><FormTextInput fieldClassName="admin-search-field" isLabelHidden label={t("搜索上下文")} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t("搜索名称或简介…")} /><p className="context-list-count">{listLoading && !entries.length ? <LoadingStatus label={t("正在加载…")} /> : listError ? t("加载失败") : <>{entries.length} <T>{"个词条 · 仅自己可见"}</T></>}</p>
          {visible.map((entry) => <ContentButton type="button" key={entry.id} disabled={busy} className={selected?.id === entry.id ? "active" : ""} onClick={() => void open(entry.id)}><strong>{entry.title}</strong><small>{entry.description || t("无简介")}</small></ContentButton>)}
          {!visible.length && !listLoading && !listError ? <p className="muted-block">{entries.length ? t("没有匹配的词条") : t("还没有词条。可以从团队术语、产品介绍或输出格式开始。")}</p> : null}
        </aside>
        <section className="context-library-editor">
          {editing ? <form key={selected ? `${selected.id}:${selected.version}` : "new"} onSubmit={save} onChange={() => setDirty(true)}>
            <header><h2>{selected ? t("编辑词条") : t("新建词条")}</h2><small>{selected ? t("版本 {0}", [selected.version]) : t("支持纯文本与 Markdown")}</small></header>
            <FormTextInput fieldClassName="field" label={t("名称")} disabled={busy} name="title" defaultValue={selected?.title || ""} required maxLength={80} placeholder={t("例如：品牌写作规范")} />
            <FormTextInput fieldClassName="field" label={t("简介")} disabled={busy} name="description" defaultValue={selected?.description || ""} maxLength={240} placeholder={t("用一句话说明何时使用")} />
            <FormTextArea fieldClassName="field" label={t("正文")} disabled={busy} name="content" defaultValue={selected?.content || ""} required maxLength={20000} rows={14} placeholder={t("输入需要提供给 Agent 的背景、术语定义或要求…")} />
            <p className="admin-help"><T>{"发送消息时会保存词条的完整快照。每条正文最多 20,000 字，每次最多引用 8 条，合计最多 40,000 字。"}</T></p>
            <footer>{selected && <ContentButton type="button" disabled={busy} className="context-delete" onClick={() => setConfirmDelete(true)}><T>{"删除词条"}</T></ContentButton>}<ActionButton label={t("保存词条")} isLoading={action === "save"} loadingLabel={t("保存中…")} variant="primary" isDisabled={busy} type="submit" /></footer>
            {confirmDelete && <div className="context-delete-confirm" role="alert"><p><T>{"删除“"}</T>{selected?.title}<T>{"”？此操作无法撤销，历史消息快照会保留。"}</T></p><ContentButton type="button" disabled={busy} onClick={() => setConfirmDelete(false)}><T>{"取消"}</T></ContentButton><ContentButton type="button" disabled={busy} isLoading={action === "delete"} loadingLabel={t("处理中…")} onClick={() => void remove()}><T>{"确认删除"}</T></ContentButton></div>}
          </form> : <div className="context-library-empty">{loading ? <LoadingStatus label={t("正在加载…")} /> : <><ProductGlyph kind="context" size={42} /><h2>{t("选择一个词条，或新建上下文")}</h2><p><T>{"只在聊天中主动引用的词条，才会提供给 Agent。"}</T></p></>}</div>}
        </section>
      </div>
    </section>
  </main>;
}
