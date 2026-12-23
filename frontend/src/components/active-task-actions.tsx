"use client";
import { ActionButton } from "@/components/action-button";
import { CornerDownLeft } from "lucide-react";
import { useT } from "./i18n";
export function ActiveTaskActions({ disabled, textOnly, pending, onAccept }: { disabled: boolean; textOnly: boolean; pending: boolean; onAccept: () => Promise<void> }) {
  const t = useT();
  const native = { title: t(textOnly ? "在当前步骤结束后补充这段文字，不停止任务。" : "附件和 @ 引用请使用下一任务队列。") };
  return <ActionButton
    {...native}
    type="button"
    className="current-task-supplement"
    size="md"
    variant="ghost"
    icon={<CornerDownLeft size={16} />}
    isDisabled={disabled || !textOnly}
    isLoading={pending}
    loadingLabel={t("发送中")}
    label={t("补充当前任务")}
    onClick={() => void onAccept()}
  ><span className="current-task-label">{t("补充当前任务")}</span></ActionButton>;
}
