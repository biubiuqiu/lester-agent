"use client";

import { useState } from "react";
import { ArrowUpRight } from "@/components/action-icons";
import type { Deliverable } from "@/lib/api";
import { PendingSlot } from "@/components/activity-mark";
import { ContentButton } from "./action-button";
import { FileGlyph } from "./file-glyph";
import { useFileWorkspace } from "./file-workspace";
import { useT } from "./i18n";

export function DeliveryFiles({ records }: { records: Deliverable[] }) {
  return <div className="reply-files">
    {records.map(record => <DeliveryFile key={record.entry_path} record={record} />)}
  </div>;
}

function DeliveryFile({ record }: { record: Deliverable }) {
  const t = useT();
  const { directories, open, loadDirectory, loading, error } = useFileWorkspace();
  const [pending, setPending] = useState(false);
  const path = record.entry_path;
  const parent = path.slice(0, Math.max(0, path.lastIndexOf("/")));
  const directory = directories[parent];
  const file = directory?.entries.find(entry => entry.path === path && !entry.is_dir);
  const missing = !file && directory && !directory.error && !error;
  const busy = pending || loading;
  const action = missing ? t("文件不存在或已删除")
    : directory?.error || error ? t("重试") : record.kind === "html" ? t("预览") : t("打开");
  const actionLabel = busy ? t("正在加载…") : action;
  const actionContent = <>{action}{!missing && <ArrowUpRight size={14} aria-hidden />}</>;
  return <ContentButton type="button" className="reply-file" title={path} disabled={busy || missing} aria-busy={busy}
    aria-label={`${actionLabel} · ${record.title} · ${path}`} onClick={async event => {
      if (file && !error) { open(file, "preview"); return; }
      // A deep folder may be outside the bounded scan. Resolve it only on demand.
      const button = event.currentTarget;
      setPending(true);
      const entries = await loadDirectory(parent);
      setPending(false);
      const target = entries?.find(entry => entry.path === path && !entry.is_dir);
      if (button.isConnected && target) open(target, "preview");
    }}>
    <FileGlyph file={{ name: path }} size={26} />
    <span className="reply-file-name"><strong>{record.title}</strong><small>{path}</small></span>
    <span className="reply-file-action">{busy ? <PendingSlot>{actionContent}</PendingSlot> : actionContent}</span>
  </ContentButton>;
}
