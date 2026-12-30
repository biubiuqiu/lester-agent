"use client";

import { ContentButton } from "@/components/action-button";
import { useEffect, useRef, useState } from "react";
import { PendingSlot } from "./activity-mark";
import { Check, Copy } from "@/components/action-icons";
import { useT } from "./i18n";

export function CopyButton({ text, label, html, compact = false }: { text: string; label: string; html?: () => string; compact?: boolean }) {
  const t = useT();
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "error">("idle");
  const pending = useRef(false);
  useEffect(() => {
    if (status !== "copied" && !(compact && status === "error")) return;
    const timer = setTimeout(() => setStatus("idle"), status === "copied" ? 2000 : 6000);
    return () => clearTimeout(timer);
  }, [status, compact]);
  async function copy() {
    if (pending.current) return;
    pending.current = true;
    setStatus("copying");
    try {
      if (html && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([html()], { type: "text/html" }) })]);
      } else {
        if (html) throw new Error("Formatted clipboard unavailable");
        await navigator.clipboard.writeText(text);
      }
      setStatus("copied");
    } catch { setStatus("error"); }
    finally { pending.current = false; }
  }
  return <span className="copy-control" data-copy-exclude="true" data-feedback={status === "idle" ? undefined : status}>
    <ContentButton type="button" className="content-copy" title={status === "copied" ? t("已复制") : label} aria-label={label} aria-busy={status === "copying" || undefined} aria-disabled={status === "copying" || undefined} onClick={() => void copy()}>
      {status === "copied" ? <Check size={14} /> : status === "copying" ? <PendingSlot><Copy size={14} /></PendingSlot> : <Copy size={14} />}
      {!compact ? <span className="copy-label" aria-hidden="true">
        <span data-hidden={status === "copied"}>{label}</span>
        <span data-hidden={status !== "copied"}>{t("已复制")}</span>
      </span> : null}
    </ContentButton>
    <span className={status === "error" ? "copy-error" : "interaction-sr-only"} role="status">
      {status === "error"
        ? html ? t("复制失败，请手动选择内容；格式复制不可用时可使用普通复制。") : t("复制失败，请手动选择文字。")
        : status === "copied" ? t("已复制") : ""}
    </span>
  </span>;
}
