import { memo } from 'react';
import { setTranscript } from './chat-shell.jsx';
import { Markdown } from '@astryxdesign/core/Markdown';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { ChatMessage, ChatMessageBubble, ChatMessageList, ChatSystemMessage, ChatToolCalls } from '@astryxdesign/core/Chat';

export function showTranscriptNotice(text, className, retry) {
  setTranscript(text ? <>
    <p className={className}>{text}</p>
    {retry && <Button label={retry.label} onClick={retry.action} />}
  </> : null);
}

const Message = memo(function Message({ role, content, partialLabel, streaming, author }) {
  const user = role === 'user';
  return <ChatMessage sender={role} className={`message ${role}${streaming ? ' stream' : ''}`}
    avatar={user ? undefined : <Avatar name={author} size="md" />}>
    <ChatMessageBubble variant={user ? 'filled' : 'ghost'}><Markdown density="compact" isStreaming={streaming}>{content}</Markdown></ChatMessageBubble>
    {partialLabel && <span className="muted">{partialLabel}</span>}
  </ChatMessage>;
});

function parseObject(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return null; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function resultKey(message, callId) {
  return JSON.stringify([message.run_id, callId]);
}

function ToolTranscript({ message, results, activeRunId, t }) {
  const supported = [];
  const rows = [];
  const flush = () => {
    const calls = supported.splice(0);
    if (calls.length) rows.push(<ChatToolCalls key={calls[0].key} calls={calls} />);
  };
  for (const call of message.tool_calls) {
    const key = resultKey(message, call.id);
    const receipt = results.get(key);
    const input = parseObject(call.arguments);
    const output = parseObject(receipt?.content);
    const unknown = output?.status === 'unknown' || !receipt && (!activeRunId || message.run_id !== activeRunId);
    const cancelled = output?.status === 'cancelled';
    const error = typeof output?.error === 'string' ? output.error : undefined;
    const hasError = Boolean(error || output?.is_error || (typeof output?.exit_code === 'number' && output.exit_code !== 0));
    const target = [input?.path, input?.file_path, input?.command].find(value => typeof value === 'string')?.split('\n', 1)[0];
    const details = <ToolResult call={call} input={input} receipt={receipt} output={output} t={t} />;
    if (unknown || cancelled) {
      flush();
      const badge = <Badge label={t(unknown ? 'toolUnconfirmed' : 'cancelled')} variant={unknown ? 'warning' : 'neutral'} />;
      rows.push(<Collapsible key={key} defaultIsOpen={false} trigger={<span className="local-tool-label">{call.name} {badge}</span>}>{details}</Collapsible>);
    } else {
      supported.push({
        key, name: call.name, target, errorMessage: error?.slice(0, 240), resultDetail: details,
        status: !receipt ? 'pending' : hasError ? 'error' : 'complete',
      });
    }
  }
  flush();
  return <div className="local-tool-calls">{rows}</div>;
}

function ToolResult({ call, input, receipt, output, t }) {
  const command = call.name === 'bash' && typeof input?.command === 'string' ? input.command : null;
  const source = command ?? (input ? JSON.stringify(input, null, 2) : String(call.arguments ?? ''));
  const result = output ? JSON.stringify(output, null, 2) : receipt?.content;
  return <div className="local-tool-details">
    {source && <CodeBlock code={source} title={t('toolInput')} language={command ? 'bash' : input ? 'json' : 'plaintext'}
      width="100%" size="sm" hasLineNumbers={false} hasLanguageLabel={false} maxHeight={280} />}
    {result && <CodeBlock code={result} title={t('toolOutput')} language={output ? 'json' : 'plaintext'}
      width="100%" size="sm" hasLineNumbers={false} hasLanguageLabel={false} maxHeight={280} />}
  </div>;
}

export function renderTranscript({ conversationId, messages, stream, running, activeRunId, lastRun, t }) {
  if (!conversationId) { showTranscriptNotice(); return; }
  const results = new Map(messages.filter(message => message.role === 'tool' && message.tool_call_id).map(message => [resultKey(message, message.tool_call_id), message]));
  const ended = ['failed', 'cancelled', 'interrupted'].includes(lastRun?.status);
  setTranscript(<ChatMessageList key={conversationId} align="top" isStreaming={Boolean(running || stream)}>
    {messages.flatMap(message => {
      if (message.role !== 'user' && message.role !== 'assistant') return [];
      const nodes = [];
      if (message.role === 'user' || message.content) {
        nodes.push(<Message key={message.id} role={message.role} content={message.content} partialLabel={message.partial ? t('interrupted') : undefined} author={message.role === 'user' ? t('you') : 'Lester'} />);
      }
      if (message.tool_calls?.length) {
        nodes.push(<ToolTranscript key={`tools-${message.id}`} message={message} results={results} activeRunId={running ? activeRunId : undefined} t={t} />);
      }
      return nodes;
    })}
    {stream && <Message role="assistant" content={stream} streaming author="Lester" />}
    {running && <ChatSystemMessage className="activity">{t('running')}</ChatSystemMessage>}
    {ended && <ChatSystemMessage className={lastRun.status === 'failed' ? 'error' : 'activity'}>{t(lastRun.status)}{lastRun.error_code && ' · ' + lastRun.error_code}</ChatSystemMessage>}
  </ChatMessageList>);
}
