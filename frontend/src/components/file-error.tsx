"use client";

import { Collapsible } from "@astryxdesign/core/Collapsible";
import { ActionButton } from "@/components/action-button";

import { T, useT } from "@/components/i18n";
export function FileError({ detail, onRetry }: { detail: string; onRetry: () => void }) {
  const t = useT();
  return <div className="file-error" role="alert">
    <strong><T>{"暂时无法读取文件"}</T></strong>
    <p><T>{"请重试。此操作只重新读取文件，不会重新执行任务。"}</T></p>
    <ActionButton label={t("重新读取")} variant="ghost" type="button" onClick={onRetry} />
    <Collapsible trigger={t("查看详情")} defaultIsOpen={false}><p>{t(detail)}</p></Collapsible>
  </div>;
}
