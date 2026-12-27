"use client";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useI18n, useT } from "@/components/i18n";
import { ActivityMark } from "./activity-mark";
import { ChatMessageList, ChatMessage, ChatMessageBubble, ChatMessageMetadata, ChatSystemMessage } from "@astryxdesign/core/Chat";
import type { Deliverable, Message } from "@/lib/api";
import Link from "next/link";
import { ProjectRulesReceipt } from "./project-rules";
import { MessageContent, MessageCopyActions, UserMessageActions } from "./message-content";
import { RunEvent, RunNarrative } from "./tool-timeline";
import { timelineDeliveries } from "@/lib/deliverables";
import { useFileWorkspace } from "./file-workspace";
import { DeliveryFiles } from "./delivery-files";
import { FileGlyph } from "./file-glyph";
import { SkillGlyph } from "./product-glyph";
import { ConversationIcon } from "./workspace-icons";
import { withoutPersistedModelText } from "@/lib/model-text-events";
import { orderedMessages, runSegments, segmentOrder } from "@/lib/timeline-order";
import { Fragment, memo, useMemo, useRef } from "react";

type TimelineItem =
  | { kind: "message"; id: string; order: number; message: Message }
  | { kind: "run"; id: string; order: number; events: RunEvent[]; hideFinalText: boolean };

type TimelineProps = {
  messages: Message[];
  events: RunEvent[];
  isStreaming: boolean;
  onReuse?: (text: string) => void;
  awaitingFirstOutput?: boolean;
};

export function ConversationTimeline({ messages, events, isStreaming, onReuse, awaitingFirstOutput }: TimelineProps) {
  const t = useT();
  const items = useMemo(() => buildTimeline(messages, events), [messages, events]);
  const { deliverables, conversationId } = useFileWorkspace();
  const deliveries = useMemo(() => timelineDeliveries(items, deliverables, conversationId), [items, deliverables, conversationId]);
  const { locale } = useI18n();
  const date = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "long" }), [locale]);
  const today = date.format(new Date());
  const dates = items.map(item => {
    const created = item.kind === "message" ? item.message.created_at : item.events[0]?.created_at;
    return created ? date.format(new Date(created)) : "";
  });
  return <><ChatMessageList className="conversation-stream" isStreaming={isStreaming}>{items.map((item, index) => {
    const day = dates[index], showDate = day && day !== dates[index - 1] && (index > 0 || day !== today);
    const files = deliveries.get(item.id);
    return <Fragment key={item.id}>{showDate && <ChatSystemMessage className="conversation-day" variant={index ? "divider" : "default"}>{day}</ChatSystemMessage>}
      {item.kind === "message" ? <TimelineMessage message={item.message} deliveries={files} onReuse={item.message.role === "user" ? onReuse : undefined} /> : <>
        <RunNarrative presentation="focus" events={item.events} hideFinalText={item.hideFinalText} />
        {files && <DeliveryFiles records={files} />}
      </>}
    </Fragment>;
  })}
    {awaitingFirstOutput && <span className="session-first-output" role="status">
      <ActivityMark size={18} /><span className="visually-hidden">{t("正在生成回复")}</span>
    </span>}
  </ChatMessageList>
  </>;
}

const TimelineMessage = memo(function TimelineMessage({ message, deliveries, onReuse }: { message: Message; deliveries?: Deliverable[]; onReuse?: TimelineProps["onReuse"] }) {
  const { locale } = useI18n();
  const t = useT();
  const contentRef = useRef<HTMLDivElement>(null);
  const isUser = message.role === "user";
  return (
    <ChatMessage sender={isUser ? "user" : "assistant"} className={`chat-message ${isUser ? "user" : "assistant"}`}
      data-message-id={message.id} data-message-seq={message.seq?.toString()}>
      <ChatMessageBubble width={isUser ? "fit-content" : "100%"} variant={isUser ? "filled" : "ghost"} metadata={
        <ChatMessageMetadata
          timestamp={<time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</time>}
          footer={message.content.trim() ? (isUser
            ? <UserMessageActions content={message.content} onReuse={onReuse} />
            : <MessageCopyActions content={message.content} contentRef={contentRef} />) : undefined}
        />
      }>
        <MessageContent fullWidth charts={!isUser} content={message.content} linkFiles={!isUser} contentRef={contentRef} quoteSource={!isUser ? t("引用回答") : undefined} />
        {deliveries && <DeliveryFiles records={deliveries} />}
        {message.metadata?.attachments?.length ? <div className="message-attachments">{message.metadata.attachments.map(attachment =>
          <Card key={attachment.id} className="message-attachment" variant="muted" padding={2}>
            <FileGlyph file={{ name: attachment.original_name }} />
            <span><strong>{attachment.original_name}</strong><small>{formatBytes(attachment.size_bytes)} · .agent/upload</small></span>
          </Card>)}</div> : null}
        {message.metadata?.contexts?.map(entry => <Collapsible className="message-context" key={entry.id} defaultIsOpen={false} trigger={`@${entry.title} · v${entry.version}`}><pre>{entry.content}</pre></Collapsible>)}
        {message.metadata?.conversations?.length || message.metadata?.skills?.length ? <div className="message-reference-list">
          {message.metadata.conversations?.map(entry => <Link key={`conversation:${entry.id}`} href={`/app/c/${encodeURIComponent(entry.id)}`} target="_blank" rel="noopener noreferrer" title={t("会话引用 · 截至消息序号 {0}", [entry.max_seq])}><ConversationIcon size={13} /><span>@{entry.title}</span><small>{t("会话")}</small></Link>)}
          {message.metadata.skills?.map(entry => <span key={`skill:${entry.id}`} title={`${entry.slug} · v${entry.version}`}><SkillGlyph slug={entry.slug} size={13} /><span>@{entry.name}</span><small>Skill</small></span>)}
        </div> : null}
        <ProjectRulesReceipt rules={message.metadata?.project_rules} />
        {message.role === "assistant" && message.content.trim() && Number.isSafeInteger(message.seq) && message.seq! > 0 ? <span aria-hidden="true" data-reply-read-id={message.id} style={{ display: "block", width: 1, height: 1 }} /> : null}
      </ChatMessageBubble>
    </ChatMessage>
  );
});

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function buildTimeline(messages: Message[], events: RunEvent[]): TimelineItem[] {
  messages = orderedMessages(messages);
  const items: TimelineItem[] = messages.map((message, index) => ({
    kind: "message",
    id: `message-${message.id}`,
    order: index * 10,
    message,
  }));
  const foldedMessages = new Set<string>();
  const byID = new Map(messages.filter(message => message.role === "assistant").map(message => [message.id, message]));
  const runs = new Map<string, RunEvent[]>();
  for (const event of events) {
    const run = runs.get(event.run_id) ?? [];
    run.push(event);
    runs.set(event.run_id, run);
  }
  for (const [runID, runEvents] of runs) {
    for (const segment of runSegments(runEvents)) {
      const lastTool = segment.findLast(event => event.type === "TOOL_STARTED");
      const sortedEvents = withoutPersistedModelText(segment, messages).map(event => {
        if (!lastTool || event.id >= lastTool.id || event.type !== "MODEL_COMPLETED") return event;
        const message = byID.get(String(event.payload.message_id));
        if (!message) return event;
        foldedMessages.add(message.id);
        return { ...event, type: "MODEL_TEXT", payload: { text: message.content } };
      });
      const hideFinalText = hasPersistedFinalMessage(sortedEvents, messages);
      if (!hasVisibleNarrative(sortedEvents, hideFinalText)) continue;
      items.push({
        kind: "run",
        id: `run-${runID}-${segment[0].id}`,
        order: segmentOrder(segment, messages),
        events: sortedEvents,
        hideFinalText,
      });
    }
  }
  return items.filter(item => item.kind !== "message" || !foldedMessages.has(item.message.id)).toSorted((a, b) => a.order - b.order || itemPriority(a) - itemPriority(b));
}

function hasVisibleNarrative(events: RunEvent[], hideFinalText: boolean) {
  if (events.some((event) => event.type === "TOOL_STARTED" || event.type === "RUN_FAILED" || event.type === "RUN_CANCELLED")) return true;
  const textCount = events.filter((event) => event.type === "MODEL_TEXT" || event.type === "MODEL_DELTA").length;
  const completed = events.some((event) => event.type === "RUN_COMPLETED");
  return completed && hideFinalText ? textCount > 1 : textCount > 0;
}

function hasPersistedFinalMessage(events: RunEvent[], messages: Message[]) {
  if (!events.some((event) => event.type === "RUN_COMPLETED")) return false;
  let content = "";
  for (const event of events) {
    if (event.type === "MODEL_STARTED") content = "";
    if (event.type === "MODEL_TEXT") content = String(event.payload.text ?? "");
    if (event.type === "MODEL_DELTA") content += String(event.payload.delta ?? "");
  }
  content = content.trim();
  if (!content) return false;
  const startedAt = new Date(events[0]?.created_at ?? 0).getTime();
  return messages.some((message) => message.role === "assistant"
    && new Date(message.created_at).getTime() >= startedAt
    && message.content.trim() === content);
}

function itemPriority(item: TimelineItem) {
  if (item.kind === "run") return 1;
  return item.message.role === "user" ? 0 : 2;
}
