"use client";
import { LoadingStatus } from "@/components/activity-mark";
import { Banner } from "@astryxdesign/core/Banner";

import { NativeSelect } from "@/components/ui/native-select";
import { Badge } from "@astryxdesign/core/Badge";
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { Dialog } from "@astryxdesign/core/Dialog";
import { FormCheckbox, FormTextInput } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useI18n } from "@/components/i18n";


import { FormEvent, useEffect, useRef, useState } from "react";
import { Pencil, Plus, Users, X } from "@/components/action-icons";
import { api, type UserProfile } from "@/lib/api";

type ManagedUser = { id: string; email: string; display_name: string; role: "member" | "admin"; disabled: boolean; created_at: string };
export default function UsersPage() {
  const { locale, t } = useI18n();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [self, setSelf] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<ManagedUser | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const trigger = useRef<HTMLElement | null>(null);
  async function load() {
    const [result, profile] = await Promise.all([api<{ users: ManagedUser[] }>("/api/v1/admin/users"), api<UserProfile>("/api/v1/me")]);
    setUsers(result.users); setSelf(profile.user_id);
  }
  async function retry() {
    if (loading || pending.current) return;
    setLoading(true); setError("");
    try { await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "加载失败"); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    let active = true;
    Promise.all([api<{ users: ManagedUser[] }>("/api/v1/admin/users"), api<UserProfile>("/api/v1/me")]).then(([result, profile]) => {
      if (active) { setUsers(result.users); setSelf(profile.user_id); }
    }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "加载失败"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  function edit(user: ManagedUser | "new") { trigger.current = document.activeElement as HTMLElement; setError(""); setMessage(""); setEditing(user); }
  function close() { if (pending.current) return; setEditing(null); trigger.current?.focus(); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending.current || !editing) return;
    const data = new FormData(event.currentTarget); const creating = editing === "new";
    pending.current = true; setBusy(true); setError("");
    try {
      await api(`/api/v1/admin/users${creating ? "" : `/${editing.id}`}`, { method: creating ? "POST" : "PATCH", body: JSON.stringify({
        ...(creating ? { email: data.get("email") } : {}), display_name: data.get("name"), password: data.get("password"),
        role: data.get("role") || (creating ? "member" : editing.role), disabled: creating ? false : editing.id === self ? false : data.get("disabled") === "on",
      }) });
      pending.current = false; close(); setMessage(creating ? "账号已创建，可使用设置的密码登录。" : "账号已更新。");
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "保存失败"); }
    finally { pending.current = false; setBusy(false); }
  }
  const selected = editing && editing !== "new" ? editing : null;
  const filtered = users.filter((u) => `${u.display_name} ${u.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <header className="settings-heading"><div><p className="eyebrow">Administration / People</p><h1><T>{"人员管理"}</T></h1><p><T>{"管理成员账号、管理员权限与访问状态。"}</T></p></div><ActionButton label={t("新增人员")} variant="primary" icon={<Plus size={16} />} isDisabled={loading || busy} onClick={() => edit("new")} /></header>
    {!loading && (!error || users.length > 0) ? <div className="admin-summary"><Users size={20} /><strong>{users.length}</strong><span><T>{"位成员"}</T></span><span className="admin-summary-detail">{users.filter((u) => u.role === "admin" && !u.disabled).length} <T>{"位管理员 ·"}</T>{users.filter((u) => u.disabled).length} <T>{"位已停用"}</T></span></div> : null}
    {message && <Banner className="success-banner" status="success" role="status" title={t(message)} />}
    {error && !editing && <Banner className="settings-error" status="error" role="alert" title={t(error)} endContent={<ContentButton type="button" className="text-button" disabled={loading || busy} onClick={() => void retry()}><T>{"重试"}</T></ContentButton>} />}
    <section className="admin-table-card"><FormTextInput fieldClassName="admin-search-field" label={t("搜索人员")} isLabelHidden type="search" placeholder={t("搜索姓名或邮箱…")} value={query} onChange={e => setQuery(e.target.value)} />
      <Table className="admin-table" aria-label={t("人员管理")} density="balanced" hasHover><TableHeader><TableRow><TableHeaderCell><T>{"成员"}</T></TableHeaderCell><TableHeaderCell><T>{"角色"}</T></TableHeaderCell><TableHeaderCell><T>{"状态"}</T></TableHeaderCell><TableHeaderCell><T>{"加入时间"}</T></TableHeaderCell><TableHeaderCell><span className="sr-only"><T>{"操作"}</T></span></TableHeaderCell></TableRow></TableHeader><TableBody>
        {filtered.map((u) => <TableRow key={u.id}><TableCell><strong>{u.display_name}{u.id === self && <small><T>{"（你）"}</T></small>}</strong><small>{u.email}</small></TableCell><TableCell>{u.role === "admin" ? t("管理员") : t("成员")}</TableCell><TableCell><Badge variant={u.disabled ? "neutral" : "success"} label={u.disabled ? t("已停用") : t("正常")} /></TableCell><TableCell>{new Date(u.created_at).toLocaleDateString(locale)}</TableCell><TableCell><ContentButton className="admin-edit" onClick={() => edit(u)} aria-label={t("编辑 {0}", [u.display_name])}><Pencil size={14} /><T>{"编辑"}</T></ContentButton></TableCell></TableRow>)}
      </TableBody></Table>
      {!filtered.length && !error && (loading ? <LoadingStatus className="muted-block" label={t("正在加载人员…")} /> : <p className="muted-block" role="status">{query ? t("没有匹配的人员。") : t("暂无人员。")}</p>)}
    </section>
    <Dialog className="admin-dialog" isOpen={!!editing} purpose="form" width={520} maxHeight="calc(100dvh - 24px)" aria-label={selected ? t("编辑人员") : t("新增人员")} onOpenChange={open => { if (!open) close(); }}>
      {editing && <form key={selected?.id || "new"} onSubmit={save}><header><div><p className="eyebrow">Account</p><h2>{selected ? t("编辑人员") : t("新增人员")}</h2></div><ContentButton type="button" aria-label={t("关闭")} disabled={busy} onClick={close}><X size={20} /></ContentButton></header>
        {error && <Banner className="settings-error" status="error" role="alert" title={t(error)} />}
        <FormTextInput fieldClassName="field" label={t("姓名")} name="name" required maxLength={60} defaultValue={selected?.display_name} autoFocus />
        <FormTextInput fieldClassName="field" label={t("邮箱")} name="email" type="email" required disabled={!!selected} defaultValue={selected?.email} autoComplete="off" />
        <label className="field"><T>{"角色"}</T><NativeSelect name="role" defaultValue={selected?.role || "member"} disabled={selected?.id === self}><option value="member"><T>{"成员"}</T></option><option value="admin"><T>{"管理员"}</T></option></NativeSelect></label>
        <FormTextInput fieldClassName="field" label={selected ? t("重置密码（留空保留原密码）") : t("初始密码")} name="password" type="password" minLength={10} maxLength={1024} required={!selected} autoComplete="new-password" placeholder={t("至少 10 个字符")} />
        {selected && <FormCheckbox label={t("停用此账号")} name="disabled" defaultChecked={selected.disabled} disabled={selected.id === self} />}
        <p className="admin-help">{selected ? t("停用、重置密码或调整角色会使该账号的已有登录失效。") : t("新成员会获得独立的工作区和默认项目。请通过安全渠道交付初始密码。")}</p>
        <footer><ContentButton type="button" disabled={busy} onClick={close}><T>{"取消"}</T></ContentButton><ActionButton label={t("保存")} isLoading={busy} loadingLabel={t("保存中…")} variant="primary" isDisabled={busy} type="submit" /></footer>
      </form>}
    </Dialog>
  </>;
}
