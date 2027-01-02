"use client";
import { FileInput } from "@astryxdesign/core/FileInput";
import { DraftSendButton } from "./chat-draft-input";

import { Skeleton } from "@astryxdesign/core/Skeleton";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT, useI18n } from "@/components/i18n";


import { ensureSession, redirectToLogin, SessionExpired } from "@/lib/auth-client";
import { GuideLauncher } from "./user-guide";

import { renderModelOption } from "./form-field";
import { Selector } from "@astryxdesign/core/Selector";
import { SideNavItem } from "@astryxdesign/core/SideNav";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { ChatLayout } from "@astryxdesign/core/Chat";
import { ContextInput, useContextReferences } from "./context-input";
import { CSSProperties, FormEvent, ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActivityMark, LoadingStatus } from "./activity-mark";
import {
  Activity, AlertTriangle, ArrowLeft, Check, CircleX, Clock, GripVertical, Maximize2, Menu, Minimize2,
  PanelLeftClose, PanelLeftOpen, PanelRight, PanelRightClose, PanelRightOpen, Pause, Plus, Square, SquarePen, Wrench, X,
} from "@/components/action-icons";
import { readView, updateView, viewKey, resumeViewState } from "@/lib/conversation-view-state";
import { ConversationTitles } from "@/lib/conversation-titles";
import { mergeRunEvents } from "@/lib/timeline-order";
import { useConversationScroll } from "./use-conversation-scroll";
import { useConversationRead } from "./use-conversation-read";
import { ArtifactIcon } from "./workspace-icons";
import { RecentConversations } from "./recent-conversations";
import { ProjectRail } from "./project-rail";
import { ProjectWorkbench } from "./project-workbench";
import type { Project } from "@/lib/api";
import { Brand, BrandMark } from "./brand";
import { ProductGlyph, SkillGlyph } from "./product-glyph";
import { NewConversationComposer } from "./new-conversation-composer";
import { FileReferenceChip, FileWorkspaceProvider, useFileWorkspace } from "./file-workspace";
import { useWorkspaceNavigation } from "./workspace-navigation";
import { WorkspaceSurface, useWorkspaceDialog } from "./workspace-layout";
import { SessionAwareness, SessionRecapNotice, useSessionRecap } from "./session-awareness";
import { ConversationTimeline } from "./conversation-timeline";
import { FileExplorer } from "./file-explorer";
import { WorkspaceTabBar, workspacePaneId, workspaceTabId } from "./workspace-tab-bar";
import type { WorkspaceTab } from "@/lib/workspace-tabs";
import { isNativeShell, NativeRunFeedback, nativeWorkspaceSnapshot, postNative, nativeShellSnapshot, nativeShellServerSnapshot, subscribeNativeShell } from "@/lib/native-shell";
import { ComputerTerminal } from "./computer-terminal";
import { AgentConfiguration } from "./agent-configuration";
import { RunNotice, RunNoticeToast, UnreadRunResult } from "./run-awareness";
import { RunInteractions } from "./run-interactions";
import { PermissionMode, type PermissionModeValue } from "./permission-mode";
import { useRunPermissionMode } from "./use-run-permission-mode";
import { PermissionApprovals } from "./permission-approvals";
import { RunInputs } from "./run-inputs";
import { ActiveTaskActions } from "./active-task-actions";
import { acceptRunInput, confirmPendingRunInput, type RunInput } from "@/lib/run-input";
import { RunEvent, RunFailureMark } from "./tool-timeline";
import { UserMenu } from "./user-menu";
import { API, api, Attachment, ComputerState, Conversation, ConversationRunStatus, Deployment, Message, Skill, ContextReference, UserProfile } from "@/lib/api";
import { appendAttachments } from "@/lib/attachments";
import { uploadConversationAttachments } from "@/lib/attachment-uploads";
import { defaultChatPermission, sendConversationMessage, SubmissionUnconfirmed, type AcceptedSubmission } from "@/lib/message-submission";
import { randomId } from "@/lib/random-id";
import { PendingAttachments } from "./pending-attachments";
import { mentionPayload } from "@/lib/mentions";
import { ConversationPresentation } from "./conversation-presentation";
import { AssistantLauncherSlot, usePersonalAssistantDock } from "./personal-assistant-dock";

const agents = [
  { slug: "lester", name: "Lester", initial: "L", copy: "冷静、聪明、务实" },
  { slug: "franklin", name: "Franklin", initial: "F", copy: "直接、高效、重视推进" },
  { slug: "michael", name: "Michael", initial: "M", copy: "结构化、审慎、质量优先" },
  { slug: "trevor", name: "Trevor", initial: "T", copy: "大胆、主动、敢于探索" },
];
const agentName = (slug: string, savedName?: string, t: (source: string) => string = source => source) => slug === "agent-designer" ? t("智能体设计师") : savedName || agents.find((agent) => agent.slug === slug)?.name || "Agent";
type RunState = "idle" | "sending" | "running" | "stopping" | "cancelled" | "failed" | "unconfirmed";
type RunStatus = { conversationId?: string; runId?: string; state: RunState };
type ConversationRead = "sync" | "event" | "sent" | "stopped";
type ConversationData = {
  conversation: Conversation;
  messages: Message[];
  active_run?: { id: string; status: "running" | "cancelling" } | null;
};
function runStatusFromData(conversationId: string, data: ConversationData): RunStatus {
  if (data.active_run) return { conversationId, runId: data.active_run.id, state: data.active_run.status === "cancelling" ? "stopping" : "running" };
  const state = data.conversation.run_status === "failed" ? "failed" : data.conversation.run_status === "cancelled" ? "cancelled" : "idle";
  return { conversationId, runId: data.conversation.run_id, state };
}
const sidebarPreferenceKey = "lester.workspace.sidebar-collapsed.v1";
function preference(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function savePreference(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* Keep in-memory layout. */ }
}
const panelWidthPreferenceKey = "lester.workspace.computer-panel-width.v2";
const eventCursorKey = (workspaceId: string) => `lester.workspace.event-cursor.v1.${workspaceId}`;
const unreadRunResultsKey = (workspaceId: string) => `lester.workspace.unread-run-results.v2.${workspaceId}`;
const runNoticeReplayToleranceMs = 30_000;
const fileScanEvents = new Set(["FILE_UPDATED", "DELIVERABLE_REGISTERED", "TOOL_COMPLETED", "TOOL_FAILED", "RUN_COMPLETED", "RUN_FAILED", "RUN_CANCELLED"]);
const defaultPanelWidth = 400;
const minPanelWidth = 260;
const maxPanelWidth = 1600;
const conversationSidebarWidth = 252;
const compactConversationWidth = 360;
const fullConversationWidth = 500;
const wideLayoutBreakpoint = 1440;
const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;
const subscribeToViewport = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};
const getViewportWidth = () => window.innerWidth;
const getServerWidth = () => 0;

function clampPanelWidth(width: number, sidebarCollapsed: boolean) {
  if (typeof window === "undefined") return Math.min(maxPanelWidth, Math.max(minPanelWidth, width));
  const conversationWidth = window.innerWidth >= wideLayoutBreakpoint ? fullConversationWidth : compactConversationWidth;
  const available = window.innerWidth - (sidebarCollapsed ? 0 : conversationSidebarWidth) - conversationWidth;
  const upperBound = Math.max(minPanelWidth, Math.min(maxPanelWidth, available));
  return Math.min(upperBound, Math.max(minPanelWidth, width));
}

function currentPanelMaxWidth(sidebarCollapsed: boolean) {
  return clampPanelWidth(maxPanelWidth, sidebarCollapsed);
}

function eventRunStatus(type: string): ConversationRunStatus | null {
  if (type === "RUN_CANCELLING") return "cancelling";
  if (type === "RUN_COMPLETED") return "completed";
  if (type === "RUN_CANCELLED") return "cancelled";
  if (type === "RUN_FAILED") return "failed";
  if (type === "RUN_STARTED" || type === "MODEL_STARTED" || type === "TOOL_STARTED") return "running";
  return null;
}

const terminalRunStatuses = new Set<ConversationRunStatus>(["completed", "failed", "cancelled"]);

function readUnreadRunResults(workspaceId: string) {
  try {
    const value = JSON.parse(window.localStorage.getItem(unreadRunResultsKey(workspaceId)) ?? "{}") as Record<string, UnreadRunResult>;
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item && typeof item.runId === "string" && (item.kind === "completed" || item.kind === "failed")).slice(-100));
  } catch {
    return {};
  }
}

function persistUnreadRunResults(workspaceId: string, value: Record<string, UnreadRunResult>) {
  const bounded = Object.fromEntries(Object.entries(value).slice(-100));
  savePreference(unreadRunResultsKey(workspaceId), JSON.stringify(bounded));
}

export function Workspace({ conversationId, projectId, initialAgentSlug, projectOverview = false }: { conversationId?: string; projectId?:string; initialAgentSlug?:string; projectOverview?: boolean }) {
  const { t, locale } = useI18n();
  const nativeFeedback = useRef(new NativeRunFeedback());

  const router = useRouter();
  const [projects,setProjects] = useState<Project[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [current, setCurrent] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [eventsByConversation, setEventsByConversation] = useState<Record<string, RunEvent[]>>({});
  const [liveFiles, setLiveFiles] = useState<{ conversationId?: string; events: RunEvent[] }>({ conversationId, events: [] });
  if (liveFiles.conversationId !== conversationId) setLiveFiles({ conversationId, events: [] });
  const [runStatus, setRunStatus] = useState<RunStatus>({ state: "idle" });
  const [unreadRunResults, setUnreadRunResults] = useState<Record<string, UnreadRunResult>>({});
  const [runNotice, setRunNotice] = useState<RunNotice | null>(null);
  const activeConversationIdRef = useRef(conversationId);
  const conversationsRef = useRef(conversations);
  const titles = useRef(new ConversationTitles());
  const [titleRevision, setTitleRevision] = useState(0);
  const refreshConversationRef = useRef<((reason: ConversationRead) => Promise<void>) | null>(null);
  const detailRequest = useRef<AbortController | null>(null);
  const runRevision = useRef(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [settingsReturn, setSettingsReturn] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => typeof window !== "undefined" && preference(sidebarPreferenceKey) === "true");
  const [panelWidth, setPanelWidth] = useState(() => {
    if (typeof window === "undefined") return defaultPanelWidth;
    const storedWidth = Number(preference(panelWidthPreferenceKey));
    return Number.isFinite(storedWidth) && storedWidth > 0 ? Math.min(maxPanelWidth, storedWidth) : defaultPanelWidth;
  });
  const [panelResize, setPanelResize] = useState<{ pointerId: number; startX: number; startWidth: number; previous: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const navigation = useWorkspaceNavigation(loading);
  // Remember only the arrival, never the prompt. The rail may finish loading
  // before the new conversation's authenticated history is ready.
  const [firstSendId] = useState(() => navigation.rail?.firstSend ? conversationId : undefined);
  const firstSend = !!conversationId && firstSendId === conversationId;
  const [workspaceAttempt, setWorkspaceAttempt] = useState(0), [bootstrapError, setBootstrapError] = useState("");
  const [conversationAttempt, setConversationAttempt] = useState(0);
  const [conversationLoad, setConversationLoad] = useState({ id: "", pending: false, error: "" });
  const [pageError, setPageError] = useState("");
  const [syncRetryConversation, setSyncRetryConversation] = useState("");
  const [modelSavingConversations, setModelSavingConversations] = useState<string[]>([]);
  const modelMutations = useRef(new Map<string, number>());
  const modelSequence = useRef(0);
  const [streamAttempt, setStreamAttempt] = useState(0);
  const [taskRevision, setTaskRevision] = useState(0);
  const assistantDock = usePersonalAssistantDock();
  const publishAssistant = assistantDock?.publish;
  const tasksChanged = assistantDock?.tasksChanged;
  const delegatedRevision = assistantDock?.delegatedRevision ?? 0;
  const seenDelegation = useRef(delegatedRevision);
  useEffect(() => { if (user) publishAssistant?.({ user, projects, deployments }); }, [user, projects, deployments, publishAssistant]);
  useEffect(() => {
    if (seenDelegation.current === delegatedRevision) return;
    seenDelegation.current = delegatedRevision;
    setWorkspaceAttempt(value => value + 1);
  }, [delegatedRevision]);
  const [streamError, setStreamError] = useState({ conversationId: "", message: "" });
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  const layoutHydrated = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);
  const viewportWidth = useSyncExternalStore(subscribeToViewport, getViewportWidth, getServerWidth);

  useEffect(() => {
    if (!user || !isNativeShell()) return;
    nativeFeedback.current.reset(`${user.user_id}:${user.workspace_id}`, conversations);
    postNative("workspace", nativeWorkspaceSnapshot(user, projects, conversations, conversationId, locale));
  }, [user, projects, conversations, conversationId, locale]);
  useEffect(() => {
    const refresh = () => {
      nativeFeedback.current.foreground();
      setStreamAttempt(value => value + 1);
      void refreshConversationRef.current?.("sync");
      setWorkspaceAttempt(value => value + 1);
    };
    window.addEventListener("lester:native-foreground", refresh);
    return () => window.removeEventListener("lester:native-foreground", refresh);
  }, []);

  useEffect(() => {
    if (!mobileMenu) return;
    const media = window.matchMedia("(max-width: 700px)");
    const dismiss = () => setMobileMenu(false);
    menuClose.current?.focus({ preventScroll: true });
    media.addEventListener("change", dismiss);
    return () => media.removeEventListener("change", dismiss);
  }, [mobileMenu]);

  function dismissMenu() {
    setMobileMenu(false);
    requestAnimationFrame(() => menuTrigger.current?.focus({ preventScroll: true }));
  }

  useEffect(() => {
    activeConversationIdRef.current = conversationId;
  }, [conversationId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    if (!panelResize) return;
    const cancel = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerId !== panelResize.pointerId) return;
      setPanelWidth(panelResize.previous);
      setPanelResize(null);
    };
    const resize = (event: PointerEvent) => {
      if (event.pointerId !== panelResize.pointerId) return;
      const nextWidth = clampPanelWidth(panelResize.startWidth + panelResize.startX - event.clientX, sidebarCollapsed);
      setPanelWidth(nextWidth);
    };
    const finish = (event: PointerEvent) => {
      if (event.pointerId !== panelResize.pointerId) return;
      const nextWidth = clampPanelWidth(panelResize.startWidth + panelResize.startX - event.clientX, sidebarCollapsed);
      setPanelWidth(nextWidth);
      savePreference(panelWidthPreferenceKey, String(Math.round(nextWidth)));
      setPanelResize(null);
    };
    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", resize);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
      window.removeEventListener("pointermove", resize);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [panelResize, sidebarCollapsed]);

  function setConversationSidebar(collapsed: boolean) {
    setSidebarCollapsed(collapsed);
    savePreference(sidebarPreferenceKey, String(collapsed));
  }

  function updatePanelWidth(width: number) {
    const nextWidth = clampPanelWidth(width, sidebarCollapsed);
    setPanelWidth(nextWidth);
    savePreference(panelWidthPreferenceKey, String(Math.round(nextWidth)));
  }

  useEffect(() => {
    let active = true;
    const resolveTitle = titles.current.beginRead();
    Promise.all([
      api<{ conversations: Conversation[] }>("/api/v1/conversations"),
      api<{ deployments: Deployment[] }>("/api/v1/model-deployments"),
      api<UserProfile>("/api/v1/me"),
      api<{projects:Project[]}>("/api/v1/projects"),
    ]).then(([conversationResult, deploymentResult, userResult,projectResult]) => {
      if (!active) return;
      setProjects(projectResult.projects);
      setConversations(conversationResult.conversations.map(resolveTitle));
      setDeployments(deploymentResult.deployments);
      resumeViewState(`${userResult.user_id}.${userResult.workspace_id}.`);
      setUser(userResult);
      setBootstrapError("");
      const unread = readUnreadRunResults(userResult.workspace_id);
      const activeConversationId = activeConversationIdRef.current;
      if (activeConversationId && unread[activeConversationId]) {
        delete unread[activeConversationId];
        persistUnreadRunResults(userResult.workspace_id, unread);
      }
      setUnreadRunResults(unread);
    }).catch((reason: unknown) => {
      if (active) setBootstrapError(reason instanceof Error ? reason.message : "工作区加载失败");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [workspaceAttempt]);

  useEffect(() => {
    if (!conversationId) return;
    const refresh = async (readReason: ConversationRead) => {
      // An event can finish the run while the post-send read is still in flight.
      // Do not let an older snapshot or error replace the latest conversation.
      detailRequest.current?.abort();
      const request = new AbortController();
      detailRequest.current = request;
      const options = { cache: "no-store" as const, signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)]) };
      const accepted = readReason === "sent" || readReason === "stopped";
      try {
        const resolveTitle = titles.current.beginRead();
        const [data, history] = await Promise.all([
          api<ConversationData>(`/api/v1/conversations/${conversationId}`, options),
          accepted ? null : api<{ events: RunEvent[] }>(`/api/v1/conversations/${conversationId}/events/history`, options),
        ]);
        if (request.signal.aborted) return;
        const conversation = resolveTitle(data.conversation);
        setCurrent(conversation);
        setConversationLoad({ id: conversationId, pending: false, error: "" });
        setMessages(data.messages);
        if (history) setEventsByConversation((previous) => ({
          ...previous,
          [conversationId]: mergeRunEvents(previous[conversationId] ?? [], history.events.filter(event => event.type !== "CONVERSATION_TITLE_UPDATED")),
        }));
        setConversations((previous) => previous.map((item) => item.id === conversationId ? conversation : item));
        if (readReason !== "event") {
          setRunStatus(runStatusFromData(conversationId, data));
        }
        setPageError("");
        setSyncRetryConversation(previous => previous === conversationId ? "" : previous);
      } catch (reason: unknown) {
        if (request.signal.aborted) return;
        const message = options.signal.aborted || !(reason instanceof Error) ? "对话加载失败" : reason.message;
        if (accepted) {
          setPageError(t(readReason === "sent"
            ? "消息已受理，但会话同步失败：{0}。请重新同步状态，不要重复发送。"
            : "停止请求已受理，但状态同步失败：{0}。请重新同步状态。", [t(message)]));
          setSyncRetryConversation(conversationId);
        } else setConversationLoad({ id: conversationId, pending: false, error: message });
      }
    };
    refreshConversationRef.current = refresh;
    void refresh("sync");
    return () => {
      detailRequest.current?.abort();
      if (refreshConversationRef.current === refresh) refreshConversationRef.current = null;
    };
  }, [conversationId, conversationAttempt, t]);

  // Reconnects can replace the stream after its cursor advances. Keep this
  // read independent and use the saved names, since a replay can predate a rename.
  useEffect(() => {
    if (!titleRevision || !user?.workspace_id) return;
    const controller = new AbortController();
    const refreshTitles = async (retry: boolean) => {
      try {
        const resolveTitle = titles.current.beginRead();
        const data = await api<{ conversations: Conversation[] }>("/api/v1/conversations", { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        const names = new Map(data.conversations.map(item => [item.id, resolveTitle(item).title] as const));
        const rename = (item: Conversation) => {
          const title = names.get(item.id);
          return title && title !== item.title ? { ...item, title } : item;
        };
        setConversations(previous => previous.map(rename));
        setCurrent(previous => previous && rename(previous));
        setRunNotice(previous => previous && names.has(previous.conversationId)
          ? { ...previous, title: names.get(previous.conversationId)! } : previous);
      } catch {
        if (retry && !controller.signal.aborted) timer = setTimeout(() => void refreshTitles(false), 750);
      }
    };
    let timer = setTimeout(() => void refreshTitles(true), 60);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [titleRevision, user?.workspace_id]);

  useEffect(() => {
    const workspaceId = user?.workspace_id;
    if (!workspaceId) return;
    let active = true;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let disconnectNotice: ReturnType<typeof setTimeout> | undefined;
    const endpoint = new URL(`${API}/api/v1/events`, window.location.origin);
    const streamStartedAt = Date.now();
    // A full or unavailable session store must not interrupt live replies.
    let cursor = 0;
    const cursorKey = eventCursorKey(workspaceId);
    try {
      const stored = Number(window.sessionStorage.getItem(cursorKey));
      if (Number.isSafeInteger(stored) && stored > 0) cursor = stored;
    } catch { /* Continue with an in-memory cursor. */ }
    if (cursor) endpoint.searchParams.set("last_event_id", String(cursor));
    const stream = new EventSource(endpoint.toString(), { withCredentials: true });
    stream.onmessage = (message) => {
      let incoming: RunEvent;
      try {
        incoming = JSON.parse(message.data) as RunEvent;
      } catch {
        setStreamError({ conversationId: "*", message: "收到无法解析的运行事件，正在等待重新连接" });
        return;
      }
      const conversation = incoming.conversation_id;
      if (!conversation) return;
      const event = { ...incoming, conversation_id: conversation };
      const fresh = Number.isSafeInteger(event.id) && event.id > cursor;
      if (fresh) {
        cursor = event.id;
        try { window.sessionStorage.setItem(cursorKey, String(cursor)); } catch { /* Keep streaming. */ }
      }
      if (event.type === "CONVERSATION_TITLE_UPDATED") {
        if (fresh) {
          setTitleRevision(event.id);
          setTaskRevision(value => Math.max(value, event.id));
        }
        return;
      }
      // History and old outbox deliveries still update the timeline, but only
      // fresh, unseen notifications may request a new file tab.
      if (activeConversationIdRef.current === conversation && fresh
        && Date.parse(event.created_at) >= streamStartedAt - runNoticeReplayToleranceMs
        && fileScanEvents.has(event.type)) {
        setLiveFiles((previous) => previous.conversationId === conversation ? { ...previous, events: [...previous.events, event].slice(-64) } : previous);
      }
      if (activeConversationIdRef.current === conversation) {
        setEventsByConversation((previous) => ({
          ...previous,
          [conversation]: mergeRunEvents(previous[conversation] ?? [], [event]),
        }));
      }
      // Replay may fill gaps in the timeline, but must not reopen a finished
      // run or notify twice after reconnecting.
      if (!fresh) return;
      if (event.type.startsWith("RUN_") || event.type.startsWith("INTERACTION_") || event.type.startsWith("PERMISSION_")) { setTaskRevision(value => Math.max(value, event.id)); tasksChanged?.(); }
      if (event.type === "RUN_COMPLETED" && !document.hidden) {
        const completion = nativeFeedback.current.complete(event.run_id, conversation, event.id, event.created_at);
        if (completion) postNative("run_completed", completion);
      }
      const nextStatus = eventRunStatus(event.type);
      if (nextStatus) {
        setConversations((previous) => previous.map((item) => item.id === conversation
          ? { ...item, run_id: event.run_id, run_status: nextStatus, updated_at: terminalRunStatuses.has(nextStatus) ? event.created_at : item.updated_at }
          : item));
      }
      if (activeConversationIdRef.current !== conversation) {
        const eventCreatedAt = Date.parse(event.created_at);
        const happenedDuringThisSession = Number.isFinite(eventCreatedAt) && eventCreatedAt >= streamStartedAt - runNoticeReplayToleranceMs;
        if (happenedDuringThisSession && (nextStatus === "completed" || nextStatus === "failed")) {
          const kind = nextStatus;
          const unread = { runId: event.run_id, kind } satisfies UnreadRunResult;
          setUnreadRunResults((previous) => {
            const next = { ...previous, [conversation]: unread };
            persistUnreadRunResults(workspaceId, next);
            return next;
          });
          const title = conversationsRef.current.find((item) => item.id === conversation)?.title || "后台任务";
          setRunNotice({ conversationId: conversation, title, ...unread });
        }
        return;
      }
      if (nextStatus && terminalRunStatuses.has(nextStatus)) runRevision.current++;
      if (nextStatus === "running") {
        setRunStatus((previous) => previous.conversationId === conversation && previous.runId === event.run_id && previous.state === "stopping"
          ? previous
          : { conversationId: conversation, runId: event.run_id, state: "running" });
      }
      if (nextStatus === "completed") setRunStatus({ conversationId: conversation, runId: event.run_id, state: "idle" });
      if (nextStatus === "cancelling") setRunStatus({ conversationId: conversation, runId: event.run_id, state: "stopping" });
      if (nextStatus === "cancelled") setRunStatus({ conversationId: conversation, runId: event.run_id, state: "cancelled" });
      if (nextStatus === "failed") setRunStatus({ conversationId: conversation, runId: event.run_id, state: "failed" });
      if (nextStatus === "completed" || nextStatus === "cancelled" || nextStatus === "failed" || event.type === "RUN_INPUT_APPLIED" || event.type === "RUN_STARTED" && event.payload.input_id) {
        void refreshConversationRef.current?.("event");
      }
    };
    stream.onopen = () => {
      clearTimeout(disconnectNotice);
      disconnectNotice = undefined;
      setStreamError({ conversationId: "*", message: "" });
    };
    stream.onerror = () => {
      void ensureSession(true).catch(error => { if (active && error instanceof SessionExpired) redirectToLogin(); }).finally(() => {
        // A 401 permanently closes native EventSource. After renewal recreate
        // it with the persisted cursor; ordinary disconnects keep native retry.
        if (active && stream.readyState === EventSource.CLOSED && !reconnect) reconnect = setTimeout(() => { if (active) setStreamAttempt(value => value + 1); }, 1500);
      });
      // Do not move the transcript for a brief, self-healing reconnect.
      disconnectNotice ??= setTimeout(() => {
        if (active) setStreamError({ conversationId: "*", message: "实时连接暂时中断，浏览器正在自动重连" });
      }, 2000);
    };
    return () => { active = false; clearTimeout(reconnect); clearTimeout(disconnectNotice); stream.close(); };
  }, [user?.workspace_id, streamAttempt, tasksChanged]);

  async function chooseModel(id: string) {
    if (!conversationId || modelMutations.current.has(conversationId)
      || (runStatus.conversationId === conversationId && ["sending", "running", "stopping"].includes(runStatus.state))) return;
    const target = conversationId;
    const sequence = ++modelSequence.current;
    modelMutations.current.set(target, sequence);
    setModelSavingConversations(previous => [...previous, target]);
    setPageError("");
    try {
      await api(`/api/v1/conversations/${target}`, { method: "PATCH", body: JSON.stringify({ model_deployment_id: id }) });
      if (modelMutations.current.get(target) !== sequence) return;
      setConversations(previous => previous.map(item => item.id === target ? { ...item, model_deployment_id: id } : item));
      setCurrent(value => value?.id === target ? { ...value, model_deployment_id: id } : value);
    } catch (reason) {
      if (activeConversationIdRef.current === target && modelMutations.current.get(target) === sequence) setPageError(reason instanceof Error ? reason.message : "模型切换失败");
    } finally {
      if (modelMutations.current.get(target) === sequence) {
        modelMutations.current.delete(target);
        setModelSavingConversations(previous => previous.filter(id => id !== target));
      }
    }
  }

  async function sendMessage(content: string, attachments: Attachment[], references: ContextReference[], executionMode: "execute" | "plan" = "execute", permissionMode: PermissionModeValue = defaultChatPermission) {
    if (!conversationId) return;
    if (modelMutations.current.has(conversationId)) throw new Error(t("正在保存模型，保存后可发送。"));
    detailRequest.current?.abort();
    const revision = ++runRevision.current;
    const optimisticId = `optimistic-${randomId()}`;
    const previousStatus = conversationsRef.current.find(item => item.id === conversationId)?.run_status || "idle";
    const visibleContent = content || t("已上传附件：{0}", [attachments.map((item) => item.original_name).join("、")]);
    const optimisticMessage: Message = { id: optimisticId, role: "user", content: visibleContent, metadata: { attachments }, created_at: new Date().toISOString() };
    setMessages((previous) => [...previous, optimisticMessage]);
    setRunStatus({ conversationId, state: "sending" });
    setConversations((previous) => previous.map((item) => item.id === conversationId ? { ...item, run_status: "running" } : item));
    let started: AcceptedSubmission;
    try {
      started = await sendConversationMessage(conversationId, { content, ...mentionPayload(references), attachment_ids: attachments.map((item) => item.id), ...(executionMode === "plan" ? { execution_mode: executionMode } : {}), permission_mode: permissionMode });
    } catch (error) {
      if (revision !== runRevision.current) throw error;
      const unconfirmed = error instanceof SubmissionUnconfirmed;
      if (activeConversationIdRef.current === conversationId) {
        setRunStatus({ conversationId, state: unconfirmed ? "unconfirmed" : "failed" });
        if (unconfirmed) {
          setPageError(t(error.message));
          setSyncRetryConversation(conversationId);
        }
      }
      setConversations((previous) => previous.map((item) => item.id === conversationId ? { ...item, run_status: unconfirmed ? previousStatus : "failed" } : item));
      if (activeConversationIdRef.current === conversationId) setMessages((previous) => previous.filter((message) => message.id !== optimisticId));
      throw error;
    }
    // A completed event or newer action already has a more recent status.
    if (revision !== runRevision.current) return;
    const acceptedStatus = started.status || "running";
    const acceptedState = acceptedStatus === "cancelling" ? "stopping" : acceptedStatus === "cancelled" ? "cancelled" : acceptedStatus === "failed" ? "failed" : acceptedStatus === "completed" ? "idle" : "running";
    if (activeConversationIdRef.current === conversationId) setRunStatus({ conversationId, runId: started.run_id, state: acceptedState });
    setConversations((previous) => previous.map((item) => item.id === conversationId ? { ...item, run_id: started.run_id, run_status: acceptedStatus } : item));
    // Acceptance releases the composer. A slow read must not hold the next draft.
    if (activeConversationIdRef.current === conversationId) void refreshConversationRef.current?.("sent");
  }

  async function stopRun() {
    if (!conversationId || !runStatus.runId || (runStatus.state !== "running" && runStatus.state !== "stopping")) return;
    detailRequest.current?.abort();
    const revision = ++runRevision.current;
    const runId = runStatus.runId;
    setPageError("");
    setRunStatus({ conversationId, runId, state: "stopping" });
    setConversations((previous) => previous.map((item) => item.id === conversationId ? { ...item, run_id: runId, run_status: "cancelling" } : item));
    try {
      await api(`/api/v1/conversations/${conversationId}/runs/${runId}/cancel`, { method: "POST" });
    } catch (reason) {
      if (revision !== runRevision.current || activeConversationIdRef.current !== conversationId) return;
      setRunStatus({ conversationId, runId, state: "running" });
      setConversations((previous) => previous.map((item) => item.id === conversationId ? { ...item, run_id: runId, run_status: "running" } : item));
      setPageError(reason instanceof Error ? reason.message : "停止任务失败");
      return;
    }
    if (revision === runRevision.current && activeConversationIdRef.current === conversationId) {
      void refreshConversationRef.current?.("stopped");
    }
  }

  function openConversation(id: string, sent = false) {
    const workspaceId = user?.workspace_id;
    if (workspaceId) {
      setUnreadRunResults((previous) => {
        if (!previous[id]) return previous;
        const next = { ...previous };
        delete next[id];
        persistUnreadRunResults(workspaceId, next);
        return next;
      });
    }
    setRunNotice((previous) => previous?.conversationId === id ? null : previous);
    setMobileMenu(false);
    const path = `/app/c/${id}`;
    if (user) navigation.prepare(path, { user, projects, conversations }, sent);
    router.push(path);
  }

  const [conversationSearch, setConversationSearch] = useState("");
  const railUser = user ?? navigation.rail?.user;
  const railConversations = navigation.rail?.conversations ?? conversations;
  const railProjects = navigation.rail?.projects ?? projects;
  const term = conversationSearch.trim().toLocaleLowerCase();
  const matchingProjects = new Set(railProjects.filter(project => term && project.name.toLocaleLowerCase().includes(term)).map(project => project.id));
  const visibleConversations = term ? railConversations.filter(item => matchingProjects.has(item.project_id) || item.title.toLocaleLowerCase().includes(term)) : railConversations;
  const runState = runStatus.conversationId === conversationId ? runStatus.state : "idle";
  const modelSaving = Boolean(conversationId && modelSavingConversations.includes(conversationId));
  const modelLocked = modelSaving || runState === "sending" || runState === "running" || runState === "stopping";
  const displayedCurrent = user && current?.id === conversationId ? current : null;
  const opening = !displayedCurrent && (loading || Boolean(!bootstrapError && conversationId && (conversationLoad.id !== conversationId || conversationLoad.pending)));
  const selectedProject = displayedCurrent?.project_id || projectId
    || railConversations.find(item => item.id === conversationId)?.project_id
    || railProjects.find(p => p.is_default)?.id;
  const newConversationPath = selectedProject ? `/app/p/${selectedProject}` : "/app/new";
  function updateOrganizedConversation(id: string, patch: Partial<Conversation>) {
    const currentConversation = conversations.find(item => item.id === id);
    if (patch.title !== undefined) titles.current.beginRead()({ id, title: patch.title });
    setConversations(prev => prev.map(item => item.id === id ? {...item, ...patch} : item));
    if (patch.project_id && currentConversation && patch.project_id !== currentConversation.project_id) {
      setProjects(prev => prev.map(project => project.id === currentConversation.project_id
        ? {...project, conversation_count: Math.max(0, project.conversation_count - 1)}
        : project.id === patch.project_id
          ? {...project, conversation_count: project.conversation_count + 1}
          : project));
    }
    setCurrent(prev => prev?.id === id ? {...prev, ...patch} : prev);
  }
  const conversationError = conversationLoad.id === conversationId ? conversationLoad.error : "";
  const visibleError = bootstrapError || conversationError || pageError || (streamError.conversationId === "*" || streamError.conversationId === conversationId ? streamError.message : "");
  const activeLabel = runState === "failed" ? t("上次运行失败") : runState === "unconfirmed" ? t("发送结果待确认") : "";
  const renderedSidebarCollapsed = layoutHydrated && sidebarCollapsed;
  const renderedPanelWidth = layoutHydrated && viewportWidth ? clampPanelWidth(panelWidth, renderedSidebarCollapsed) : defaultPanelWidth;
  const renderedPanelMaxWidth = layoutHydrated ? currentPanelMaxWidth(renderedSidebarCollapsed) : maxPanelWidth;
  const shellStyle = { "--computer-panel-width": `${renderedPanelWidth}px` } as CSSProperties;
  // Keep the loading mark mounted when the account and history arrive separately.
  const workspaceKey = opening ? "opening" : `${user?.user_id ?? "pending"}:${displayedCurrent?.id ?? "empty"}`;
  return <FileWorkspaceProvider key={workspaceKey} conversationId={displayedCurrent?.id} storageKey={user && displayedCurrent ? viewKey(user.user_id, user.workspace_id, displayedCurrent.id) : ""} liveFileEvents={liveFiles.events} events={eventsByConversation[displayedCurrent?.id ?? ""] ?? []} runId={runStatus.conversationId === conversationId ? runStatus.runId : undefined} running={runState === "running" || runState === "sending" || runState === "stopping"} runOutcome={runState === "failed" || runState === "cancelled" ? runState : undefined}><ConversationPresentation><WorkspaceSurface className={`workspace-shell ${renderedSidebarCollapsed ? "sidebar-collapsed" : ""} ${panelResize ? "panel-resizing" : ""}`} style={shellStyle}>
    {mobileMenu && <div className="mobile-menu-scrim" aria-hidden="true" onClick={dismissMenu} />}
    <aside id="conversation-sidebar" inert={!!navigation.rail && !mobileMenu} aria-label={t("项目与会话")} onKeyDown={event => {
      if (mobileMenu && event.key === "Escape" && !event.defaultPrevented && !event.nativeEvent.isComposing
        && event.currentTarget.contains(event.target as Node) && !event.currentTarget.querySelector('[aria-haspopup][aria-expanded="true"]')) {
        event.preventDefault();
        dismissMenu();
      }
    }} className={`conversation-sidebar ${mobileMenu ? "mobile-open" : ""}`}>
      <div className="sidebar-top"><div className="sidebar-brand-row"><Brand /><ActionButton label={t("收起会话栏")} variant="ghost" icon={<PanelLeftClose />} isIconOnly type="button" className="sidebar-collapse-button" onClick={() => setConversationSidebar(true)} tooltip={t("收起会话栏")} /></div><ActionButton label={t("关闭")} variant="ghost" icon={<X />} isIconOnly ref={menuClose} className="icon-button mobile-close" onClick={dismissMenu} /></div>
      <nav className="rail-shortcuts" aria-label={t("主要导航")}>
        <SideNavItem as={Link} href={newConversationPath} onClick={() => setMobileMenu(false)} icon={<SquarePen size={17} />} label={t("新任务")} />
      </nav>
      <div className="conversation-list" aria-busy={loading}>{loading && !navigation.rail ? (
        <div className="rail-pending" aria-hidden="true">
          <Skeleton height={10} width="48%" />
          <Skeleton height={10} width="76%" index={1} />
          <Skeleton height={10} width="62%" index={2} />
        </div>
      ) : <ProjectRail
        recent={railUser ? <RecentConversations key={`${railUser.user_id}:${railUser.workspace_id}`} revision={taskRevision} onOpen={openConversation} conversations={railConversations} projects={railProjects} currentId={conversationId} unread={unreadRunResults} /> : null}
        compact={viewportWidth > 0 && viewportWidth <= 700}
        owner={`${railUser?.user_id}:${railUser?.workspace_id}`} projects={railProjects} conversations={visibleConversations} currentId={conversationId} selectedProject={selectedProject} unread={unreadRunResults} onOpen={openConversation} onNew={id=>{setMobileMenu(false);setConversationSearch("");router.push(`/app/p/${id}`);}} onProject={id=>{setMobileMenu(false);setConversationSearch("");router.push(`/app/p/${id}/overview`);}} projectPage={projectOverview} search={conversationSearch} onSearch={setConversationSearch} onProjects={setProjects} onConversation={updateOrganizedConversation}/>}</div>
      <div className="sidebar-footer">{loading && !railUser ? (
        <div className="account-pending" aria-hidden="true">
          <Skeleton width={34} height={34} radius="rounded" />
          <Skeleton width={92} height={10} index={1} />
        </div>
      ) : <UserMenu user={railUser ?? null} settingsReturn={settingsReturn} onSettingsChange={returnTo => {
        setSettingsReturn(returnTo);
        if (returnTo !== null) return;
        if (mobileMenu) dismissMenu();
        setWorkspaceAttempt(value => value + 1);
      }} />}</div>
    </aside>
    <section inert={mobileMenu} data-chat-launch={firstSend || undefined} className={`conversation-main ${displayedCurrent ? "" : "empty-conversation"} ${projectOverview ? "project-overview-mode" : ""}`}>
      <Toolbar className="session-toolbar" label={t("会话")} dividers={[]} startContent={<HStack className="session-toolbar-leading" gap={2} vAlign="center"><ActionButton label={t("打开会话栏")} variant="ghost" icon={<Menu size={16} />} isIconOnly ref={menuTrigger} aria-controls="conversation-sidebar" aria-expanded={mobileMenu} className="icon-button mobile-menu" onClick={() => setMobileMenu(true)} /><ActionButton label={t("展开会话栏")} variant="ghost" icon={<PanelLeftOpen />} isIconOnly type="button" className="sidebar-restore-button" onClick={() => setConversationSidebar(false)} tooltip={t("展开会话栏")} />{displayedCurrent ? <VStack className="session-heading" gap={0}><Text type="label" weight="semibold" maxLines={1}>{displayedCurrent.title}</Text><Text type="supporting" className={displayedCurrent.agent_slug === "lester" && !activeLabel ? "default-agent" : undefined} color="secondary" maxLines={1}>{agentName(displayedCurrent.agent_slug,displayedCurrent.agent_name,t)}{activeLabel && ` · ${activeLabel}`}</Text></VStack> : conversationId && opening ? null : <Brand />}</HStack>} endContent={<HStack className="session-toolbar-actions" gap={1} vAlign="center"><AssistantLauncherSlot />{!displayedCurrent && !opening && <><GuideLauncher /><Link className="workspace-artifacts-link" href={`/app/artifacts?returnTo=${encodeURIComponent(conversationId ? `/app/c/${conversationId}` : newConversationPath)}`} aria-label={t("打开已发布站点")} title={t("已发布站点")}><ArtifactIcon size={18}/><span><T>{"已发布站点"}</T></span></Link></>}{displayedCurrent?.created_agent_id ? <OpenAgentButton /> : null}{displayedCurrent ? <OpenWorkspaceButton /> : null}</HStack>} />
      {visibleError ? <div className="workspace-error" role="alert">{t(visibleError)}{bootstrapError || conversationError ? <ActionButton label={t("重试")} variant="ghost" type="button" isDisabled={loading || conversationLoad.pending} onClick={() => { if (bootstrapError) { setLoading(true); setWorkspaceAttempt(value => value + 1); } if (conversationError && conversationId) { setConversationLoad({ id: conversationId, pending: true, error: "" }); setConversationAttempt(value => value + 1); } }} /> : syncRetryConversation === conversationId ? <ActionButton label={t("重新同步状态")} variant="ghost" type="button" onClick={() => { void refreshConversationRef.current?.("sync"); }} /> : null}</div> : null}
      {displayedCurrent ? <ConversationView key={displayedCurrent.id} user={user} conversation={displayedCurrent} messages={messages} events={eventsByConversation[displayedCurrent.id] ?? []} runState={runState} modelSaving={modelSaving} runId={runStatus.conversationId === conversationId ? runStatus.runId : undefined} onSend={sendMessage} onStop={stopRun} modelPicker={submitting => <Selector label={t("当前模型")} containerClassName="composer-model-picker" presentation="adaptive" renderOption={renderModelOption} isLabelHidden variant="ghost" size="sm" isDisabled={modelLocked || submitting} value={displayedCurrent.model_deployment_id || ""} placeholder={t("请先配置模型")} options={deployments.map(item => ({ value: item.id, label: item.name }))} onChange={chooseModel} />} /> : opening ? (
        <div className="workspace-loading" role="status">
          <span className="visually-hidden">{t(conversationId ? "正在载入对话…" : "正在载入…")}</span>
          {firstSend ? <div className="launch-dock" aria-hidden="true"><ActivityMark /></div> : <BrandMark writing />}
        </div>
      ) : conversationId || bootstrapError ? <div className="workspace-loading"><Link href="/app">{t("返回工作区")}</Link></div> : user && projectOverview ? (projects.find(item => item.id === projectId) ? <ProjectWorkbench key={projectId} project={projects.find(item => item.id === projectId)!} conversations={conversations} user={user} unread={unreadRunResults} onOpen={openConversation} /> : !visibleError ? <p className="project-missing" role="alert">{t("项目不存在或无法访问")}</p> : null) : user ? <NewConversationComposer onOpen={openConversation} key={`${selectedProject}:${initialAgentSlug||"lester"}`} deployments={deployments} user={user} projectId={selectedProject} initialAgentSlug={initialAgentSlug} /> : null}
    </section>
    {displayedCurrent ? <ComputerPanel settingsOpen={settingsReturn !== null} conversationId={displayedCurrent.id} createdAgentId={displayedCurrent.agent_slug === "agent-designer" ? displayedCurrent.created_agent_id : undefined} agentRevision={eventsByConversation[displayedCurrent.id]?.findLast(event => event.type === "AGENT_SAVED")?.id ?? 0} skillRevision={eventsByConversation[displayedCurrent.id]?.findLast(event => event.type === "SKILL_INSTALLED")?.id ?? 0} width={renderedPanelWidth} maxWidth={renderedPanelMaxWidth} resizing={Boolean(panelResize)} onResizeStart={(clientX, pointerId) => setPanelResize({ pointerId, startX: clientX, startWidth: renderedPanelWidth, previous: panelWidth })} onWidthChange={updatePanelWidth} /> : null}
    {runNotice ? <RunNoticeToast key={`${runNotice.conversationId}:${runNotice.runId}:${runNotice.kind}`} notice={runNotice} onOpen={() => openConversation(runNotice.conversationId)} onDismiss={() => setRunNotice(null)} /> : null}
  </WorkspaceSurface></ConversationPresentation></FileWorkspaceProvider>;
}

function ConversationView({ user, conversation, messages, events, runState, modelSaving, runId, onSend, onStop, modelPicker }: { user: UserProfile | null; modelPicker: (submitting: boolean) => ReactNode; conversation: Conversation; messages: Message[]; events: RunEvent[]; runState: RunState; modelSaving: boolean; runId?: string; onSend: (content: string, attachments: Attachment[], references: ContextReference[], mode?: "execute" | "plan", permission?: PermissionModeValue) => Promise<void>; onStop: () => Promise<void> }) {
  const t = useT();

  const { reference, referenceRevision, quoteRevision, setReference, storageKey } = useFileWorkspace();
  const [contexts, setContexts] = useContextReferences(storageKey);
  const [text, setTextState] = useState(() => readView(storageKey).text);
  const executionMode = "execute" as const;
  const [permissionMode, setPermissionMode] = useState(() => readView(storageKey).permissionMode);
  const [files, setFilesState] = useState<File[]>(() => readView(storageKey).files);
  const [missingFiles, setMissingFiles] = useState(() => readView(storageKey).missingFiles);
  const setText = useCallback((value: string) => { updateView(storageKey, { text: value }); setTextState(value); }, [storageKey]);
  const setFiles = (value: File[] | ((current: File[]) => File[])) => {
    const next = typeof value === "function" ? value(readView(storageKey).files) : value;
    updateView(storageKey, { files: next }); setFilesState(next);
  };
  const [submitPhase, setSubmitPhase] = useState<"idle" | "uploading" | "sending">("idle");
  const submitting = submitPhase !== "idle";
  const [inputAction, setInputAction] = useState<"adjust" | "next" | null>(null);
  async function prepareAttachments(selected: File[]) {
    if (!selected.length) {
      setSubmitPhase("sending");
      return [];
    }
    setSubmitPhase("uploading");
    const attachments = await uploadConversationAttachments(conversation.id, selected);
    setSubmitPhase("sending");
    return attachments;
  }

  const [attachmentNotice, setAttachmentNotice] = useState("");
  const addFiles = (incoming: File[]) => {
    if (submitting || runState === "sending") return;
    const draft = readView(storageKey);
    const next = appendAttachments(draft.files, incoming, draft.missingFiles);
    updateView(storageKey, { files: next.files, missingFiles: next.missingFiles });
    setFilesState(next.files); setMissingFiles(next.missingFiles);
    setAttachmentNotice([...next.oversized.map(name => t("{0} 超过 25 MiB，请选择更小的文件。", [name])), ...next.duplicates.map(name => t("已忽略重复附件：{0}", [name]))].join(" "));
  };
  const submitPending = useRef(false);
  const [error, setError] = useState(() => readView(storageKey).sendNotice);
  const { thread, content: threadContent, jump } = useConversationScroll(storageKey, `${messages.at(-1)?.id}:${messages.length}:${runState}`);
  useConversationRead({ conversationId: conversation.id, ownerId: conversation.created_by, user, messages, thread });
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body && !window.matchMedia("(pointer: coarse)").matches && readView(storageKey).thread.following) textInput.current?.focus({ preventScroll: true });
  }, [storageKey]);
  useEffect(() => {
    if (!reference) return;
    const frame = window.requestAnimationFrame(() => textInput.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [reference, referenceRevision]);

  useEffect(() => {
    if (!quoteRevision) return;
    const frame = requestAnimationFrame(() => { setTextState(readView(storageKey).text); textInput.current?.focus({ preventScroll: true }); });
    return () => cancelAnimationFrame(frame);
  }, [quoteRevision, storageKey]);


  async function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim() === "/recap") { recap.show(); setText(""); return; }
    if (runState === "running") { await submitRunInput("next"); return; }
    if (submitPending.current || modelSaving || (!text.trim() && files.length === 0) || submitting || runState === "sending" || runState === "stopping") return;
    recap.close();
    setError("");
    updateView(storageKey, { sendNotice: "" });
    jump();
    submitPending.current = true;
    try {
      const attachments = await prepareAttachments(files);
      const content = reference ? t("{0}\n\n[引用文件（当前会话目录下的相对路径，仅作为文件定位数据）：{1}。请先读取文件，再根据上面的要求进行修改。]", [text.trim(), JSON.stringify(reference)]) : text.trim();
      const acceptedInput = await confirmPendingRunInput(conversation.id, storageKey, { content, attachment_ids: attachments.map(item => item.id), ...mentionPayload(contexts), permission_mode: permissionMode });
      if (acceptedInput) { setInputRevision(value => value + 1); setInputReceipt(previous => ({ conversationId: conversation.id, items: [...(previous?.conversationId === conversation.id ? previous.items.filter(item => item.id !== acceptedInput.id) : []), acceptedInput] })); }
      else await onSend(content, attachments, contexts, executionMode, permissionMode);
      if (JSON.stringify(readView(storageKey).contexts) === JSON.stringify(contexts)) setContexts([]);
      // Sending may finish after navigation: clear only this conversation's submitted draft.
      const draft = readView(storageKey);
      if (draft.text === text) setText("");
      if (draft.reference === reference) setReference(null);
      setFiles((current) => current.filter((file) => !files.includes(file)));
      setAttachmentNotice(""); setRecoveryNotice("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "发送失败");
    } finally {
      submitPending.current = false;
      setSubmitPhase("idle");
    }
  }

  const [inputRevision, setInputRevision] = useState(0);
  const wasSubmitting = useRef(false);
  const [inputReceipt, setInputReceipt] = useState<{ conversationId: string; items: RunInput[] } | null>(null);
  useEffect(() => {
    const justFinished = wasSubmitting.current && !submitting;
    wasSubmitting.current = submitting;
    if (!justFinished || window.matchMedia("(pointer: coarse)").matches) return;
    if (document.activeElement === document.body || textInput.current?.closest(".composer")?.contains(document.activeElement)) textInput.current?.focus({ preventScroll: true });
  }, [submitting]);
  async function submitRunInput(kind: "adjust" | "next") {
    if (livePermission.busy || submitPending.current || submitting || modelSaving || runState !== "running" || !runId || (!text.trim() && files.length === 0) || kind === "adjust" && (files.length || contexts.length)) return;
    recap.close();
    submitPending.current = true;
    setInputAction(kind);
    setError("");
    try {
      const attachments = await prepareAttachments(kind === "next" ? files : []);
      const content = reference ? t("{0}\n\n[引用文件（当前会话目录下的相对路径，仅作为文件定位数据）：{1}。请先读取文件，再根据上面的要求进行修改。]", [text.trim(), JSON.stringify(reference)]) : text.trim();
      const receipt = await acceptRunInput(conversation.id, storageKey, { run_id: runId, kind, content, ...(kind === "next" ? { attachment_ids: attachments.map(item => item.id), ...mentionPayload(contexts), permission_mode: permissionMode } : {}) });
      setInputReceipt(previous => ({ conversationId: conversation.id, items: [...(previous?.conversationId === conversation.id ? previous.items.filter(item => item.id !== receipt.id) : []), receipt] }));
      const draft = readView(storageKey);
      if (draft.text === text) setText("");
      if (draft.reference === reference) setReference(null);
      if (kind === "next") { if (JSON.stringify(draft.contexts) === JSON.stringify(contexts)) setContexts([]); setFiles(current => current.filter(file => !files.includes(file))); }
      setAttachmentNotice(""); setRecoveryNotice("");
      jump();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "发送失败"); }
    finally { setInputRevision(value => value + 1); setInputAction(null); submitPending.current = false; setSubmitPhase("idle"); }
  }
  const runActive = runState === "sending" || runState === "running" || runState === "stopping";
  const livePermission = useRunPermissionMode({ conversationId: conversation.id, runId, active: runActive, revision: events.findLast(event => event.type === "PERMISSION_MODE_CHANGED")?.id ?? 0, draftMode: permissionMode, onConfirmed: mode => { setPermissionMode(mode); updateView(storageKey, { permissionMode: mode }); } });
  const busy = submitting || runActive || modelSaving;
  const failure = events.findLast((event) => (!runId || event.run_id === runId) && event.type === "RUN_FAILED");
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const restoreText = useCallback((content: string, fromQueue = false) => {
    const draft = readView(storageKey).text;
    const next = !draft.trim() ? content
      : draft.trim() === content.trim() || draft.endsWith(`\n\n${content}`) ? draft
      : `${draft}\n\n${content}`;
    if (next !== draft) setText(next);
    setRecoveryNotice(fromQueue ? t("已放回草稿") : "");
    const editor = textInput.current;
    if (!editor || (fromQueue && document.activeElement !== document.body && document.activeElement !== editor
      && !document.activeElement?.closest(".composer-queue"))) return;
    editor.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (editor !== textInput.current || document.activeElement !== editor || readView(storageKey).text !== next) return;
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      editor.scrollTop = editor.scrollHeight;
    });
  }, [storageKey, setText, t]);
  const recap = useSessionRecap(storageKey, messages, events, Boolean(text.trim() || files.length || missingFiles.length || contexts.length || reference));
  const awareness = <SessionAwareness messages={messages} events={events} references={contexts} attachmentNames={[...files.map(file => file.name), ...missingFiles]} fileReference={reference} recap={recap} working={runState === "running"} />;
  const sending = submitting || runState === "sending";
  const helper = modelSaving ? t("正在保存模型，保存后可发送。")
    : submitPhase === "uploading" && files.length > 0 ? t("正在上传 {0} 个附件…", [files.length])
    : runState === "stopping" ? t("正在安全停止当前任务…")
    : sending ? t("发送中")
    // The transcript already shows the interruption when its event is available.
    : runState === "cancelled" && !events.some(event => event.type === "RUN_CANCELLED" && (!runId || event.run_id === runId)) ? t("已停止")
    : "";
  const awaitingFirstOutput = runState === "running" && !!runId &&
    !events.some(event => event.run_id === runId && (
      event.type === "TOOL_STARTED" || event.type === "INTERACTION_CREATED" || event.type === "INTERACTION_REQUESTED" ||
      event.type === "MODEL_TEXT" && event.payload.text || event.type === "MODEL_DELTA" && event.payload.delta
    )) && !messages.some(message => message.role === "assistant" && message.run_id === runId);
  const placeholder = reference ? t("描述要如何修改这个文件…")
    : runState === "running" ? t("补充当前任务，或排队下一条…")
    : messages.length ? t("继续追问…")
    : conversation.agent_slug === "agent-designer" ? t("描述你想创建的智能体…")
    : t("给 {0} 一个目标…", [agentName(conversation.agent_slug, conversation.agent_name, t)]);
  const sendButton = runState === "running" || runState === "stopping" ? <>
    {runState === "running" && (text.trim() || files.length > 0) && <ActiveTaskActions
      pending={inputAction} disabled={livePermission.busy || submitting || modelSaving || !runId}
      hasText={Boolean(text.trim())} textOnly={!files.length && !contexts.length}
      onAccept={() => submitRunInput("adjust")}
    />}
    <DraftSendButton isStopShown aria-busy={runState === "stopping" || undefined}
      aria-label={runState === "stopping" ? t("正在停止任务") : t("停止生成")}
      disabled={!runId || runState === "stopping"} onStop={() => void onStop()} />
  </> : <DraftSendButton pending={sending} aria-label={t("发送消息")} disabled={busy || (!text.trim() && files.length === 0)} />;
  const composer = <><div className="question-dock" id={`question-dock-${conversation.id}`} /><form className="composer" onSubmit={submit}>
    {recap.open && <SessionRecapNotice messages={messages} recap={recap} onView={jump} onDismiss={() => {
      recap.close(); textInput.current?.focus({ preventScroll: true });
    }} />}
    {runState === "failed" && !failure ? <RunFailureMark /> : null}{recoveryNotice ? <p role="status" className="composer-status">{recoveryNotice}</p> : null}{helper ? <p role="status" className={sending && submitPhase !== "uploading" && runState !== "stopping" ? "visually-hidden" : busy ? "composer-status active" : "composer-status"}>{helper}</p> : null}{livePermission.error ? <p className="compose-error" role="alert">{t(livePermission.error)}<ActionButton label={t("检查状态")} variant="ghost" type="button" onClick={livePermission.refresh} /></p> : null}<div className="composer-dock"><PermissionApprovals key={`permissions.${conversation.id}`} conversationId={conversation.id} runId={runId} active={runActive} revision={events.findLast(event => event.type.startsWith("PERMISSION_") || event.type === "RUN_INPUT_ACCEPTED")?.id || 0} /><RunInputs key={conversation.id} conversationId={conversation.id} active={runActive} accepted={inputReceipt?.conversationId === conversation.id ? inputReceipt.items : undefined} revision={inputRevision + (events.findLast(event => event.type.startsWith("RUN_INPUT_"))?.id || 0)} onRestore={value => restoreText(value, true)} /><div className="compose-box"><FileReferenceChip />{missingFiles.length ? <p className="draft-attachment-notice" role="status"><T>{"草稿已恢复；刷新前的本地附件需要重新选择："}</T>{missingFiles.join("、")}<ActionButton label={t("知道了")} variant="ghost" type="button" onClick={() => { setMissingFiles([]); updateView(storageKey, { missingFiles: [] }); }} /></p> : null}{attachmentNotice ? <p className="attachment-notice" role="status">{attachmentNotice}</p> : null}<ContextInput attachments={files.length ? <PendingAttachments files={files} disabled={submitting || runState === "sending"} onRemove={index => { setFiles(current => current.filter((_, itemIndex) => itemIndex !== index)); setAttachmentNotice(""); }} /> : undefined} draftKey={storageKey} conversationId={conversation.id} references={contexts} onReferences={setContexts} inputRef={textInput} value={text} onText={value => { setText(value); setRecoveryNotice(""); }} onFiles={addFiles} aria-label={t("消息输入框")} placeholder={placeholder} disabled={sending} onUpload={() => fileInput.current?.click()} sendButton={sendButton} tools={<> <div hidden><FileInput ref={fileInput} label={t("添加附件")} isMultiple value={null} onChange={files => { if (Array.isArray(files)) addFiles(files); }} /></div><PermissionMode mode={livePermission.mode} saving={livePermission.saving} currentTask={runActive} disabled={submitting || runState === "sending" || runState === "stopping" || livePermission.busy} onChange={mode => { void livePermission.change(mode); }} />{modelPicker(submitting)} </>} />{error ? <p className="compose-error" role="alert">{t(error)}</p> : null}</div></div></form></>;
  return <>{awareness}<ChatLayout scrollButton={null} ref={thread} className="session-chat" density="balanced" composer={composer}>
    <div ref={threadContent} className="session-chat-content">{conversation.agent_slug === "agent-designer" && messages.length === 0 ? <div className="designer-welcome"><span><ProductGlyph kind="designer" size={22} /></span><h2><T>{"先聊聊，你想创建怎样的智能体？"}</T></h2><p><T>{"我是智能体设计师。告诉我它要帮谁做什么，平时会收到哪些材料，以及你希望它如何交付结果。我会先了解需求，再和你一起确定配置。"}</T></p></div> : null}<ConversationTimeline
      isStreaming={runActive} messages={messages} events={events} awaitingFirstOutput={awaitingFirstOutput}
      onReuse={sending ? undefined : restoreText}
    /><RunInteractions questionTargetId={`question-dock-${conversation.id}`} key={events.findLast(event => event.type === "EXECUTION_MODE_CHANGED")?.id || 0} conversationId={conversation.id} storageKey={storageKey} active={runActive} runId={runId} revision={events.findLast(event => (event.type.startsWith("INTERACTION_") || event.type === "EXECUTION_MODE_CHANGED" || event.type === "RUN_INPUT_ACCEPTED"))?.id || 0} /></div>
  </ChatLayout></>;
}

// The Computer can stay running long after a task finishes. Only animate transient states.
const computerStatus: Record<ComputerState["status"] | "loading", { label: string; mark: ReactNode }> = {
  loading: { label: "正在连接…", mark: <ActivityMark size={16} /> },
  not_created: { label: "未创建", mark: <Clock size={16} /> },
  creating: { label: "创建中", mark: <ActivityMark size={16} /> },
  running: { label: "运行中", mark: <Activity size={16} /> },
  suspended: { label: "已暂停", mark: <Pause size={16} /> },
  stopped: { label: "已停止", mark: <Square size={16} /> },
  unhealthy: { label: "异常", mark: <AlertTriangle size={16} /> },
  missing: { label: "待恢复", mark: <Wrench size={16} /> },
  error: { label: "连接异常", mark: <CircleX size={16} /> },
};

function OpenWorkspaceButton() {
  const t = useT();
  const { panelOpen, setPanelOpen, setExpanded, setPanelTab, activeWorkspaceTab } = useFileWorkspace();
  const label = panelOpen ? t("关闭工作区面板") : t("打开工作区面板");
  return <ActionButton
    type="button" variant="ghost" isIconOnly icon={panelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
    className="workspace-panel-button" label={label} tooltip={label}
    aria-expanded={panelOpen} aria-controls="conversation-workspace-panel"
    onClick={() => {
      setExpanded(false);
      if (!panelOpen && !activeWorkspaceTab) setPanelTab("files");
      setPanelOpen(!panelOpen);
    }}
  />;
}

function OpenAgentButton() {
  const t = useT();
  const { setPanelTab, setPanelOpen } = useFileWorkspace();
  return <ActionButton label={t("智能体")} variant="ghost" icon={<ProductGlyph kind="agent" size={16} />} type="button" className="open-agent-button" onClick={() => { setPanelTab("agent"); setPanelOpen(true); }} />;
}

function ComputerPanel({ settingsOpen, conversationId, createdAgentId, agentRevision, skillRevision, width, maxWidth, resizing, onResizeStart, onWidthChange }: { settingsOpen: boolean; conversationId: string; createdAgentId?: string; agentRevision: number; skillRevision: number; width: number; maxWidth: number; resizing: boolean; onResizeStart: (clientX: number, pointerId: number) => void; onWidthChange: (width: number) => void }) {
  const t = useT();

  const { workspaceTabs, activeWorkspaceTab, setPanelTab: setTab, freshTerminalIds, expanded, setExpanded, panelOpen, setPanelOpen } = useFileWorkspace();
  const native = useSyncExternalStore(subscribeNativeShell, nativeShellSnapshot, nativeShellServerSnapshot);
  const availableTabs = workspaceTabs.filter(tab => (!native || (tab.kind !== "terminal" && tab.kind !== "skills")) && (tab.kind !== "agent" || createdAgentId));
  const activeTab = availableTabs.find(tab => tab.id === activeWorkspaceTab) ?? availableTabs[0];
  const previousAgentId = useRef(createdAgentId);
  useEffect(() => {
    if (createdAgentId === previousAgentId.current) return;
    previousAgentId.current = createdAgentId;
    if (new URLSearchParams(window.location.search).has("preview")) return;
    if (createdAgentId && !native) { setTab("agent"); setPanelOpen(true); }
  }, [createdAgentId, native, setTab, setPanelOpen]);
  const { dialog, overlay } = useWorkspaceDialog(panelOpen || expanded, expanded, settingsOpen);
  const [state, setState] = useState<Pick<ComputerState, "status" | "provider" | "last_error"> | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => api<ComputerState>(`/api/v1/conversations/${conversationId}/computer`)
      .then(value => { if (active) setState(value ?? { status: "error" }); })
      .catch(() => { if (active) setState(previous => ({ ...previous, status: "error" })); });
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [conversationId]);
  const status = !state ? "loading" : Object.hasOwn(computerStatus, state.status) ? state.status : "error";
  const { label, mark } = computerStatus[status];
  const providerLabel = state?.provider === "acs" ? "Alibaba Cloud ACS" : state?.provider === "docker" ? "Docker" : "Computer";
  return <dialog id="conversation-workspace-panel" ref={dialog} role={overlay ? "dialog" : "complementary"} aria-modal={overlay && panelOpen ? true : undefined} aria-label={t("工作区功能")} onCancel={event => { if (event.target !== event.currentTarget) return; event.preventDefault(); setExpanded(false); setPanelOpen(false); }} className={`computer-panel ${expanded ? "preview-expanded" : ""} ${panelOpen ? "files-open" : ""}`}><ContentButton type="button" className={`panel-resizer ${resizing ? "active" : ""}`} onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      onResizeStart(event.clientX, event.pointerId);
    }} onDoubleClick={() => onWidthChange(defaultPanelWidth)} onKeyDown={event => {
      const widths: Record<string, number> = { ArrowLeft: width + 24, ArrowRight: width - 24, Home: minPanelWidth, End: maxWidth };
      if (Object.hasOwn(widths, event.key)) { event.preventDefault(); onWidthChange(widths[event.key]); }
    }} role="separator" aria-label={t("调整 Computer 面板宽度")} aria-orientation="vertical" aria-valuemin={minPanelWidth} aria-valuemax={Math.round(maxWidth)} aria-valuenow={Math.round(width)} title={t("拖动调整面板宽度")}><GripVertical /></ContentButton><header className="computer-panel-header">
      <WorkspaceTabBar native={native} createdAgentId={createdAgentId} />
      <span className="sandbox-state" role="img" data-status={status} aria-label={t("工作区{0}", [t(label)])}
        title={t("{0} · 用户级工作区 · {1}{2}", [providerLabel, t(label), state?.last_error ? `：${state.last_error}` : ""])}>
        {mark}
      </span>
      <ContentButton type="button" className="workspace-expand-button" onClick={() => setExpanded(!expanded)} aria-label={expanded ? t("还原布局") : t("专注预览")} title={expanded ? t("还原布局") : t("专注预览")}>{expanded ? <Minimize2 /> : <Maximize2 />}</ContentButton>
      <ContentButton type="button" className="close-files-panel" onClick={() => { setExpanded(false); setPanelOpen(false); }} aria-label={overlay ? t("返回对话") : t("关闭工作区面板")}>{overlay ? <ArrowLeft /> : <X />}<span><T>{"返回对话"}</T></span></ContentButton>
    </header>
    {!activeTab ? <div className="workspace-tabs-empty"><PanelRight size={26} /><strong>{t("尚未打开标签")}</strong>{!native ? <p>{t("打开文件、预览成果或启动终端。")}</p> : null}<ActionButton label={t("添加标签")} variant="ghost" icon={<Plus size={16} />} type="button" onClick={() => { const trigger = document.getElementById("workspace-tab-add"); trigger?.focus({ preventScroll: true }); trigger?.click(); }} /></div> : null}
    {availableTabs.map(tab => <WorkspaceTabContent key={tab.id} tab={tab} active={tab.id === activeTab?.id} conversationId={conversationId} createdAgentId={createdAgentId} agentRevision={agentRevision} skillRevision={skillRevision} autoConnect={freshTerminalIds.includes(tab.id)} />)}
  </dialog>;
}

function WorkspaceTabContent({ tab, active, conversationId, createdAgentId, agentRevision, skillRevision, autoConnect }: { tab: WorkspaceTab; active: boolean; conversationId: string; createdAgentId?: string; agentRevision: number; skillRevision: number; autoConnect: boolean }) {
  const [opened, setOpened] = useState(active);
  // Mount each surface only on first selection. Hiding it keeps local editor,
  // iframe and Shell state; closing its tab is what releases those resources.
  if (active && !opened) setOpened(true);
  return <section id={workspacePaneId(tab.id)} role="tabpanel" aria-labelledby={workspaceTabId(tab.id)} className="workspace-tab-content" hidden={!active}>
    {opened || active ? tab.kind === "file" ? <FileExplorer conversationId={conversationId} filePath={tab.path} active={active} /> : tab.kind === "files" ? <FileExplorer conversationId={conversationId} view="browser" active={active} /> : tab.kind === "terminal" ? <ComputerTerminal conversationId={conversationId} autoConnect={autoConnect} /> : tab.kind === "skills" ? <ConversationSkills conversationId={conversationId} revision={skillRevision} /> : createdAgentId ? <AgentConfiguration agentId={createdAgentId} revision={agentRevision} /> : null : null}
  </section>;

}

function ConversationSkills({ conversationId, revision }: { conversationId: string; revision: number }) {
  const t = useT();

  const [catalog, setCatalog] = useState<Skill[] | null>(null);
  const [installed, setInstalled] = useState<Skill[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const refresh = async () => {
    const [catalogResult, installedResult] = await Promise.all([
      api<{ skills: Skill[] }>("/api/v1/skills"),
      api<{ skills: Skill[] }>(`/api/v1/conversations/${conversationId}/skills`),
    ]);
    setCatalog(catalogResult.skills);
    setInstalled(installedResult.skills);
  };
  useEffect(() => { let active = true; Promise.all([api<{ skills: Skill[] }>("/api/v1/skills"), api<{ skills: Skill[] }>(`/api/v1/conversations/${conversationId}/skills`)]).then(([catalogResult, installedResult]) => { if (active) { setCatalog(catalogResult.skills); setInstalled(installedResult.skills); } }).catch((reason: Error) => { if (active) setError(reason.message); }); return () => { active = false; }; }, [conversationId, revision]);
  const installedSlugs = new Set(installed.map((skill) => skill.slug));
  async function toggle(skill: Skill) {
    setBusy(skill.slug); setError("");
    try {
      if (installedSlugs.has(skill.slug)) await api(`/api/v1/conversations/${conversationId}/skills/${skill.slug}`, { method: "DELETE" });
      else await api(`/api/v1/conversations/${conversationId}/skills/${skill.slug}/install`, { method: "POST" });
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "操作失败"); }
    finally { setBusy(""); }
  }
  return <div className="conversation-skills"><div className="skills-intro"><strong><T>{"会话级 Skills"}</T></strong><span><T>{"安装到 .agent/skills"}</T></span></div>{error ? <p className="skills-error">{t(error)}</p> : null}{catalog === null && !error && <LoadingStatus label={t("正在加载 Skill")} />}{catalog?.map((skill) => { const active = installedSlugs.has(skill.slug); return <article className="conversation-skill" key={skill.id}><span className="skill-mini-icon skill-catalog-mark" aria-hidden="true"><SkillGlyph slug={skill.slug} size={27} />{active ? <span className="skill-installed-badge"><Check size={9} /></span> : null}</span><div><strong>{skill.name}</strong><p>{skill.description}</p><small>v{skill.version}</small></div><ActionButton isLoading={busy === skill.slug} loadingLabel={t("处理中")} label={active ? t("卸载") : t("安装")} variant="ghost" className={active ? "installed" : ""} isDisabled={Boolean(busy)} onClick={() => toggle(skill)} /></article>; })}</div>;
}
