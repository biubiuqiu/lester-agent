"use client";

import { CornerDownLeft } from "@/components/action-icons";
import { ActionButton } from "@/components/action-button";
import { useT } from "./i18n";

type Props = {
  disabled: boolean;
  hasText: boolean;
  textOnly: boolean;
  pending: "adjust" | "next" | null;
  onAccept: () => Promise<void>;
};

// Enter always submits the form (the next task). Steering stays explicit.
export function ActiveTaskActions({ disabled, hasText, textOnly, pending, onAccept }: Props) {
  const t = useT();
  const hint = t(textOnly ? "在当前步骤结束后补充这段文字，不停止任务。" : "附件和 @ 引用请使用下一任务队列。");
  const supplement = t("补充当前任务");
  const queue = t("发送到队列");
  const nextHint = t("发送后排队，当前任务完成后开始。");
  return <>
    {hasText && <ActionButton
      {...{ title: hint }}
      type="button" className="current-task-supplement" size="md" variant="ghost"
      label={supplement} aria-label={supplement} aria-description={hint}
      isDisabled={disabled || !textOnly} isLoading={pending === "adjust"} loadingLabel={t("发送中")}
      onClick={() => void onAccept()}
    >
      <span className="current-task-label">{supplement}</span>
      <span className="current-task-short">{t("补充")}</span>
    </ActionButton>}
    <ActionButton
      {...{ title: nextHint }}
      type="submit" className="next-task-queue" size="md" variant="primary"
      label={queue} aria-label={queue} aria-description={nextHint} aria-keyshortcuts="Enter"
      isDisabled={disabled} isLoading={pending === "next"} loadingLabel={t("发送中")}
    >
      <span className="queue-button-label">{t("排队")}<CornerDownLeft size={13} aria-hidden="true" /></span>
    </ActionButton>
  </>;
}
