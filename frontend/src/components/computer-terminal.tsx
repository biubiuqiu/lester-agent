"use client";
import { ActivityMark } from "@/components/activity-mark";
import { ContentButton } from "@/components/action-button";
import { useT } from "@/components/i18n";
import { ProductGlyph } from "./product-glyph";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eraser, Keyboard } from "@/components/action-icons";
import type { Terminal as XTerm } from "@xterm/xterm";
import { API } from "@/lib/api";
import { ensureSession, redirectToLogin, SessionExpired } from "@/lib/auth-client";

type Connection = "connecting" | "connected" | "disconnected" | "error";
const shortcutGuide = "Tab 补全 · ↑↓ 历史 · Ctrl+C 中断（选中内容时复制）· Ctrl+R 搜索历史 · Ctrl+L 清屏 · Shift+Esc 离开终端焦点";
const labels: Record<Connection, string> = { connecting: "连接中…", connected: "已连接", disconnected: "已断开", error: "连接失败" };
const keys = [{ label: "Tab", title: "Tab 补全", data: "\t" }, { label: "↑", title: "上一条历史命令", data: "\x1b[A" }, { label: "↓", title: "下一条历史命令", data: "\x1b[B" }, { label: "Esc", title: "发送 Escape", data: "\x1b" }, { label: "Ctrl+C", title: "中断当前命令", data: "\x03" }, { label: "Ctrl+D", title: "发送 EOF / 退出 Shell", data: "\x04" }];

export function ComputerTerminal({ conversationId, autoConnect = true }: { conversationId: string; autoConnect?: boolean }) {
  const t = useT();

  const [connection, setConnection] = useState<Connection>(autoConnect ? "connecting" : "disconnected");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(false);
  const [attempt, setAttempt] = useState(autoConnect ? 0 : -1);
  const helpId = useId();
  const mount = useRef<HTMLDivElement>(null);
  const terminal = useRef<XTerm | null>(null);
  const help = useRef<HTMLButtonElement>(null);

  const terminalCopy = useEffectEvent((source: string) => t(source));

  async function copySelection(instance = terminal.current) {
    const text = instance?.getSelection();
    if (!text) return;
    try { await navigator.clipboard.writeText(text); setNotice("已复制选中内容"); }
    catch { setNotice("复制失败，请使用浏览器的复制菜单。"); }
  }

  useEffect(() => {
    if (attempt < 0) return;
    let active = true;
    let socket: WebSocket | undefined;
    let instance: XTerm | undefined;
    let resize: ResizeObserver | undefined;
    let resizeFrame = 0;
    let timeout = 0;
    const disposables: { dispose: () => void }[] = [];
    const originalFocus = document.activeElement;
    const cleanup = () => {
      clearTimeout(timeout); cancelAnimationFrame(resizeFrame); resize?.disconnect();
      disposables.splice(0).forEach(item => item.dispose()); socket?.close(); instance?.dispose();
      if (terminal.current === instance) terminal.current = null;
      instance = undefined;
    };
    void (async () => {
      const [{ Terminal }, { FitAddon }] = await Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit"), ensureSession(true)]);
      if (!active || !mount.current) return;
      instance = new Terminal({ cursorBlink: true, fontSize: 13, lineHeight: 1.35, scrollback: 5000, macOptionIsMeta: true, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace', theme: { background: "#151a16", foreground: "#dce6dd", cursor: "#dce6dd", selectionBackground: "#526e58" } });
      const current = instance;
      terminal.current = current;
      const fit = new FitAddon();
      current.loadAddon(fit); current.open(mount.current);
      current.textarea?.setAttribute("aria-label", terminalCopy("交互式终端输入"));
      current.textarea?.setAttribute("aria-describedby", helpId);
      current.attachCustomKeyEventHandler(event => {
        if (event.type !== "keydown") return true;
        if (event.key === "Escape" && event.shiftKey) {
          event.preventDefault(); current.blur(); help.current?.focus(); return false;
        }
        if (event.key.toLowerCase() === "c" && ((event.ctrlKey && (event.shiftKey || current.hasSelection())) || event.metaKey)) {
          event.preventDefault(); void copySelection(current); return false;
        }
        // Let the native paste event reach xterm's bracketed-paste handling.
        if (event.key.toLowerCase() === "v" && (event.ctrlKey || event.metaKey)) return false;
        return true;
      });
      disposables.push(current.onSelectionChange(() => { if (active) setSelected(current.hasSelection()); }));
      const endpoint = new URL(`${API}/api/v1/conversations/${conversationId}/terminal`, window.location.origin);
      endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
      socket = new WebSocket(endpoint);
      const fitTerminal = () => {
        if (!active || !mount.current || mount.current.clientWidth === 0 || mount.current.clientHeight === 0) return;
        fit.fit();
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ Type: "resize", Cols: current.cols, Rows: current.rows }));
      };
      resize = new ResizeObserver(() => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(fitTerminal); });
      resize.observe(mount.current); fitTerminal();
      timeout = window.setTimeout(() => {
        if (active && socket?.readyState === WebSocket.CONNECTING) { setNotice("终端连接超时，请检查网络后重新连接。"); socket.close(); }
      }, 15000);
      socket.onmessage = event => {
        if (!active) return;
        try {
          const message = JSON.parse(event.data);
          const type = message.Type ?? message.type, data = message.Data ?? message.data;
          if (type === "output" && typeof data === "string") current.write(data);
          else if (type === "error") { setConnection("error"); setNotice("终端启动或操作失败，请检查 Computer 状态后重新连接。"); }
        } catch { setNotice("收到无法解析的终端消息，请重新连接。"); }
      };
      socket.onopen = () => {
        if (!active) return;
        clearTimeout(timeout); setConnection("connected"); setNotice(""); fitTerminal();
        if (document.activeElement === originalFocus && mount.current?.getClientRects().length && document.hasFocus()) current.focus();
        disposables.push(current.onData(data => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ Type: "input", Data: data })); }));
      };
      socket.onerror = () => { if (active) { setConnection("error"); setNotice("终端连接失败，请检查 Computer 状态或网络。"); } };
      socket.onclose = () => {
        if (!active) return;
        clearTimeout(timeout);
        setConnection(previous => previous === "error" ? previous : "disconnected");
        current.writeln(terminalCopy("\r\n终端连接已结束。重新连接会启动新的 Shell。"));
      };
    })().catch(error => {
      if (!active) return;
      cleanup(); setConnection("error");
      if (error instanceof SessionExpired) redirectToLogin();
      else setNotice("终端暂时无法连接，请检查网络或 Computer 状态后重试。");
    });
    return () => { active = false; cleanup(); };
  }, [conversationId, attempt, helpId]);

  useEffect(() => { terminal.current?.textarea?.setAttribute("aria-label", t("交互式终端输入")); }, [t, connection]);
  return <section className="terminal-shell" aria-label={t("会话终端")} onKeyDown={event => event.stopPropagation()}>
    <div className="terminal-toolbar">
      <span className={`terminal-connection ${connection}`} role="status">{connection === "connecting" ? <ActivityMark size={14} /> : null}{t(labels[connection])}</span>
      <ContentButton type="button" aria-label={t("复制")} disabled={!selected} onClick={() => void copySelection()} title={t("复制选中内容（Ctrl+Shift+C / ⌘C）")}>
        <Copy aria-hidden="true" size={15} /><span className="terminal-action-name">{t("复制")}</span>
      </ContentButton>
      <ContentButton type="button" aria-label={t("清屏")} disabled={connection !== "connected"} onClick={() => { terminal.current?.clear(); terminal.current?.focus(); }} title={t("清除终端显示，保留 Shell 与命令历史")}>
        <Eraser aria-hidden="true" size={15} /><span className="terminal-action-name">{t("清屏")}</span>
      </ContentButton>
      {connection === "error" || connection === "disconnected" ? <ContentButton type="button" className="terminal-reconnect" onClick={() => { setConnection("connecting"); setNotice(""); setSelected(false); setAttempt(value => value + 1); }}>{t(attempt < 0 ? "连接终端" : "重新连接")}</ContentButton> : null}
      <ContentButton ref={help} type="button" aria-label={t("查看终端快捷键")} title={t("查看终端快捷键")}
        aria-expanded={notice === shortcutGuide} aria-controls={helpId} onClick={() => setNotice(value => value === shortcutGuide ? "" : shortcutGuide)}>
        <Keyboard aria-hidden="true" size={16} /><span className="terminal-action-name">{t("快捷键")}</span>
      </ContentButton>
    </div>
    <div className="terminal" ref={mount}>{attempt < 0 ? <p className="terminal-restore-note"><ProductGlyph kind="terminal" size={40} />{t("此终端尚未连接。重新连接会启动新的 Shell。")}</p> : null}</div>
    <div className="terminal-keybar" aria-label={t("终端辅助按键")}>{keys.map(key => <ContentButton key={key.label} type="button" title={t(key.title)} aria-label={t(key.title)} disabled={connection !== "connected"} onPointerDown={event => event.preventDefault()} onClick={() => { terminal.current?.input(key.data, true); terminal.current?.focus(); }}>{key.label === "↑" ? <ArrowUp size={14} aria-hidden="true" /> : key.label === "↓" ? <ArrowDown size={14} aria-hidden="true" /> : key.label}</ContentButton>)}</div>
    <p id={helpId} className={notice ? "terminal-notice" : "sr-only"} role="status">{notice ? t(notice) : t("Tab 补全，方向键查看历史，Ctrl+C 中断。Shift+Esc 将焦点移至终端工具栏。")}</p>
  </section>;
}
