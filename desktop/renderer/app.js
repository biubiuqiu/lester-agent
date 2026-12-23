import { initializeSettings, showSettings, initializeChat, renderLocalComposer, renderWorkspaceTabs, renderDirectory, clearSearch, clearWorkspacePanel, renderApprovalPanel, renderFilesPanel, renderModels, renderNotice, renderSettingsError, renderReceipt, renderTerminalPrompt, renderActions, populateModelFields, populateCloudOrigin, renderTranscript, showTranscriptNotice } from './assets/astryx/actions.js';
import { t,locale,setLocale,translate } from './i18n.js';
import { buildSidebar } from './sidebar.js';
import { platformPresentation, shortcutAction } from './platform.js';

initializeSettings(t, closeSettings);
initializeChat(t);
renderActions(t, { value: locale, onChange: changeLanguage });

const $=id=>document.getElementById(id);
const bridge=window.lesterDesktop;
const s={native:null,projects:[],conversations:[],cloudProjects:[],cloudConversations:[],cloudModels:[],project:null,conversation:null,snapshot:null,source:'local',load:0,owner:'',busy:false,pending:null,stream:'',streamRun:'',workspace:false,pane:'files',directory:'.',fileLoad:0,files:[],cursor:'',file:null,preview:false,terminal:null,terminalObject:null,fit:null,terminalProject:null,follow:true,refreshTimer:null};
s.expandedProjects=new Map();s.moreProjects=new Set();s.settingsPanel='general';
s.platform='other';
let profileRevision = 0;
let draftText = '', selectedModel = '', permissionMode = 'standard', modelOptions = [];
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
function applyPlatform(value) {
  const ui = platformPresentation(value);
  s.platform = ui.platform;
  document.documentElement.dataset.platform = ui.platform;
  $('search-shortcut').textContent = ui.platform === 'darwin' ? '⌘K' : 'Ctrl+K';
  $('search').setAttribute('aria-keyshortcuts', ui.platform === 'darwin' ? 'Meta+K' : 'Control+K');
  $('settings-shortcut').textContent = ui.settings;
  $('new-task-shortcut').textContent = ui.newTask;
}
const array=(value,key)=>Array.isArray(value)?value:Array.isArray(value?.[key])?value[key]:Array.isArray(value?.data)?value.data:[];
function signedIn(cloud = s.native?.cloud) {
  if (cloud?.signed_in === false) return false;
  return Boolean(cloud?.signed_in || cloud?.account_id || cloud?.account?.id || cloud?.user?.id || ['connected', 'authenticated', 'ready', 'online'].includes(cloud?.status));
}
const isRunning=()=>s.conversation?.status==='running';
const draftKey=()=>`lester-desktop-draft:${s.owner}:${s.conversation?.id||`new:${s.project?.id||'none'}`}`;
function saveDraft(){if(!s.owner||s.source!=='local')return;try{localStorage.setItem(draftKey(),JSON.stringify({content:draftText,model:selectedModel,mode:permissionMode,updated:Date.now(),pending:s.pending}));const entries=Object.keys(localStorage).filter(key=>key.startsWith(`lester-desktop-draft:${s.owner}:`));if(entries.length>50){entries.sort((a,b)=>(JSON.parse(localStorage.getItem(a)||'{}').updated||0)-(JSON.parse(localStorage.getItem(b)||'{}').updated||0));for(const key of entries.slice(0,entries.length-50))localStorage.removeItem(key);}}catch{}}
function loadDraft(){let draft={};try{draft=JSON.parse(localStorage.getItem(draftKey())||'{}');}catch{}draftText=draft.content||'';s.pending=draft.pending||null;if(!s.conversation&&draft.model&&modelOptions.some(option => option.value === draft.model))selectedModel=draft.model;permissionMode=s.conversation?.permission_mode||draft.mode||'standard';renderComposer();}
function notice(message,error=false){const node=$('global-notice');node.hidden=!message;renderNotice(message,error,()=>node.hidden=true,t);}

function errorMessage(error,fallback='error'){return `${t(fallback)}${error?.code?` · ${error.code}`:''}`;}
function settingsError(error){$('settings-error').hidden=!error;renderSettingsError(error?errorMessage(error,'saveFailed'):'');}
async function request(method,params={}){if(!bridge)throw Object.assign(new Error(),{code:'BRIDGE_UNAVAILABLE'});return bridge.request(method,params);}
function date(value){if(!value)return '';try{return new Intl.DateTimeFormat(locale,{month:'short',day:'numeric'}).format(new Date(value));}catch{return '';}}
function targetLabel(c){return c.device_name||((c._source==='cloud'&&c.source!=='local'&&c.execution_target!=='local')?t('cloudBadge'):t('local'));}
function showLocal(){s.source='local';$('cloud-content').hidden=true;$('local-content').hidden=false;$('composer-area').hidden=false;$('workspace').hidden=!s.workspace;bridge?.closeCloudConversation().catch(()=>{});$('workspace-toggle').hidden=false;}
function bounds(){const r=$('cloud-content').getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),width:Math.max(1,Math.round(r.width)),height:Math.max(1,Math.round(r.height))};}
function resizeCloud(){if(s.source==='cloud'&&!$('cloud-content').hidden)bridge?.resizeCloudConversation(bounds()).catch(()=>{});}
const observer=new ResizeObserver(()=>{resizeCloud();if(s.terminalObject&&s.pane==='terminal'&&s.workspace){try{s.fit.fit();}catch{}}});observer.observe($('main'));

function renderSidebar(){
 const scroll=$('sidebar-scroll'),position=scroll.scrollTop,focused=document.activeElement;
 const focusKey=focused?.dataset.sidebarKey || (focused?.matches('.astryx-collapsible-trigger') ? focused.querySelector('.project-summary')?.dataset.sidebarKey : undefined);
 const directory=buildSidebar({...s,query:$('search').value}),projectList=$('project-list');
 renderDirectory({directory, expanded: s.expandedProjects, more: s.moreProjects, source: s.source,
   projectId: s.conversation?.project_id || s.project?.id, conversationId: s.conversation?.id,
   onToggle: (key, open) => { s.expandedProjects.set(key, open); renderSidebar(); }, newTask, open: openConversation, targetLabel, date, t,
   showMore: key => { s.moreProjects.add(key); renderSidebar();
     const group = [...projectList.querySelectorAll('.project-group')].find(node => node.dataset.projectKey === key);
     group?.querySelectorAll('.conversation-row')[5]?.focus({preventScroll:true});
   }
 });
 $('recent-section').hidden=!directory.ungrouped.length;
 scroll.scrollTop=position;
 if(focusKey){const replacement=[...scroll.querySelectorAll('[data-sidebar-key]')].find(node=>node.dataset.sidebarKey===focusKey);replacement?.closest('button')?.focus({preventScroll:true});}
 const status=s.native?.runner?.status||'starting',device=$('device-status');device.dataset.status=status;device.replaceChildren(el('span','status-dot'),el('span','',t(status==='ready'?'ready':status==='starting'?'starting':'runnerError')));
}
function renderPickers() {
 const candidates = [...(s.native?.models || []), ...s.cloudModels.filter(item => item.source !== 'local').map(item => ({...item, id: 'cloud:' + item.id.replace(/^cloud:/, '')}))];
 modelOptions = candidates.map(item => ({ value: item.id, label: (item.name || item.model_id) + (['cloud','device'].includes(item.source) ? ' · ' + (item.device_name || t('cloudBadge')) : ''), disabled: item.online === false || item.enabled === false }));
 const previous = modelOptions.find(option => option.value === (s.conversation?.model_id || selectedModel));
 selectedModel = previous && (s.conversation || !previous.disabled) ? previous.value : modelOptions.find(option => !option.disabled)?.value || '';
}
function renderHeader(){const c=s.conversation;$('conversation-title').textContent=c?.title||t('newLocalTask');$('conversation-context').textContent=c?`${c.project_name||s.project?.name||''} · ${targetLabel({...c,_source:s.source})} · ${t(c.status)||c.status}${c.online===false?` · ${t('lastState')} ${date(c.updated_at)}`:''}`:`${s.project?.name?`${s.project.name} · `:''}${t('local')}`;$('conversation-context').title=s.source==='local'?(s.project?.path||''):'';}
function renderComposer() {
 const running=isRunning(), model=selectedModel, project=s.project;
 // The local runner fixes permissions when a conversation is created.
 const mode = s.conversation ? s.conversation.permission_mode || 'standard' : permissionMode;
 const modelUnavailable=Boolean(modelOptions.find(option => option.value === model)?.disabled), unavailable=s.native?.runner?.status!=='ready';
 renderLocalComposer({
   draft: draftText, busy: s.busy, running, canSend: !running && !s.busy && (!s.conversation || Boolean(s.snapshot)) && Boolean(model && project && draftText.trim()) && !unavailable && !modelUnavailable && !s.pending,
   canStop: !s.busy && !unavailable, onStop: stop, locked: Boolean(s.conversation) || s.busy, project: project?.id, model, mode, models: modelOptions,
   projects: s.projects.map(item => ({value: item.id, label: item.name})),
   onText(text) { draftText=text; saveDraft(); renderComposer(); },
   onProject(id) { const next=s.projects.find(item => item.id===id); if(next) newTask(next); },
   onModel(id) { selectedModel=id; saveDraft(); renderComposer(); },
   onMode(mode) { permissionMode=mode; saveDraft(); renderComposer(); },
 }, t);
 $('chat').classList.toggle('is-new',!s.conversation);$('welcome-model').hidden=Boolean(s.conversation)||!project||Boolean(model);
 $('composer-hint').textContent=running?t('pendingHint'):!project?t('projectRequired'):!model?t('modelRequired'):modelUnavailable?t('modelUnavailable'):mode==='full'?t('fullHint'):mode==='auto'?t('autoHint'):t('sendHint');
 $('welcome-hint').hidden=Boolean(project);
 $('welcome-project').hidden=Boolean(project);
 const examples=$('task-examples');
 examples.hidden=Boolean(s.conversation)||!project||!model||unavailable||modelUnavailable;
 examples.toggleAttribute('data-drafting',Boolean(draftText)||s.busy||Boolean(s.pending));
 $('receipt').hidden = !s.pending;
 renderReceipt(s.pending, checkReceipt, s.busy, t);
}
function renderMessages(){
 if(s.source==='remote'){showTranscriptNotice(`${s.conversation?.device_name||t('local')} · ${t('openOnDevice')}`, 'pane-empty');renderHeader();return;}
 $('welcome').hidden=Boolean(s.conversation);
 renderTranscript({ conversationId: s.conversation?.id, messages: s.snapshot?.messages || [], stream: s.stream, running: isRunning(), activeRunId: s.conversation?.active_run_id, lastRun: s.snapshot?.runs?.[0], t });
 renderApproval();renderHeader();renderComposer();
}
function renderApproval() {
 const permission = s.snapshot?.permissions?.find(item => item.status === 'pending');
 $('approval').hidden = !permission;
 const revision = profileRevision;
 renderApprovalPanel(permission, async (item, decision) => {
   try {
     await request('permission.respond', { conversation_id: item.conversation_id, run_id: item.run_id, permission_id: item.id, decision });
     if (revision === profileRevision) await refreshSnapshot();
   } catch (error) { if (revision === profileRevision) notice(errorMessage(error), true); }
 }, t);
}
// Local run events update the local history. Poll cloud conversations separately
// and reconcile the slower-changing project/model directories periodically.
const latestListRead = new Map();
let lastDirectoryRead = -Infinity;

async function refreshLists(scope = 'all') {
  const directory = scope === 'all';
  const cloud = signedIn();
  if (directory) lastDirectoryRead = performance.now();
  const reads = [];
  const ticket = Symbol();
  function read(key, field, response) {
    latestListRead.set(key, ticket);
    reads.push({ key, field, response });
  }
  read('conversations', 'conversations', request('conversation.list'));
  if (directory) read('projects', 'projects', request('project.list'));
  if (cloud && scope !== 'local') read('cloudConversations', 'conversations', bridge.cloudRequest('conversations.list', {}));
  if (cloud && directory) {
    read('cloudProjects', 'projects', bridge.cloudRequest('projects.list', {}));
    read('cloudModels', 'models', bridge.cloudRequest('models.list', {}));
  }

  const results = await Promise.allSettled(reads.map(read => read.response));
  let updated = false, failed = false;
  for (const [index, { key, field }] of reads.entries()) {
    if (latestListRead.get(key) !== ticket) continue;
    const result = results[index];
    if (result.status === 'fulfilled') {
      s[key] = array(result.value, field);
      updated = true;
    } else {
      failed = true;
    }
  }
  if (updated) {
    if (directory) {
      if (!s.project && !s.conversation && s.projects.length) s.project = s.projects[0];
      renderPickers(); renderHeader(); renderComposer();
    }
    renderSidebar();
  }
  if (failed) notice(t('syncFailed'), true);
}
function cloudScope(state) {
  const cloud = state?.cloud;
  return JSON.stringify([cloud?.origin, cloud?.account_id || cloud?.account?.id || cloud?.user?.id, cloud?.workspace_id, signedIn(cloud || {})]);
}
function resetProfile(state) {
  // Invalidate reads and sends before showing the next profile. IDs may repeat
  // if someone signs out and returns before a request finishes.
  profileRevision++;
  clearTimeout(s.refreshTimer);
  pendingSnapshotLoad = null;
  s.load++;
  s.fileLoad++;
  closeTerminal();
  clearWorkspacePanel();
  $('workspace-body').replaceChildren();
  $('workspace-toggle').setAttribute('aria-expanded', 'false');
  clearSearch();
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(`lester-desktop-draft:${s.owner}:`)) localStorage.removeItem(key);
    }
  } catch { /* Storage can be unavailable. Still clear the displayed workspace. */ }
  Object.assign(s, {
    projects: [], conversations: [], project: null, conversation: null, snapshot: null,
    busy: false, pending: null, stream: '', streamRun: '', follow: true,
    workspace: false, pane: 'files', directory: '.', files: [], cursor: '', file: null, preview: false,
  });
  s.expandedProjects.clear();
  s.moreProjects.clear();
  draftText = '';
  selectedModel = '';
  permissionMode = 'standard';
  showLocal();
  $('model-form').elements.id.value = '';
  $('model-form').hidden = true;
  $('model-form').querySelector('[type=submit]').disabled = false;
  populateModelFields(null);
  populateCloudOrigin(state.cloud?.origin || '');
  settingsError(null);
  notice(t('authChanged'));
}

async function applyNative(state) {
  const owner = state.profile_id || '';
  const changed = Boolean(s.owner && owner !== s.owner);
  const entering = changed || s.native?.runner?.status !== 'ready';
  if (changed || cloudScope(state) !== cloudScope(s.native)) {
    latestListRead.clear();
    s.cloudProjects = []; s.cloudConversations = []; s.cloudModels = [];
  }
  if (changed) resetProfile(state);
  s.owner = owner;
  s.native = state;
  applyPlatform(state.platform);
  renderSidebar();
  renderPickers();
  if (changed || (entering && !s.conversation)) renderMessages();
  else renderComposer();
  renderSettings();
  if (state.runner?.status === 'ready') {
    const ticket = s.load;
    await refreshLists();
    if (entering && ticket === s.load && !s.conversation && !draftText) loadDraft();
  }
}

async function readNative() {
  const revision = profileRevision;
  const state = await bridge.getState();
  if (revision === profileRevision) await applyNative(state);
}
async function newTask(project=s.project){if(s.busy)return;if(project?.id)s.expandedProjects.set(`local:${project.id}`,true);saveDraft();s.load++;s.conversation=null;s.snapshot=null;if(project?.id!==s.project?.id){s.directory='.';s.file=null;}s.project=project;s.stream='';s.pending=null;s.follow=true;showLocal();renderPickers();loadDraft();renderMessages();renderSidebar();if(s.workspace)renderWorkspace();$('prompt').focus();}
async function openConversation(conversation){if(s.busy)return;s.expandedProjects.set(`${conversation._source}:${conversation.project_id}`,true);$('chat').classList.remove('is-new');$('welcome').hidden=true;saveDraft();const ticket=++s.load;s.conversation=null;s.snapshot=null;s.stream='';s.pending=null;showTranscriptNotice();$('approval').hidden=true;$('receipt').hidden=true;
 if(conversation._source==='remote'){showLocal();s.source='remote';s.conversation=conversation;$('composer-area').hidden=true;$('workspace-toggle').hidden=true;$('workspace').hidden=true;$('welcome').hidden=true;showTranscriptNotice(`${conversation.device_name||t('local')} · ${t('openOnDevice')}`, 'pane-empty');renderSidebar();renderHeader();if(conversation.online===false)notice(t('cloudOffline'));else notice('');return;}
 if(conversation._source==='cloud'){s.source='cloud';s.conversation=conversation;$('local-content').hidden=true;$('cloud-content').hidden=false;$('workspace-toggle').hidden=true;renderSidebar();renderHeader();notice('');try{await bridge.openCloudConversation(conversation.id,bounds());if(ticket!==s.load)resizeCloud();}catch(error){if(ticket===s.load)notice(errorMessage(error,'cloudViewError'),true);}return;}
 showLocal();s.conversation=conversation;if(s.project?.id!==conversation.project_id){s.directory='.';s.file=null;}s.project=s.projects.find(p=>p.id===conversation.project_id)||null;s.follow=true;renderPickers();renderHeader();renderSidebar();showTranscriptNotice(t('loadingConversation'), 'loading');loadDraft();try{const snapshot=await request('conversation.get',{id:conversation.id});if(ticket!==s.load)return;s.snapshot=snapshot;s.conversation=snapshot.conversation;renderMessages();if(s.workspace)renderWorkspace();}catch(error){if(ticket===s.load){showTranscriptNotice(errorMessage(error), 'error', { label: t('retry'), action: () => openConversation(conversation) });}}
}
async function refreshSnapshot(){if(!s.conversation||s.source!=='local')return;const id=s.conversation.id,ticket=s.load;const snapshot=await request('conversation.get',{id});if(s.conversation?.id!==id||s.load!==ticket||s.source!=='local')return;s.snapshot=snapshot;s.conversation=snapshot.conversation;if(s.conversation.status!=='running')s.stream='';renderMessages();}
async function chooseProject() {
  const revision = profileRevision;
  try {
    const project = await bridge.chooseProject();
    if (!project || revision !== profileRevision) return;
    await refreshLists();
    if (revision === profileRevision) newTask(project);
  } catch (error) { if (revision === profileRevision) notice(errorMessage(error), true); }
}
async function submit(event){event.preventDefault();if(s.busy||isRunning()||s.pending||(s.conversation&&!s.snapshot))return;const content=draftText;if(!content.trim())return;if(!s.project){notice(t('projectRequired'),true);return;}const model=selectedModel;if(!model){openSettings('models');return;}const revision=profileRevision;s.busy=true;renderComposer();let originalKey=draftKey();try{
 if(!s.conversation){const conversation=await request('conversation.create',{project_id:s.project.id,model_id:model,title:content.trim().slice(0,80),permission_mode:permissionMode});if(revision!==profileRevision)return;s.conversation=conversation;s.snapshot={conversation,messages:[],permissions:[],runs:[]};s.conversations.unshift(conversation);saveDraft();}
 const requestId=crypto.randomUUID();s.pending={request_id:requestId,conversation_id:s.conversation.id,content};saveDraft();try{const result=await request('conversation.send',{conversation_id:s.conversation.id,request_id:requestId,content});if(revision!==profileRevision)return;if(!result.run)throw new Error('Invalid receipt');s.pending=null;draftText='';localStorage.removeItem(originalKey);saveDraft();s.conversation.status='running';s.conversation.active_run_id=result.run.id;s.snapshot.runs=[result.run,...(s.snapshot.runs||[])];s.follow=true;await refreshSnapshot().catch(error=>{if(revision===profileRevision)notice(errorMessage(error,'syncFailed'),true);});if(revision===profileRevision)refreshLists('local');}catch(error){if(revision===profileRevision){saveDraft();notice(t('unknownSend'),true);}}
 }catch(error){if(revision===profileRevision)notice(errorMessage(error),true);}finally{if(revision===profileRevision){s.busy=false;renderPickers();renderMessages();$('prompt').focus();}}}
async function checkReceipt(){if(!s.pending||s.busy)return;const pending={...s.pending},revision=profileRevision;s.busy=true;renderComposer();try{await request('conversation.receipt',{request_id:pending.request_id});if(revision!==profileRevision)return;if(draftText===pending.content)draftText='';s.pending=null;saveDraft();await refreshSnapshot();if(revision===profileRevision)notice(t('accepted'));}catch(error){if(revision===profileRevision)notice(errorMessage(error,'notFoundReceipt'),true);}finally{if(revision===profileRevision){s.busy=false;renderComposer();}}}
async function stop() {
  if (!s.conversation || s.busy) return;
  const revision = profileRevision;
  s.busy = true;
  renderComposer();
  try {
    await request('conversation.stop', { conversation_id: s.conversation.id, run_id: s.conversation.active_run_id });
    if (revision === profileRevision) await refreshSnapshot();
  } catch (error) { if (revision === profileRevision) notice(errorMessage(error), true); }
  finally { if (revision === profileRevision) { s.busy = false; renderComposer(); } }
}

let pendingSnapshotLoad = null;
function queueRefresh(conversationId) {
  if (s.source === 'local' && conversationId === s.conversation?.id) pendingSnapshotLoad = s.load;
  clearTimeout(s.refreshTimer);
  s.refreshTimer = setTimeout(() => {
    const ticket = s.load;
    if (pendingSnapshotLoad === ticket) refreshSnapshot().catch(error => { if (ticket === s.load) notice(errorMessage(error), true); });
    pendingSnapshotLoad = null;
    refreshLists('local');
  }, 130);
}
function handleEvent(raw){if(raw.type==='state'&&raw.state){applyNative(raw.state).catch(error=>notice(errorMessage(error),true));return;}const payload=raw.params||raw.event?.params||raw.event||raw;const kind=raw.method||raw.event?.method||raw.type;
 if(kind==='terminal.data'){if(payload.id===s.terminal)s.terminalObject?.write(payload.data);return;}if(kind==='terminal.exit'){if(payload.id===s.terminal){s.terminal=null;s.terminalObject?.write(`\r\n[${t('terminalExit')}: ${payload.exit_code}]\r\n`);}return;}
 const event=raw.event?.conversation_id?raw.event:kind==='event'?payload:payload.conversation_id?payload:null;if(!event)return;
 if(event.conversation_id===s.conversation?.id&&s.source==='local'){
  if(['TEXT_DELTA','CONTENT_DELTA','MESSAGE_DELTA'].includes(event.type)){s.streamRun=event.run_id;s.stream+=event.payload?.delta||event.payload?.text||event.payload?.content||'';renderMessages();}
  else if(event.type==='MESSAGE_SAVED'){const message=event.payload?.message||event.payload;if(s.snapshot&&!s.snapshot.messages.some(m=>m.id===message.id)){s.snapshot.messages.push(message);if(message.role==='assistant')s.stream='';renderMessages();}}
  else if(event.type==='RUN_STARTED'){s.conversation.status='running';if(event.payload?.message&&s.snapshot&&!s.snapshot.messages.some(m=>m.id===event.payload.message.id))s.snapshot.messages.push(event.payload.message);s.conversation.active_run_id=event.run_id;renderMessages();}
  else if(event.type==='PERMISSION_REQUESTED'){if(s.snapshot&&!s.snapshot.permissions.some(p=>p.id===event.payload.id))s.snapshot.permissions.push(event.payload);renderApproval();}
  else { queueRefresh(event.conversation_id); return; }
 }
 if (/^(RUN_|PERMISSION_)/.test(event.type)) queueRefresh(event.conversation_id);
}

async function setWorkspace(open){s.workspace=open;$('workspace').hidden=!open;$('workspace-toggle').setAttribute('aria-expanded',String(open));if(open)await renderWorkspace();else $('workspace-toggle').focus();}
async function setPane(pane){if(s.pane===pane)return;s.pane=pane;await renderWorkspace();}
async function renderWorkspace(){
 if(!s.workspace)return;
 renderWorkspaceTabs(s.pane,setPane,t);
 const body=$('workspace-body');
 clearWorkspacePanel();
 body.setAttribute('aria-labelledby',`pane-${s.pane}`);
 if(!s.project){body.replaceChildren(el('div','pane-empty',t('projectRequired')));return;}
 if(s.pane==='terminal'){renderTerminal();return;}
 body.replaceChildren(el('div','loading',t('loading')));const project=s.project.id,pane=s.pane,directory=s.directory,ticket=s.load,owner=s.owner;const current=()=>s.project?.id===project&&s.pane===pane&&s.directory===directory&&s.load===ticket&&s.owner===owner&&s.source==='local'&&s.workspace;
 try{if(pane==='diff'){const result=await request('git.diff',{project_id:project});if(!current())return;const pre=el('pre','source-view');if(!result.diff)pre.textContent=t('noChanges');else for(const line of result.diff.split('\n'))pre.append(el('div',line.startsWith('+')?'diff-add':line.startsWith('-')?'diff-remove':'',line));body.replaceChildren(pre);return;}
  const page=await request('files.list',{project_id:project,path:directory,limit:500});if(!current())return;s.files=page.entries||[];s.cursor=page.next_cursor||'';renderFiles(page.truncated);
 }catch(error){if(current()){body.replaceChildren(el('p','pane-empty error',errorMessage(error)));}}
}
function renderFiles(truncated = false) {
 const project = s.project.id, directory = s.directory, load = s.load, owner = s.owner, cursor = s.cursor;
 const current = () => s.project?.id === project && s.directory === directory && s.load === load && s.owner === owner && s.source === 'local' && s.pane === 'files' && s.workspace;
 renderFilesPanel({
   title: directory === '.' ? s.project.name : directory, files: s.files, truncated, t,
   parent: directory === '.' ? null : () => { s.directory = directory.includes('/') ? directory.slice(0, directory.lastIndexOf('/')) : '.'; renderWorkspace(); },
   choose: entry => { if (entry.is_dir) { s.directory = entry.path; renderWorkspace(); } else openFile(entry); },
   more: cursor && (async () => {
     try {
       const page = await request('files.list', { project_id: project, path: directory, cursor, limit: 500 });
       if (!current() || cursor !== s.cursor) return;
       s.files.push(...page.entries); s.cursor = page.next_cursor || ''; renderFiles(page.truncated);
     } catch (error) { if (current()) notice(errorMessage(error), true); }
   }),
   file: s.file?.project_id === project ? s.file : null, preview: s.preview,
   toggle: () => { s.preview = !s.preview; renderFiles(truncated); }
 });
}
async function openFile(entry){const project=s.project.id,ticket=++s.fileLoad,load=s.load,owner=s.owner;try{const file=await request('files.read',{project_id:project,path:entry.path});if(s.project?.id!==project||ticket!==s.fileLoad||load!==s.load||owner!==s.owner||s.source!=='local'||s.pane!=='files'||!s.workspace)return;s.file={...file,project_id:project};s.preview=/\.html?$/i.test(file.path);renderFiles();}catch(error){if(ticket===s.fileLoad&&load===s.load&&owner===s.owner)notice(errorMessage(error,'fileError'),true);}}
function renderTerminal(){const body=$('workspace-body');if(s.terminalObject&&s.terminalProject===s.project.id){body.replaceChildren(s.terminalContainer,el('div','terminal-caption',t('terminalScope')));requestAnimationFrame(()=>{try{s.fit.fit();s.terminalObject.focus();}catch{}});return;}
 renderTerminalPrompt(openTerminal, t);
}
async function openTerminal(){clearWorkspacePanel();const project=s.project.id,owner=s.owner;let terminal;try{closeTerminal();window.Terminal.strings.promptLabel=t('terminalInput');terminal=new window.Terminal({fontFamily:'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',fontSize:12,theme:{background:'#20211f',foreground:'#e5e3da',cursor:'#e9b85b'},cursorBlink:false,scrollback:3000,convertEol:false});const fit=new window.FitAddon.FitAddon();terminal.loadAddon(fit);const container=el('div','terminal-container');s.terminalObject=terminal;s.fit=fit;s.terminalContainer=container;s.terminalProject=project;$('workspace-body').replaceChildren(container,el('div','terminal-caption',t('terminalScope')));terminal.open(container);fit.fit();const result=await request('terminal.open',{project_id:project,cols:terminal.cols,rows:terminal.rows});if(s.project?.id!==project||owner!==s.owner||s.terminalObject!==terminal){request('terminal.close',{id:result.id}).catch(()=>{});return;}s.terminal=result.id;terminal.onData(data=>{if(s.terminal)request('terminal.input',{id:s.terminal,data}).catch(error=>notice(errorMessage(error),true));});terminal.onResize(({cols,rows})=>{if(s.terminal)request('terminal.resize',{id:s.terminal,cols,rows}).catch(()=>{});});terminal.focus();}catch(error){if(owner===s.owner&&(!terminal||s.terminalObject===terminal)){closeTerminal();if(s.pane==='terminal'&&s.project?.id===project)$('workspace-body').replaceChildren(el('p','pane-empty error',errorMessage(error,'terminalUnsupported')));}}}
function closeTerminal(){if(s.terminal)request('terminal.close',{id:s.terminal}).catch(()=>{});s.terminal=null;s.terminalObject?.dispose();s.terminalObject=null;s.fit=null;s.terminalProject=null;}

function changeLanguage(value) {
 setLocale(value);
 renderActions(t, { value: locale, onChange: changeLanguage });
 renderSidebar();renderPickers();renderHeader();renderMessages();renderSettings();
 if(s.workspace)renderWorkspace();
}

function renderSettings(){renderModels(s.native?.models || [], editModel, async model => {
 if (!confirm(t('deleteConfirm'))) return;
 const revision = profileRevision;
 try {
   await bridge.deleteModel(model.id);
   if (revision === profileRevision) await readNative();
 } catch (error) { if (revision === profileRevision) settingsError(error); }
 }, t);
 const cloud=s.native?.cloud||{};const form=$('cloud-form');if(document.activeElement!==form.elements.origin && form.elements.origin.value!==(cloud.origin||''))populateCloudOrigin(cloud.origin||'');$('cloud-status').textContent=signedIn()?`${t('signedIn')}${cloud.account?.email||cloud.user?.email?` · ${cloud.account?.email||cloud.user?.email}`:''}`:t('notSignedIn');$('cloud-login').hidden=signedIn();$('cloud-logout').hidden=!signedIn();$('cloud-login').disabled=!cloud.origin;$('storage-status').textContent=t(s.native?.secret_storage?.available?'secretEncrypted':'secretSession');}
function setSettingsPanel(panel){if(!['general','models','cloud'].includes(panel))return;s.settingsPanel=panel;document.querySelectorAll('[data-settings-panel]').forEach(node=>{const active=node.dataset.settingsPanel===panel;node.setAttribute('aria-selected',String(active));node.tabIndex=active?0:-1;$(`settings-${node.dataset.settingsPanel}`).hidden=!active;});}
function openSettings(panel=s.settingsPanel){settingsError(null);renderSettings();setSettingsPanel(typeof panel==='string'?panel:s.settingsPanel);showSettings(true);if(s.source==='cloud')bridge.closeCloudConversation().catch(()=>{});}
function closeSettings(){showSettings(false);if(s.source==='cloud'&&s.conversation)bridge.openCloudConversation(s.conversation.id,bounds()).catch(error=>notice(errorMessage(error,'cloudViewError'),true));}
function editModel(model = null) {
 const form = $('model-form');
 form.hidden = false;
 form.elements.id.value = model?.id || '';
 populateModelFields(model);
 form.elements.name.focus();
}
async function saveModel(event){event.preventDefault();const form=event.currentTarget,submit=form.querySelector('[type=submit]'),revision=profileRevision;submit.disabled=true;settingsError(null);try{let config=JSON.parse(form.elements.config.value||'{}');if(!config||typeof config!=='object'||Array.isArray(config))throw Object.assign(new Error(),{code:'INVALID_CONFIG'});const value={name:form.elements.name.value,provider:form.elements.provider.value,protocol:form.elements.protocol.value,endpoint:form.elements.endpoint.value,model_id:form.elements.model_id.value,config,share_with_cloud:form.elements.share_with_cloud.checked};if(form.elements.id.value)value.id=form.elements.id.value;if(form.elements.api_key.value)value.api_key=form.elements.api_key.value;await bridge.saveModel(value);if(revision!==profileRevision)return;form.hidden=true;populateModelFields(null);await readNative();}catch(error){if(revision===profileRevision)settingsError(error);}finally{if(revision===profileRevision)submit.disabled=false;}}

$('new-task').addEventListener('click',()=>newTask());$('choose-project').addEventListener('click',chooseProject);$('welcome-project').addEventListener('click',chooseProject);$('refresh').addEventListener('click',()=>refreshLists().catch(error=>notice(errorMessage(error),true)));$('search').addEventListener('input',renderSidebar);$('composer').addEventListener('submit',submit);$('workspace-toggle').addEventListener('click',()=>setWorkspace(!s.workspace));$('close-workspace').addEventListener('click',()=>setWorkspace(false));$('settings-button').addEventListener('click',()=>openSettings());$('close-settings').addEventListener('click',closeSettings);$('add-model').addEventListener('click',()=>editModel());$('cancel-model').addEventListener('click',()=>{$('model-form').reset();$('model-form').hidden=true;});$('model-form').addEventListener('submit',saveModel);$('model-form').elements.provider.addEventListener('change',event=>{$('model-form').elements.protocol.value=['openai','openai_compatible','azure_openai'].includes(event.target.value)?'openai':'anthropic';});
$('cloud-form').addEventListener('submit',async event=>{event.preventDefault();const b=event.currentTarget.querySelector('button');b.disabled=true;try{await bridge.configureCloud({origin:event.currentTarget.elements.origin.value});await readNative();settingsError(null);}catch(error){settingsError(error);}finally{b.disabled=false;}});$('cloud-login').addEventListener('click',async()=>{const b=$('cloud-login');b.disabled=true;try{await bridge.cloudLogin();$('cloud-status').textContent=t('cloudLoginHint');}catch(error){settingsError(error);}finally{b.disabled=false;}});$('cloud-logout').addEventListener('click',async()=>{const b=$('cloud-logout');b.disabled=true;try{await bridge.cloudLogout();await readNative();}catch(error){settingsError(error);}finally{b.disabled=false;}});
$('task-examples').addEventListener('click',event=>{
 const example=event.target.closest('button[data-example]');
 const prompt=$('prompt');
 if(!example||draftText||s.conversation||s.busy||s.pending)return;
 draftText=t(example.dataset.example);
 saveDraft(); renderComposer();
 prompt.focus();
});
$('search').addEventListener('keydown',event=>{
 if(event.isComposing||event.key!=='ArrowDown')return;
 const first=document.querySelector('#project-list .astryx-collapsible-content[data-open] .conversation-row, #conversation-list .conversation-row');
 if(first){event.preventDefault();first.focus();}
});
$('sidebar-scroll').addEventListener('keydown',event=>{
 if(event.isComposing||!event.target.matches('.conversation-row')||!$('search').value.trim())return;
 const rows=[...$('sidebar-scroll').querySelectorAll('.astryx-collapsible-content[data-open] .conversation-row, #conversation-list .conversation-row')];
 const index=rows.indexOf(event.target);
 if(event.key==='Escape'||(event.key==='ArrowUp'&&index===0)){
   event.preventDefault();$('search').focus();
 }else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
   event.preventDefault();rows[index+(event.key==='ArrowDown'?1:-1)]?.focus();
 }
});
document.addEventListener('keydown',event=>{const action=shortcutAction(event,s.platform);if(action==='search'){if(!$('settings').open&&!event.target.closest('.terminal-container')){event.preventDefault();$('search').focus();$('search').select();}}else if(action==='settings'){event.preventDefault();openSettings();}else if(action==='newTask'){event.preventDefault();if(!$('settings').open)newTask();}});window.addEventListener('beforeunload',()=>{saveDraft();closeTerminal();});
applyPlatform(bridge?.platform);translate();renderSidebar();renderHeader();renderComposer();if(bridge){bridge.onEvent(handleEvent);readNative().catch(error=>notice(errorMessage(error),true));}else notice(t('notConnected'),true);
// Cloud metadata is a read-only list. Refresh while visible without replaying mutations.
setInterval(() => {
  if (document.hidden || s.native?.runner?.status !== 'ready') return;
  refreshLists(performance.now() - lastDirectoryRead >= 120000 ? 'all' : 'conversations').catch(() => {});
}, 30000);

// These controls select views only: they never submit a task or change permissions.
$('welcome-model').addEventListener('click',()=>{openSettings('models');if(!(s.native?.models||[]).length&&$('model-form').hidden)editModel();});
document.querySelectorAll('[data-settings-panel]').forEach(node=>node.addEventListener('click',()=>setSettingsPanel(node.dataset.settingsPanel)));
function tabNavigation(selector,back,forward){
 const tabs=[...document.querySelectorAll(selector)];
 for(const tab of tabs)tab.addEventListener('keydown',event=>{
  if(![back,forward,'Home','End'].includes(event.key))return;
  event.preventDefault();
  const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(tabs.indexOf(tab)+(event.key===forward?1:-1)+tabs.length)%tabs.length;
  tabs[index].focus();tabs[index].click();
 });
}
tabNavigation('[data-settings-panel]','ArrowUp','ArrowDown');
