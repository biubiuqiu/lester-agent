import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { icon } from './icon.jsx';
import { fileKind } from '../../frontend/src/lib/file-kind';
import { ActivityMark } from '../../frontend/src/components/activity-mark';
import { CircleCheck, CircleX, AlertTriangle } from '../../frontend/src/components/action-icons';
import { DesktopTheme } from './theme.jsx';
import { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';

const roots = new Map();
function render(id, content) {
  const node = document.getElementById(id);
  if (!roots.has(id)) roots.set(id, createRoot(node));
  flushSync(() => roots.get(id).render(<DesktopTheme t={key => key}>{content}</DesktopTheme>));
}

// The terminal and isolated preview own their native DOM nodes.
export function clearWorkspacePanel() {
  const root = roots.get('workspace-body');
  if (root) { root.unmount(); roots.delete('workspace-body'); }
}
const image = (name, size) => <img src={'assets/' + name + '.svg'} alt="" width={size} height={size} />;

export function renderNotice(message, error, close, t) {
  render('global-notice', message && <Banner status={error ? 'error' : 'warning'}
    role={error ? 'alert' : 'status'} title={message}
    endContent={<Button size="sm" variant="ghost" isIconOnly label={t('close')} icon={icon('close')} onClick={close} />} />);
}
export function renderSettingsError(message) {
  render('settings-error', message && <Banner title={message} status="error" role="alert" />);
}
export function renderReceipt(pending, check, busy, t) {
  render('receipt', pending && <Banner title={t('unknownSend')} status="warning" role="status"
    endContent={<Button variant="ghost" label={t('checkReceipt')} isDisabled={busy} disabled={busy} onClick={check} />} />);
}
function Approval({ permission, respond, t }) {
  const waiting = useRef(false);
  const [busy, setBusy] = useState(false);
  async function decide(decision) {
    if (waiting.current) return;
    waiting.current = true;
    setBusy(true);
    try { await respond(permission, decision); }
    finally { waiting.current = false; setBusy(false); }
  }
  return <Card variant="transparent" padding={0}>
    <strong>{t('needsApproval')}</strong><div>{permission.tool}</div>
    <Collapsible trigger={t('arguments')} defaultIsOpen={false}>
      <CodeBlock code={JSON.stringify(permission.arguments ?? {}, null, 2)} language="json" size="sm" width="100%" maxHeight={180} />
    </Collapsible>
    <div className="form-actions">{['deny', 'allow'].map(decision =>
      <Button key={decision} variant={decision === 'allow' ? 'primary' : 'ghost'} label={t(decision)}
        isDisabled={busy} disabled={busy} onClick={() => decide(decision)} />)}</div>
  </Card>;
}
export function renderApprovalPanel(permission, respond, t) {
  render('approval', permission && <Approval key={permission.id} permission={permission} respond={respond} t={t} />);
}
export function renderModels(models, edit, remove, t) {
  render('model-list', models.map(model => <div className="model-item" key={model.id}>
    {image('model', 25)}<div className="row-text">{model.name}<span>{model.provider} · {model.model_id}{model.share_with_cloud && ' · ' + t('cloudBadge')}</span></div>
    <Button variant="ghost" label={t('edit')} onClick={() => edit(model)} />
    <Button variant="ghost" label={t('delete')} onClick={() => remove(model)} />
  </div>));
}
export function renderFilesPanel({ title, parent, files, choose, more, truncated, file, preview, toggle, t }) {
  render('workspace-body', <>
    <div className="file-toolbar"><strong>{title}</strong>{parent && <Button label={t('parentFolder')} variant="ghost" onClick={parent} />}</div>
    <div className="file-list">{files.map(entry => {
      const kind = entry.is_dir ? 'folder' : fileKind(entry.name);
      return <Button key={entry.path} className="file-row" label={entry.name} title={entry.path} icon={image(kind, 19)} variant="ghost" onClick={() => choose(entry)} />;
    })}
      {!files.length && <div className="pane-empty">{t('emptyFiles')}</div>}
      {truncated && <p className="field-hint">{t('partialFiles')}</p>}
      {more && <Button label={t('showMore')} variant="ghost" onClick={more} />}
    </div>
    {file ? preview ? <>
      <div className="file-toolbar content-toolbar"><strong>{file.path}</strong><Button label={t('source')} variant="ghost" onClick={toggle} /></div>
      <Preview key={file.path} file={file} title={t('preview') + ': ' + file.path} />
    </> : <CodeBlock key={file.path} className="source-view" title={file.path} code={file.content}
      language={/\.([^.\/]+)$/.exec(file.path)?.[1].toLowerCase()} hasLanguageLabel={false}
      endContent={/\.html?$/i.test(file.path) ? <Button label={t('preview')} variant="ghost" size="sm" onClick={toggle} /> : undefined}
      size="sm" width="100%" container="section" hasLineNumbers /> : <div className="pane-empty">{t('chooseFile')}</div>}
  </>);
}
function Preview({ file, title }) {
  // File bytes only enter the sandbox through the existing local preview bridge.
  const nonce = useMemo(() => crypto.randomUUID(), [file]);
  const delivered = useRef(null);
  return <iframe className="preview-frame" title={title} referrerPolicy="no-referrer" src={'preview.html#' + nonce}
    onLoad={event => {
      if (delivered.current === nonce) return;
      delivered.current = nonce;
      event.currentTarget.contentWindow.postMessage({ type: 'lester-preview', nonce, content: file.content, title }, '*');
    }} />;
}
export function renderTerminalPrompt(open, t) {
  render('workspace-body', <div className="pane-empty"><p>{t('terminalHint')}</p><Button label={t('openTerminal')} onClick={open} /></div>);
}

export function renderDeviceStatus(status, t) {
  const ready = status === 'ready', starting = status === 'starting';
  document.getElementById('device-status').dataset.status = status;
  render('device-status', <>
    <span aria-hidden="true" className="runner-mark">
      {ready ? <CircleCheck size={15} /> : starting ? <ActivityMark size={15} /> : <CircleX size={15} />}
    </span>
    <span className="runner-label">{t(ready ? 'ready' : starting ? 'starting' : 'runnerError')}</span>
  </>);
}

function TaskMark({ status, offline, label, id }) {
  return <span id={id} role="img" title={label} aria-label={label} className={'task-mark ' + status} data-offline={offline || undefined}>
    {status === 'running' ? <ActivityMark size={15} /> : status === 'failed' ? <CircleX size={15} /> : <AlertTriangle size={15} />}
  </span>;
}

export function renderDirectory({ directory, expanded, more, source, projectId, conversationId, onToggle, newTask, showMore, open, targetLabel, date, t }) {
  function row(item, nested) {
    const selected = item.id === conversationId && source === item._source;
    const hasState = ['running', 'failed', 'interrupted'].includes(item.status);
    const hasMeta = !nested || item.online === false;
    const stateId = 'task-state-' + item._source + '-' + item.id;
    const metaId = 'task-meta-' + item._source + '-' + item.id;
    const title = item.title || t('newTask');
    const stateLabel = hasState && (item.online === false ? t('lastState') + ' ' + t(item.status) : t(item.status));
    return <Button key={item._source + ':' + item.id} variant="ghost" className={'conversation-row' + (selected ? ' selected' : '')}
      label={title} data-sidebar-key={'task:' + item._source + ':' + item.id} aria-current={selected ? 'page' : 'false'} aria-describedby={[hasState && stateId, hasMeta && metaId].filter(Boolean).join(' ') || undefined}
      title={title + '\n' + (item.project_name || '') + ' · ' + targetLabel(item) + (item.online === false ? ' · ' + t('offline') + ' · ' + t('lastState') + ' ' + date(item.updated_at) : '')}
      onClick={() => open(item)}>
        {hasState ? <TaskMark id={stateId} status={item.status} offline={item.online === false} label={stateLabel} /> : icon('chat')}
        <span className="row-text"><span className="row-title">{title}</span>
          {hasMeta && <span className="row-meta" id={metaId}>
            {!nested && <><span className="project-name">{item.project_name || t('project')}</span><span className="badge">{targetLabel(item)}</span></>}
            {item.online === false && <span title={t('lastState') + ' ' + date(item.last_seen_at || item.updated_at)}>{t('offline')}</span>}
          </span>}
        </span>
    </Button>;
  }
  render('project-list', <>
    {directory.groups.map(({ key, project, conversations, total }, index) => {
      const selected = source === project._source && projectId === project.id;
      const isOpen = directory.searching || (expanded.get(key) ?? (selected || index === 0));
      const visible = directory.searching || more.has(key) ? conversations : conversations.slice(0, 5);
      const current = source === project._source && conversations.find(item => item.id === conversationId);
      const rows = current && !visible.includes(current) ? [...visible, current] : visible;
      return <div key={key} className="project-group" data-project-key={key}>
        <Collapsible
          className={project._source === 'local' ? 'local-project-group' : undefined}
          chevronPosition="start"
          isOpen={isOpen}
          onOpenChange={open => { if (!directory.searching) onToggle(key, open); }}
          trigger={<span className="project-summary" data-sidebar-key={key} title={project.path || project.name}>
            {image('project', 21)}
            <span className="row-text row-title">{project.name}</span>
            {project._source === 'cloud' && <span className="badge">{t('cloudBadge')}</span>}
            {total > 0 && <span className="group-count">{total}</span>}
          </span>}
        >
          {rows.length > 0 && <div className="project-conversations">{rows.map(item => row(item, true))}
            {rows.length < conversations.length && <Button className="show-more" variant="ghost" label={t('showMore')} onClick={() => showMore(key)} />}</div>}
        </Collapsible>
        {project._source === 'local' && <Button className="icon-button project-add" variant="ghost" size="sm" isIconOnly icon={icon('plus')}
          label={t('newTask') + ' · ' + project.name} data-sidebar-key={'new:' + key} onClick={() => newTask(project)} />}
      </div>;
    })}
    {!directory.groups.length && !directory.ungrouped.length && <p className="empty-list">{t(directory.searching ? 'noMatches' : 'noProjects')}</p>}
  </>);
  render('conversation-list', directory.ungrouped.map(item => row(item, false)));
}
