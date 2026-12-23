export { initializeSettings, showSettings } from './settings.jsx';
export { renderTranscript, showTranscriptNotice } from './transcript.jsx';
import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
export { initializeChat } from './chat-shell.jsx';
import { setComposer } from './chat-shell.jsx';
import { Selector } from '@astryxdesign/core/Selector';
import { ChatComposer, ChatComposerInput, ChatSendButton } from '@astryxdesign/core/Chat';
import { createRef, useImperativeHandle, useState } from 'react';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { PlusIcon, GearSixIcon, MonitorIcon, CloudIcon, MagnifyingGlassIcon, XIcon, ArrowClockwiseIcon, CpuIcon } from '@phosphor-icons/react';
import { Button } from '@astryxdesign/core/Button';
import { DesktopTheme } from './theme.jsx';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';

const host = id => document.getElementById(id);
const root = createRoot(host('desktop-actions'));
const workspaceTabsRoot = createRoot(host('workspace-tabs'));
const icons = { plus: PlusIcon, settings: GearSixIcon, computer: MonitorIcon, model: CpuIcon, cloud: CloudIcon, close: XIcon, refresh: ArrowClockwiseIcon };
const icon = name => {
  const Glyph = icons[name];
  return <Glyph size={16} aria-hidden="true" />;
};

export function renderWorkspaceTabs(value, onChange, t) {
  flushSync(() => workspaceTabsRoot.render(<DesktopTheme t={t}>
    <TabList role="tablist" aria-label={t('workspace')} size="sm" value={value} onChange={onChange}>
      {['files', 'diff', 'terminal'].map(pane =>
        <Tab key={pane} id={'pane-' + pane} data-pane={pane} value={pane} panelId="workspace-body"
          label={t(pane === 'diff' ? 'changes' : pane)} onFocus={() => onChange(pane)} />)}
    </TabList>
  </DesktopTheme>));
}

function bindEditor(wrapper) {
  const editor = wrapper?.querySelector('[contenteditable]');
  if (editor) editor.id = 'prompt';
}

export function renderLocalComposer(props, t) {
  const { draft, busy, running, canSend, canStop, onText, onStop, projects, models, project, model, mode, locked, onProject, onModel, onMode } = props;
  setComposer(
    <ChatComposer value={draft} onChange={onText} onSubmit={() => host('composer').requestSubmit()}
      headerActions={<Selector label={t('project')} isLabelHidden size="sm" variant="ghost" value={project || ''} options={projects} isDisabled={locked} onChange={onProject} />}
      input={<ChatComposerInput ref={bindEditor} label={t('prompt')} placeholder={t('prompt')} value={draft} pasteAsToken={false}
        isDisabled={busy} onChange={text => onText(text.slice(0, 65536))} onKeyDown={event => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          event.preventDefault();
          if (!event.repeat && canSend) host('composer').requestSubmit();
        }} />}
      footerActions={<><Selector label={t('permissionMode')} isLabelHidden size="sm" variant="ghost" value={mode} isDisabled={locked} onChange={onMode}
        options={['standard', 'auto', 'full'].map(value => ({ value, label: t(value) }))} />
        <Selector label={t('model')} isLabelHidden size="sm" variant="ghost" value={model} isDisabled={locked} options={models} onChange={onModel} /></>}
      sendButton={<ChatSendButton id={running ? 'stop' : 'send'} type={running ? 'button' : 'submit'} label={t(running ? 'stop' : 'send')}
        isStopShown={running} isDisabled={!canSend} disabled={running ? !canStop : !canSend} onSend={() => {}} onStop={onStop} />} />
  , t);
}

function SettingsInput({ name, label, initial = '', ...props }) {
  const [value, setValue] = useState(initial);
  return <TextInput label={label} htmlName={name} value={value} onChange={setValue} {...props} />;
}

const providerOptions = [
  ['openai_compatible', 'OpenAI compatible'], ['openai', 'OpenAI'], ['anthropic', 'Anthropic'],
  ['anthropic_compatible', 'Anthropic compatible'], ['azure_openai', 'Azure OpenAI'], ['vertex', 'Vertex Anthropic'],
  ['foundry', 'Foundry Anthropic'], ['bedrock', 'Amazon Bedrock'],
].map(([value, label]) => ({ value, label }));
const protocolOptions = [{ value: 'openai', label: 'OpenAI compatible' }, { value: 'anthropic', label: 'Anthropic' }];
const languageOptions = [['zh-CN', '简体中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어'], ['fr', 'Français'], ['es', 'Español']]
  .map(([value, label]) => ({ value, label }));
let activeLocale, changeLocale;
let latestTranslate, modelFields = {}, modelRevision = 0, cloudOrigin = '', cloudRevision = 0;

export function populateModelFields(model) {
  modelFields = model || {};
  modelRevision++;
  renderActions(latestTranslate);
}

export function populateCloudOrigin(origin) {
  cloudOrigin = origin;
  cloudRevision++;
  renderActions(latestTranslate);
}

function ModelFields({ model, t }) {
  const [provider, setProvider] = useState(model.provider || 'openai_compatible');
  const [protocol, setProtocol] = useState(model.protocol || 'openai');
  const [config, setConfig] = useState(JSON.stringify(model.config || {}, null, 2));
  const [shared, setShared] = useState(Boolean(model.share_with_cloud));
  return <>
    <SettingsInput label={t('name')} name="name" initial={model.name} required maxLength={200} />
    <Selector label={t('provider')} htmlName="provider" value={provider} options={providerOptions} onChange={setProvider} />
    <SettingsInput label={t('endpoint')} name="endpoint" initial={model.endpoint} type="url" required placeholder="https://api.openai.com/v1" />
    <SettingsInput label={t('modelId')} name="model_id" initial={model.model_id} required placeholder="gpt-4.1" />
    <SettingsInput label={t('apiKey')} name="api_key" type="password" autoComplete="new-password" />
    <p className="field-hint">{t('keyHint')}</p>
    <Collapsible trigger={t('advanced')} defaultIsOpen={false}>
      <Selector label={t('protocol')} htmlName="protocol" value={protocol} options={protocolOptions} onChange={setProtocol} />
      <TextArea label={t('config')} htmlName="config" rows={3} hasSpellCheck={false} value={config} onChange={setConfig} />
    </Collapsible>
    <CheckboxInput label={t('shareModel')} htmlName="share_with_cloud" value={shared} onChange={setShared} />
    <p className="field-hint">{t('shareHint')}</p>
  </>;
}

const searchControl = createRef();
export function clearSearch() {
  flushSync(() => searchControl.current?.());
}

function DesktopSearch({ t }) {
  const [value, setValue] = useState('');
  useImperativeHandle(searchControl, () => () => setValue(''), []);
  return <TextInput id="search" label={t('search')} isLabelHidden type="search" placeholder={t('search')}
    startIcon={<MagnifyingGlassIcon size={16} aria-hidden="true" />} value={value} onChange={setValue} />;
}

// The renderer owns the native forms, dialogs and runner events. Portals keep
// buttons in their original form and tab order across language changes.
export function renderActions(t, language) {
  latestTranslate = t;
  if (language) {
    activeLocale = language.value;
    changeLocale = language.onChange;
  }
  const at = (id, children) => createPortal(children, host(id), id);
  flushSync(() => root.render(<DesktopTheme t={t}>
    {at('new-task-action', <Button id="new-task" className="new-task" variant="primary" label={t('newTask')} icon={icon('plus')}
      endContent={<span id="new-task-shortcut" className="shortcut" aria-hidden="true" />} />)}
    {at('settings-action', <Button id="settings-button" className="settings-button" variant="ghost" label={t('settings')} icon={icon('settings')}
      endContent={<span id="settings-shortcut" className="shortcut" aria-hidden="true" />} />)}
    {at('choose-project-action', <Button id="choose-project" data-title="openFolder" className="icon-button" variant="ghost" size="sm" isIconOnly label={t('openFolder')} icon={icon('plus')} />)}
    {at('refresh-action', <Button id="refresh" data-title="refresh" className="icon-button" variant="ghost" size="sm" isIconOnly label={t('refresh')} icon={icon('refresh')} />)}
    {at('workspace-action', <Button id="workspace-toggle" className="quiet-button workspace-toggle" variant="ghost" aria-controls="workspace" aria-expanded="false" icon={icon('computer')} label={t('workspace')} />)}
    {['workspace', 'settings'].map(section => at('close-' + section + '-action',
      <Button id={'close-' + section} className="icon-button" variant="ghost" isIconOnly icon={icon('close')} label={t('close')} />))}
    {at('settings-tabs', ['general', 'models', 'cloud'].map((panel, index) =>
      <Button key={panel} id={'settings-tab-' + panel} data-settings-panel={panel} role="tab" aria-controls={'settings-' + panel}
        aria-selected={index === 0} tabIndex={index ? -1 : 0} variant="ghost" icon={icon(['settings', 'model', 'cloud'][index])} label={t(panel)} />))}
    {at('welcome-actions', <>
      <Button id="welcome-project" label={t('openFolder')} />
      <Button id="welcome-model" label={t('configureModel')} />
    </>)}
    {at('task-examples', <>
      <Button label={t('overviewExample')} size="sm" data-example="overviewPrompt" />
      <Button label={t('changesExample')} size="sm" data-example="changesPrompt" />
    </>)}
    {at('add-model-action', <Button id="add-model" label={t('addModel')} icon={icon('plus')} />)}
    {at('search-field-control', <DesktopSearch t={t} />)}
    {at('language-control', <Selector id="language" label={t('language')} value={activeLocale}
      options={languageOptions} onChange={changeLocale} />)}
    {at('model-fields', <ModelFields key={modelRevision} model={modelFields} t={t} />)}
    {at('cloud-origin-field', <SettingsInput key={cloudRevision} label={t('cloudOrigin')} name="origin" initial={cloudOrigin} type="url" required placeholder="https://lester.example.com" />)}
    {at('model-actions', <>
      <Button id="cancel-model" variant="ghost" label={t('cancel')} />
      <Button type="submit" variant="primary" label={t('save')} />
    </>)}
    {at('save-server-action', <Button type="submit" label={t('saveServer')} />)}
    {at('cloud-actions', <>
      <Button id="cloud-login" variant="primary" label={t('signIn')} />
      <Button id="cloud-logout" variant="ghost" label={t('signOut')} />
    </>)}
  </DesktopTheme>));
}

export { renderDirectory, clearWorkspacePanel, renderApprovalPanel, renderFilesPanel, renderModels, renderNotice, renderSettingsError, renderReceipt, renderTerminalPrompt } from './panels.jsx';
