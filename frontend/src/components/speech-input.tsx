"use client";

import { FormTextArea } from "@/components/form-field";
import { ActivityMark } from "@/components/activity-mark";
import { ContentButton } from "@/components/action-button";
import { useEffect, useId, useState, type ReactNode, type RefObject } from "react";
import { Check, Copy, Mic, Square, X } from "@/components/action-icons";
import { useT } from "./i18n";
import { useSpeech } from "./speech-provider";

// Keeping the microphone/status in this small component avoids rendering the
// full conversation or personal transcript every time the elapsed second ticks.
export function SpeechComposer({ draftKey, inputRef, onText, disabled = false, active = true, maxLength = 100_000, leading, children, className = "compose-actions" }: {
  draftKey: string; inputRef: RefObject<HTMLElement | null>; onText: (text: string) => void;
  disabled?: boolean; active?: boolean; maxLength?: number; leading?: ReactNode; children?: ReactNode; className?: string;
}) {
  const t = useT(), owner = useId();
  const speech = useSpeech();
  const register = speech?.register, cancel = speech?.cancel;
  const [copyNotice, setCopyNotice] = useState("");
  useEffect(() => {
    if (active) register?.(draftKey);
    return () => cancel?.(owner);
  }, [active, draftKey, register, cancel, owner]);
  useEffect(() => { if (disabled || !active) cancel?.(owner); }, [disabled, active, cancel, owner]);
  useEffect(() => {
    const form = inputRef.current?.closest("form");
    // An explicit ordinary send abandons an unfinished recording, rather than
    // letting its delayed result populate a new, already-cleared draft.
    const send = () => cancel?.(owner);
    form?.addEventListener("submit", send, true);
    return () => form?.removeEventListener("submit", send, true);
  }, [inputRef, cancel, owner]);

  const view = speech?.view;
  const own = view?.owner === owner;
  const recording = own && view.phase === "recording";
  const capturing = own && (view.phase === "recording" || view.phase === "permission");
  const transcribing = own && view.phase === "transcribing";
  const busy = own && (view.phase === "permission" || transcribing);
  const occupied = Boolean(view && view.owner && view.owner !== owner && (view.phase === "recording" || view.phase === "permission" || view.phase === "transcribing"));
  const shown = active && speech?.capabilities?.enabled;

  return <>
    {shown && own && view.phase !== "idle" ? <div className={`speech-feedback speech-${view.phase}`} aria-label={t("语音输入")}>
      <div className="speech-status-row">
        {view.phase === "completed" ? <Check size={15} aria-hidden="true" /> : busy ? <ActivityMark size={15} /> : recording ? <span className="speech-recording-dot" aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
        <span role={view.phase === "error" ? "alert" : "status"}>{t(view.phase === "permission" ? "正在请求麦克风…" : recording ? "正在录音" : transcribing ? "正在转写…" : view.message)}</span>
        {recording ? <span className="speech-elapsed" aria-hidden="true">{Math.floor(view.seconds / 60)}:{String(view.seconds % 60).padStart(2, "0")}</span> : null}
        <div className="speech-status-actions">
          {recording ? <ContentButton type="button" onClick={() => speech.stop(owner)} aria-label={t("停止并转写")}><Square size={13} />{t("停止并转写")}</ContentButton> : null}
          {view.recovery === "check" ? <ContentButton type="button" onClick={() => speech.recover(owner)}>{t("检查转写状态")}</ContentButton> : view.recovery === "retry" ? <ContentButton type="button" onClick={() => speech.retry(owner)}>{t("重试转写")}</ContentButton> : null}
          <ContentButton type="button" className="speech-dismiss" aria-label={t(capturing ? "取消录音" : transcribing ? "取消转写" : "关闭语音提示")} title={t(capturing ? "取消录音" : transcribing ? "取消转写" : "关闭语音提示")} onClick={() => { speech.cancel(owner); setCopyNotice(""); }}><X size={15} /></ContentButton>
        </div>
      </div>
      {capturing ? <p className="speech-privacy">{t("音频将发送给管理员配置的语音服务，仅用于转写。")}</p> : null}
      {view.recognized ? <div className="speech-overflow"><FormTextArea label={t("识别文字")} isLabelHidden readOnly rows={3} value={view.recognized} /><ContentButton type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(view.recognized!); setCopyNotice("已复制识别文字"); }
        catch { setCopyNotice("复制失败，请手动选择文字。"); }
      }}><Copy size={13} />{t("复制识别文字")}</ContentButton>{copyNotice ? <p role="status">{t(copyNotice)}</p> : null}</div> : null}
    </div> : null}
    <div className={className}>{leading}
      {shown ? <ContentButton type="button" className="speech-microphone" aria-label={t("语音输入")}
        title={t(occupied ? "另一个输入框正在使用语音。" : recording ? "停止并转写" : "语音输入")}
        aria-pressed={recording} aria-busy={busy || undefined} disabled={disabled || occupied || busy}
        onClick={() => {
          setCopyNotice("");
          if (recording) speech.stop(owner);
          else speech.start({ owner, draftKey, input: inputRef, onText, limit: maxLength });
        }}>
        {recording ? <Square size={18} fill="currentColor" strokeWidth={0} /> : <Mic size={18} />}
      </ContentButton> : null}
      {children}
    </div>
  </>;
}
