// Renderer-only regressions in an isolated headless browser. No Electron window,
// native input, runner, real account, provider request or user profile is opened.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { chromium, expect } from '@playwright/test';

const desktop = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const renderer = join(desktop, 'renderer');
const platform = process.argv.find(argument => argument.startsWith('--platform='))?.slice('--platform='.length) || 'win32';
assert.ok(['win32', 'darwin', 'linux'].includes(platform), 'supported renderer platform');
const artifactRoot = process.env.LESTER_DESKTOP_ARTIFACTS || await mkdtemp(join(tmpdir(), 'lester-renderer-qa-'));
const artifacts = join(artifactRoot, platform);
await mkdir(artifacts, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain', '.woff2': 'font/woff2' };
const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(renderer, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(renderer + sep)) throw new Error('outside fixture');
    const contentType = mime[extname(file)] || 'application/octet-stream';
    response.setHeader('Content-Type', contentType.startsWith('text/') ? `${contentType}; charset=utf-8` : contentType);
    response.end(await readFile(file));
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
let browser, page;
const errors = [];
try {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const channel = process.env.LESTER_BROWSER_CHANNEL || (process.platform === 'win32' ? 'chrome' : undefined);
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : channel ? { channel } : {}) });
  const context = await browser.newContext({ viewport: { width: 1366, height: 864 }, reducedMotion: 'reduce' });
  await context.addInitScript(({ platform }) => {
    if (window !== window.top) return;
    localStorage.setItem('lester-desktop-locale', 'zh-CN');
    const projects = [{ id: 'p-1', name: 'lester-agent', path: platform === 'darwin' ? '/Users/example/Projects/lester-agent' : '/mnt/g/codespace/lester-agent' }, { id: 'p-2', name: '个人项目', path: platform === 'darwin' ? '/Users/example/Projects/personal' : '/mnt/g/personal' }];
    const tasks = [
      { id: 'c-1', title: '优化客户端界面', project_id: 'p-1', project_name: 'lester-agent', status: 'completed', model_id: 'fixture', updated_at: '2026-11-14' },
      { id: 'c-2', title: '整理项目文档', project_id: 'p-1', project_name: 'lester-agent', status: 'failed', model_id: 'fixture', updated_at: '2026-11-13' },
      { id: 'c-3', title: '读书笔记', project_id: 'p-2', project_name: '个人项目', status: 'idle', model_id: 'fixture', updated_at: '2026-11-12' },
    ];
    const state = { profile_id: 'renderer-fixture', platform, runner: { status: 'ready' }, secret_storage: { available: true }, cloud: { signed_in: false }, models: [{ id: 'fixture', name: '示例模型', provider: 'openai_compatible', model_id: 'fixture' }] };
    const calls = [];
    const messages = [
      { id: 'm-1', role: 'user', content: '请整理客户端的界面和交互，让项目与会话的关系更清楚。' },
      { id: 'tool-plan', role: 'assistant', run_id: 'previous-run', content: '', tool_calls: [
        { id: 'read-once', name: 'read', arguments: { path: 'README.md' } },
        { id: 'command-once', name: 'bash', arguments: { command: 'printf fixture-only' } },
      ] },
      { id: 'tool-read', role: 'tool', run_id: 'previous-run', tool_call_id: 'read-once', content: '{"content":"Project summary"}' },
      { id: 'tool-command', role: 'tool', run_id: 'previous-run', tool_call_id: 'command-once', content: '{"stdout":"","exit_code":1,"stderr":"fixture failure"}' },
      { id: 'unconfirmed-plan', role: 'assistant', run_id: 'previous-run', content: '', tool_calls: [{ id: 'unknown-once', name: 'read', arguments: { path: 'pending.txt' } }] },
      { id: 'unconfirmed-tool', role: 'tool', run_id: 'previous-run', tool_call_id: 'unknown-once', content: '{"status":"unknown","is_error":true,"error":"Fixture result was unconfirmed"}' },
      { id: 'm-2', role: 'assistant', content: '我们可以从项目导航、任务输入和设置三个地方开始。\n\n项目下直接展开会话；新任务保留清晰的项目和权限选择；模型与云端连接在设置中分别管理。所有发送仍需要你明确确认。' },
    ];
    window.__rendererFixture = { calls, tasks, state, messages };
    window.lesterDesktop = {
      platform, getState: async () => structuredClone(state), onEvent(handler) { window.__rendererFixture.emit = handler; }, closeCloudConversation: async () => {}, resizeCloudConversation: async () => {},
      cloudRequest: async method => {
        calls.push({ method: 'cloud:' + method });
        if (method === 'projects.list' && window.__rendererFixture.holdCloudProjects) {
          return new Promise(resolve => { window.__rendererFixture.releaseCloudProjects = resolve; });
        }
        return [];
      },
      chooseProject: async () => structuredClone(projects[0]),
      saveModel: async model => {
        calls.push({ method: 'model.save', params: model });
        throw Object.assign(new Error('Fixture save failed'), { code: 'FIXTURE_SAVE_FAILED' });
      },
      request: async (method, params) => {
        calls.push({ method, params });
        if (method === 'conversation.send' && window.__rendererFixture.holdSend) {
          return new Promise(resolve => { window.__rendererFixture.releaseSend = resolve; });
        }
        if (method === 'project.list') return structuredClone(projects);
        if (method === 'conversation.list') return structuredClone(tasks);
        if (method === 'conversation.get' && window.__rendererFixture.failRead) throw new Error('Offline fixture');
        if (method === 'conversation.get') return { conversation: structuredClone(tasks.find(task => task.id === params.id)), messages: structuredClone(messages), permissions: structuredClone(window.__rendererFixture.permissions?.[params.id] || []), runs: [] };
        if (method === 'files.list') return { entries: [{ name: 'index.html', path: 'index.html', is_dir: false }, { name: 'README.md', path: 'README.md', is_dir: false }] };
        if (method === 'files.read') return { path: params.path, content: params.path === 'index.html' ? '<!doctype html><h1>Isolated preview</h1><button id="count">0</button><script>document.querySelector("button").onclick=e=>e.target.textContent=Number(e.target.textContent)+1</script>' : '# Renderer fixture\n' };
        if (method === 'git.diff') return { diff: '' };
        throw new Error(`Unexpected renderer fixture request: ${method}`);
      },
    };
  }, { platform });
  page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url);
  await expect(page.locator('#welcome h1')).toHaveCSS('font-family', /^Figtree,/);
  await expect(page.locator('#prompt')).toHaveCSS('font-family', /^Figtree,/);
  assert.ok(await page.evaluate(async () =>
    (await document.fonts.load('400 16px Figtree', 'Lester')).some(face => face.status === 'loaded')));
  await expect(page.locator('#composer .astryx-selector').first()).toContainText('lester-agent');
  await expect(page.locator('#send')).toBeDisabled();
  // Check the rendered geometry as well as the reference. A missing symbol still
  // gives the outer svg a normal CSS size, leaving a blank button.
  const checkIcon = async (control, symbol) => {
    const svg = page.locator(control + ' svg.ui-icon');
    await expect(svg).toHaveAttribute('aria-hidden', 'true');
    await expect(svg.locator('use')).toHaveAttribute('href', '#icon-' + symbol);
    await expect.poll(() => svg.evaluate(node => {
      const { width, height } = node.getBBox();
      return width > 0 && height > 0 && node.tabIndex < 0;
    })).toBe(true);
  };
  await checkIcon('#new-task', 'new-task');
  await checkIcon('#choose-project', 'folder');
  await checkIcon('#send', 'arrow');
  await checkIcon('#search-field-control', 'search');
  await expect(page.locator('#chat')).toHaveClass(/is-new/);
  const group = page.locator('[data-project-key="local:p-1"]');
  const groupDisclosure = group.getByRole('button', { name: /^lester-agent/ });
  await expect(group.locator('.conversation-row')).toHaveCount(2);
  await expect(page.locator('#device-status [data-action-icon="circle-check"]')).toBeVisible();
  await expect(groupDisclosure.locator('[data-action-icon="chevron-right"]')).toBeVisible();
  const failed = group.locator('[data-sidebar-key="task:local:c-2"]');
  await expect(failed.locator('.task-mark [data-action-icon="circle-x"]')).toBeVisible();
  await expect(failed).toHaveAccessibleDescription(/失败/);
  await expect(failed.locator('.row-meta')).toHaveCount(0);
  await expect(groupDisclosure).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#recent-section')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-platform', platform);
  await expect(page.locator('#settings-shortcut')).toHaveText(platform === 'darwin' ? '⌘,' : 'Ctrl+,');
  await expect(page.locator('#new-task-shortcut')).toHaveText(platform === 'darwin' ? '⌘N' : 'Ctrl+N');
  if (platform === 'darwin') {
    assert.ok((await page.locator('.brand').boundingBox()).y >= 44, 'brand clears native traffic lights');
    assert.match(await page.locator('body').evaluate(node => getComputedStyle(node).fontFamily), /-apple-system/);
    assert.equal(await page.locator('.topbar').evaluate(node => getComputedStyle(node).webkitAppRegion), 'drag');
    assert.equal(await page.locator('#workspace-toggle').evaluate(node => getComputedStyle(node).webkitAppRegion), 'no-drag');
  }
  await page.screenshot({ path: join(artifacts, 'desktop-new-task.png') });
  await page.setViewportSize({ width: 1552, height: 1014 });
  const welcome = await page.locator('#welcome h1').boundingBox();
  const welcomeComposer = await page.locator('#composer .astryx-chat-composer').boundingBox();
  assert.ok(Math.abs(welcome.x - welcomeComposer.x) < 1, 'welcome title and composer share their left edge');
  await page.screenshot({ path: join(artifacts, 'desktop-new-task-large.png') });
  await page.setViewportSize({ width: 1366, height: 864 });

  // Examples fill a draft; searching and moving focus must not create or open a task.
  const promptBox = page.locator('#prompt');
  await page.getByRole('button', { name: '了解项目结构' }).click();
  await expect(promptBox).toBeFocused();
  await expect(promptBox).toHaveText(/目录结构/);
  await expect(page.locator('#task-examples')).toBeHidden();
  await page.keyboard.press(platform === 'darwin' ? 'Meta+k' : 'Control+k');
  const search = page.locator('#search');
  await expect(search).toBeFocused();
  await search.fill('整理');
  await search.press('ArrowDown');
  await expect(group.locator('.conversation-row')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(promptBox).toHaveText(/目录结构/);
  assert.ok(await page.evaluate(() => !window.__rendererFixture.calls.some(({ method }) =>
    ['conversation.get', 'conversation.create', 'conversation.send'].includes(method))));
  await search.fill('');
  await promptBox.fill('');

  await page.evaluate(() => { window.__rendererFixture.failRead = true; });
  await group.locator('.conversation-row').first().click();
  const retry = page.locator('#messages button');
  await expect(retry).toBeVisible();
  await promptBox.fill('重试前写下的回复');
  await promptBox.press('Enter');
  await expect(page.locator('#send')).toBeDisabled();
  await page.evaluate(() => { window.__rendererFixture.failRead = false; });
  await retry.click();
  await expect(page.locator('#messages .message')).toHaveCount(2);
  await expect(promptBox).toHaveText('重试前写下的回复');
  await expect(page.locator('#send')).toBeEnabled();
  await page.evaluate(() => {
    const emit = window.__rendererFixture.emit;
    emit({ type: 'runner', event: { type: 'TEXT_DELTA', conversation_id: 'c-1', run_id: 'r-stream', payload: { delta: '流式回复验证' } } });
  });
  await expect(page.locator('#messages .stream .astryx-chat-message-bubble')).toHaveText('流式回复验证');
  await page.evaluate(() => {
    window.__rendererFixture.emit({ type: 'runner', event: { type: 'MESSAGE_SAVED', conversation_id: 'c-1',
      payload: { message: { id: 'saved-stream', role: 'assistant', content: '流式回复验证' } } } });
  });
  await expect(page.locator('#messages .stream')).toHaveCount(0);
  await expect(page.locator('#messages .astryx-chat-message-bubble').filter({ hasText: '流式回复验证' })).toHaveCount(1);
  await page.locator('#new-task').click();

  // Filtering temporarily opens a group without replacing its saved fold state.
  await groupDisclosure.press('Space');
  await expect(groupDisclosure).toHaveAttribute('aria-expanded', 'false');
  await expect(groupDisclosure).toBeFocused();
  await page.locator('#search').fill('整理');
  await expect(groupDisclosure).toHaveAttribute('aria-expanded', 'true');
  await expect(group.locator('.conversation-row')).toHaveCount(1);
  await page.locator('#search').fill('not-a-match');
  await expect(page.locator('#project-list')).toContainText('没有匹配');
  await page.locator('#search').fill('');
  await expect(groupDisclosure).toHaveAttribute('aria-expanded', 'false');
  await groupDisclosure.press('Enter');
  await expect(groupDisclosure).toHaveAttribute('aria-expanded', 'true');

  // Settings navigation and six-language changes preserve authored drafts.
  const draft = '这个任务草稿需要在设置和会话之间保留。';
  await page.locator('#prompt').fill(draft);
  await expect(page.locator('#send')).toBeEnabled();
  await page.keyboard.press(platform === 'darwin' ? 'Meta+,' : 'Control+,');
  await expect(page.locator('#settings-general')).toBeVisible();
  await checkIcon('#settings-tab-general', 'settings');
  await checkIcon('#settings-tab-models', 'model');
  await checkIcon('#settings-tab-cloud', 'cloud');
  const languageLabels = { 'zh-CN': '简体中文', en: 'English', ja: '日本語', ko: '한국어', fr: 'Français', es: 'Español' };
  const selectLanguage = async locale => {
    await page.locator('#language').click();
    await page.getByRole('option', { name: languageLabels[locale], exact: true }).click();
  };
  await selectLanguage('en');
  await page.locator('#settings-tab-models').click();
  await page.locator('#add-model').click();
  await page.locator('#model-form [name=name]').fill('An unsaved model');
  await page.keyboard.press(platform === 'darwin' ? 'Meta+n' : 'Control+n');
  await expect(page.locator('#settings')).toBeVisible();
  await expect(page.locator('#model-form [name=name]')).toHaveValue('An unsaved model');
  assert.equal(context.pages().length, 1, 'new-task shortcut does not open another window behind settings');
  await page.locator('#model-form .astryx-collapsible-trigger').click();
  await page.locator('#model-form .astryx-collapsible-content [role=combobox]').click();
  await page.getByRole('option', { name: 'Anthropic', exact: true }).click();
  await page.locator('#settings-tab-cloud').click();
  await expect(page.locator('#settings-cloud')).toBeVisible();
  await page.locator('#settings-tab-models').click();
  await expect(page.locator('#model-form [name=name]')).toHaveValue('An unsaved model');
  await expect(page.locator('#model-form [name=protocol]')).toHaveValue('anthropic');
  await page.locator('#model-form .astryx-collapsible-trigger').click();
  await page.locator('#settings-tab-models').focus();
  await page.keyboard.press('End');
  await expect(page.locator('#settings-tab-cloud')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(page.locator('#settings-tab-general')).toHaveAttribute('aria-selected', 'true');
  for (const locale of ['ja', 'ko', 'fr', 'es', 'zh-CN', 'en']) {
    await selectLanguage(locale);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    assert.equal(await page.locator('[data-t]').evaluateAll(nodes => nodes.some(node => !node.textContent.trim() || node.textContent === node.dataset.t)), false);
  }
  await selectLanguage('zh-CN');
  await page.locator('#settings-tab-models').click();
  await page.screenshot({ path: join(artifacts, 'desktop-settings.png') });
  await page.locator('#model-form [name=endpoint]').fill('https://example.test/v1');
  await page.locator('#model-form [name=model_id]').fill('fixture-draft');
  await page.locator('#model-form button[type=submit]').click();
  await expect(page.locator('#settings-error').getByRole('alert')).toContainText('FIXTURE_SAVE_FAILED');
  await expect(page.locator('#model-form [name=name]')).toHaveValue('An unsaved model');
  await expect(page.locator('#model-form [name=model_id]')).toHaveValue('fixture-draft');
  await page.screenshot({ path: join(artifacts, 'desktop-settings-error.png') });
  await page.locator('#close-settings').click();
  await expect(page.locator('#prompt')).toHaveText(draft);

  await page.locator('[data-project-key="local:p-2"] .project-add').click();
  await expect(page.locator('#composer .astryx-selector').first()).toContainText('个人项目');
  await expect(page.locator('#prompt')).toHaveText('');
  await page.locator('#prompt').fill('A separate project draft');
  await group.locator('.project-add').click();
  await expect(page.locator('#composer .astryx-selector').first()).toContainText('lester-agent');
  await expect(page.locator('#prompt')).toHaveText(draft);

  await group.locator('.conversation-row').first().click();
  await expect(page.locator('#chat')).not.toHaveClass(/is-new/);
  await expect(page.locator('#messages')).toContainText('项目导航');
  await page.locator('#prompt').fill('会话中的另一个草稿');
  await page.keyboard.press(platform === 'darwin' ? 'Meta+n' : 'Control+n');
  await expect(page.locator('#prompt')).toHaveText(draft);
  await group.locator('.conversation-row').first().click();
  await expect(page.locator('#prompt')).toHaveText('会话中的另一个草稿');

  // An older selected conversation remains in the bounded project history.
  await page.evaluate(() => {
    for (let index = 0; index < 9; index++) window.__rendererFixture.tasks.push({ id: `new-${index}`, title: `More recent ${index}`, project_id: 'p-1', status: 'completed', model_id: 'fixture', updated_at: '2026-11-15' });
  });
  await page.locator('#refresh').click();
  await expect(group.locator('.conversation-row')).toHaveCount(6);
  await expect(group.locator('[aria-current=page]')).toBeVisible();
  await group.locator('.show-more').click();
  await expect(group.locator('.conversation-row')).toHaveCount(11);

  // Workspace views retain read-only preview isolation and keyboard tab access.
  await page.locator('#workspace-toggle').click();
  await expect(page.locator('#workspace-body .file-row img')).toHaveCount(2);
  await expect(page.locator('#workspace-body .file-row img').nth(0)).toHaveAttribute('src', 'assets/web.svg');
  await expect(page.locator('#workspace-body .file-row img').nth(1)).toHaveAttribute('src', 'assets/markdown.svg');
  await page.locator('#workspace-body').getByText('index.html', { exact: true }).click();
  const preview = page.frameLocator('.preview-frame').frameLocator('#document');
  await expect(preview.getByRole('heading')).toHaveText('Isolated preview');
  await preview.getByRole('button').click();
  await expect(preview.getByRole('button')).toHaveText('1');
  assert.equal(await preview.getByRole('heading').evaluate(() => typeof window.lesterDesktop === 'undefined'), true);
  assert.equal(await page.frameLocator('.preview-frame').locator('#document').getAttribute('sandbox'), 'allow-scripts');
  const panel = await page.locator('#workspace').boundingBox();
  const toolbar = await page.locator('.topbar').boundingBox();
  const reply = await page.locator('#messages .astryx-chat-message.assistant').first().boundingBox();
  const sessionComposer = await page.locator('#composer .astryx-chat-composer').boundingBox();
  assert.ok(Math.abs(panel.y - (toolbar.y + toolbar.height)) < 1, 'workspace starts at the shared header divider');
  assert.ok(Math.abs(reply.x - sessionComposer.x) < 1, 'reply and composer share their left edge in split view');
  await page.screenshot({ path: join(artifacts, 'desktop-conversation.png') });
  await page.locator('#workspace-body').getByRole('button', { name: 'README.md', exact: true }).click();
  const source = page.locator('#workspace-body .astryx-code-block');
  await expect(source.locator('[data-line="1"]')).toHaveText('# Renderer fixture');
  await page.screenshot({ path: join(artifacts, 'desktop-source.png') });
  await page.locator('[data-pane=files]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-pane=diff]')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-pane=terminal]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('#close-workspace').click();
  await expect(page.locator('#workspace-toggle')).toBeFocused();
  const priorCalls = page.locator('#messages .astryx-chat-tool-calls').first();
  const priorCallToggle = priorCalls.locator(':scope > [role=button]');
  await expect(priorCallToggle).toBeVisible();
  await priorCallToggle.press('Enter');
  await priorCalls.getByRole('button', { name: /read.*README.md/ }).press('Space');
  await expect(priorCalls.locator('.astryx-code-block').filter({ hasText: 'Project summary' })).toBeVisible();
  await priorCalls.getByRole('button', { name: /bash.*printf fixture-only/ }).press('Space');
  await expect(priorCalls.locator('.astryx-code-block').filter({ hasText: 'fixture failure' })).toBeVisible();
  await expect(page.locator('#messages').getByRole('button', { name: 'read 待确认' })).toBeVisible();
  await page.screenshot({ path: join(artifacts, 'desktop-tool-calls.png') });

  await page.setViewportSize({ width: 760, height: 540 });
  await page.locator('#new-task').click();
  await page.locator('#prompt').fill(Array.from({ length: 30 }, (_, index) => `长草稿第 ${index + 1} 行`).join('\n'));
  const send = await page.locator('#send').boundingBox();
  const prompt = await page.locator('#prompt').boundingBox();
  assert.ok(send.y >= 0 && send.y + send.height <= 540, 'send stays within the short viewport');
  assert.ok(prompt.y >= 0 && prompt.height <= 181, 'long drafts scroll inside the composer');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal page overflow');
  await page.screenshot({ path: join(artifacts, 'desktop-compact.png') });
  await page.locator('#settings-button').click();
  await page.locator('#settings-tab-models').click();
  await page.locator('#model-form [type=submit]').scrollIntoViewIfNeeded();
  const save = await page.locator('#model-form [type=submit]').boundingBox();
  assert.ok(save.y >= 0 && save.y + save.height < 540, 'settings forms scroll to their real submit action');
  await page.locator('#close-settings').click();

  // Pending permission details and a long running draft stay inside a short
  // window, without answering the permission or starting/stopping any process.
  await group.locator('[data-sidebar-key="task:local:c-1"]').click();
  await page.locator('#prompt').fill(Array(30).fill('Keep this running draft').join('\n'));
  await page.evaluate(() => {
    const fixture = window.__rendererFixture;
    const task = fixture.tasks.find(task => task.id === 'c-1');
    task.status = 'running';
    task.active_run_id = 'fixture-run';
    const permission = { id: 'fixture-permission', conversation_id: 'c-1', run_id: 'fixture-run', status: 'pending', tool: 'bash', arguments: { command: Array(30).fill('printf fixture-only').join('\n') } };
    fixture.permissions = { 'c-1': [permission] };
    const emit = fixture.emit;
    emit({ type: 'runner', event: { conversation_id: 'c-1', type: 'RUN_STARTED', run_id: 'fixture-run', payload: {} } });
    const planned = { id: 'new-tool-plan', role: 'assistant', run_id: 'fixture-run', content: '', tool_calls: [{ id: 'new-read', name: 'read', arguments: { path: 'notes.txt' } }] };
    fixture.messages.push(planned);
    emit({ type: 'runner', event: { conversation_id: 'c-1', run_id: 'fixture-run', type: 'MESSAGE_SAVED', payload: planned } });
    emit({ type: 'runner', event: { conversation_id: 'c-1', type: 'PERMISSION_REQUESTED', payload: permission } });
  });
  const liveTool = page.locator('#messages .astryx-chat-tool-calls').last();
  const liveRead = liveTool.getByRole('button', { name: /read.*notes.txt/ });
  await liveRead.press('Enter');
  await expect(liveTool.locator('.astryx-code-block')).toContainText('notes.txt');
  await page.evaluate(() => {
    const result = { id: 'new-tool-result', role: 'tool', run_id: 'fixture-run', tool_call_id: 'new-read', content: '{"content":"Notes from this run"}' };
    window.__rendererFixture.messages.push(result);
    window.__rendererFixture.emit({ type: 'runner', event: { conversation_id: 'c-1', run_id: 'fixture-run', type: 'MESSAGE_SAVED', payload: result } });
  });
  await expect(liveTool.locator('.astryx-code-block').filter({ hasText: 'Notes from this run' })).toBeVisible();
  await expect(liveRead).toBeFocused();
  await page.locator('#approval .astryx-collapsible button').first().click();
  const runningMark = group.locator('[data-sidebar-key="task:local:c-1"] .task-mark.running');
  await expect(runningMark.locator('.activity-mark > span')).toHaveCount(3);
  assert.equal(await runningMark.evaluate(node => node.getAnimations({ subtree: true }).length), 0);
  await expect(page.locator('#stop [data-action-icon="square"]')).toBeVisible();
  await page.locator('#stop').scrollIntoViewIfNeeded();
  const stop = await page.locator('#stop').boundingBox();
  assert.ok(stop.y >= 0 && stop.y + stop.height <= 540, 'stop remains reachable alongside expanded permission details');
  assert.ok(await page.locator('#approval').evaluate(node => node.scrollHeight > node.clientHeight), 'long approval details scroll within their own panel');

  // First-model setup is directly reachable and must not discard an existing
  // unsaved form when the user returns through the welcome action.
  await page.locator('#new-task').click();
  await page.evaluate(() => {
    const fixture = window.__rendererFixture;
    fixture.state.models = [];
    fixture.emit({ type: 'state', state: structuredClone(fixture.state) });
  });
  await expect(page.locator('#welcome-model')).toBeVisible();
  await page.locator('#welcome-model').click();
  await expect(page.locator('#settings-models')).toBeVisible();
  await expect(page.locator('#model-form [name=name]')).toHaveValue('An unsaved model');
  await page.locator('#cancel-model').scrollIntoViewIfNeeded();
  await page.locator('#cancel-model').click();
  await page.locator('#close-settings').click();
  await page.locator('#welcome-model').click();
  await expect(page.locator('#model-form [name=name]')).toHaveValue('');
  await page.locator('#model-form [name=name]').fill('Previous profile draft');
  await page.evaluate(() => {
    const fixture = window.__rendererFixture;
    fixture.state.profile_id = 'another-renderer-profile';
    fixture.emit({ type: 'state', state: structuredClone(fixture.state) });
  });
  await expect(page.locator('#model-form')).toBeHidden();
  await expect(page.locator('#model-form [name=name]')).toHaveValue('');
  await page.locator('#close-settings').click();

  // A profile can switch while the previous runner still owes a send receipt.
  // Even when project IDs repeat, its files, permissions and replies stay behind.
  const profilePage = await context.newPage();
  profilePage.on('pageerror', error => errors.push(error.message));
  await profilePage.goto(url);
  await expect(profilePage.locator('#composer .astryx-selector').first()).toContainText('lester-agent');
  const permission = profilePage.locator('#composer [role=combobox]').nth(1);
  await expect(permission).toBeEnabled();
  await profilePage.evaluate(() => {
    const fixture = window.__rendererFixture;
    fixture.tasks[0].permission_mode = 'full';
    fixture.permissions = { 'c-1': [{ id: 'previous', conversation_id: 'c-1', run_id: 'old-run', status: 'pending', tool: 'read' }] };
    fixture.holdSend = true;
    localStorage.setItem('lester-desktop-draft:renderer-fixture:c-1', JSON.stringify({ mode: 'standard', content: 'Older draft' }));
  });
  await profilePage.locator('[data-sidebar-key="task:local:c-1"]').click();
  await expect(profilePage.locator('#messages')).toContainText('项目导航');
  await expect(profilePage.locator('#approval')).toBeVisible();
  await expect(permission).toBeDisabled();
  await expect(permission).toContainText('完全访问');
  await expect(profilePage.locator('#composer-hint')).toContainText('完全访问');
  await profilePage.locator('#workspace-toggle').click();
  await profilePage.locator('#workspace-body').getByText('index.html', { exact: true }).click();
  await expect(profilePage.locator('.preview-frame')).toBeVisible();
  await profilePage.locator('#search').fill('previous account filter');
  await profilePage.locator('#send').click();
  await profilePage.waitForFunction(() => Boolean(window.__rendererFixture.releaseSend));
  await profilePage.evaluate(() => {
    const fixture = window.__rendererFixture;
    fixture.state.profile_id = 'new-runner-profile';
    fixture.state.runner.status = 'starting';
    fixture.emit({ type: 'state', state: structuredClone(fixture.state) });
  });
  await expect(profilePage.locator('#welcome')).toBeVisible();
  await expect(profilePage.locator('#messages')).toBeEmpty();
  await expect(profilePage.locator('#search')).toHaveValue('');
  await expect(profilePage.locator('#approval')).toBeHidden();
  await expect(profilePage.locator('#receipt')).toBeHidden();
  await expect(profilePage.locator('#workspace-body')).toBeEmpty();
  await expect(profilePage.locator('#prompt')).toHaveText('');
  await profilePage.evaluate(() => {
    const fixture = window.__rendererFixture;
    fixture.state.runner.status = 'ready';
    fixture.emit({ type: 'state', state: structuredClone(fixture.state) });
  });
  await expect(profilePage.locator('#composer .astryx-selector').first()).toContainText('lester-agent');
  await expect(permission).toBeEnabled();
  await profilePage.locator('#prompt').fill('New account draft');
  await profilePage.evaluate(() => window.__rendererFixture.releaseSend({ run: { id: 'old-run' } }));
  await expect(profilePage.locator('#prompt')).toHaveText('New account draft');
  await expect(profilePage.locator('#send')).toBeEnabled();
  await expect(permission).toContainText('操作前询问');
  await profilePage.locator('#workspace-toggle').click();
  await expect(profilePage.locator('#workspace-body .file-row')).toHaveCount(2);
  await expect(profilePage.locator('.preview-frame')).toHaveCount(0);
  await profilePage.close();

  // Isolate the refresh cadence from the time spent exercising the UI above.
  const refreshPage = await context.newPage();
  await refreshPage.clock.install();
  await refreshPage.goto(url);
  await expect(refreshPage.locator('#composer .astryx-selector').first()).toContainText('lester-agent');
  await refreshPage.evaluate(() => {
    const fixture = window.__rendererFixture;
    fixture.state.cloud = { signed_in: true, account_id: 'fixture-account' };
    fixture.emit({ type: 'state', state: structuredClone(fixture.state) });
    fixture.calls.length = 0;
    for (const type of ['RUN_STARTED', 'RUN_COMPLETED']) {
      fixture.emit({ type: 'runner', event: { type, conversation_id: 'c-1' } });
    }
  });
  const takeReads = () => refreshPage.evaluate(() => window.__rendererFixture.calls.splice(0).map(call => call.method).sort());
  const allLists = ['cloud:conversations.list', 'cloud:models.list', 'cloud:projects.list', 'conversation.list', 'project.list'];
  await refreshPage.clock.fastForward(500);
  assert.deepEqual(await takeReads(), ['conversation.list'], 'a burst for a background task only refreshes local history once');
  await refreshPage.clock.fastForward(30000);
  assert.deepEqual(await takeReads(), ['cloud:conversations.list', 'conversation.list']);
  await refreshPage.clock.fastForward(120000);
  assert.deepEqual(await takeReads(), allLists, 'periodic reconciliation reads every directory');
  await refreshPage.evaluate(() => { window.__rendererFixture.holdCloudProjects = true; });
  await refreshPage.locator('#refresh').click();
  assert.deepEqual(await takeReads(), allLists, 'manual refresh reads every directory immediately');
  await refreshPage.evaluate(async () => {
    const fixture = window.__rendererFixture;
    fixture.state.cloud = { signed_in: false };
    fixture.emit({ type: 'state', state: structuredClone(fixture.state) });
    fixture.releaseCloudProjects([{ id: 'old', name: 'Previous account project' }]);
  });
  await expect(refreshPage.locator('[data-project-key="cloud:old"]')).toHaveCount(0);
  await refreshPage.close();

  const calls = await page.evaluate(() => window.__rendererFixture.calls);
  assert.equal(calls.some(call => ['conversation.send', 'conversation.create', 'permission.respond', 'terminal.open'].includes(call.method)), false, 'view changes never execute or approve a task');
  assert.deepEqual(await page.locator('img').evaluateAll(images => images.filter(image => !image.complete || !image.naturalWidth).map(image => image.src)), []);
  assert.deepEqual(errors, []);
  console.log(`Headless ${platform} renderer checks passed: tree/search, six languages, drafts, settings, keyboard tabs, isolated preview and short-window approval/stop access. Viewports: 1366x864, 1552x1014, 760x540. Artifacts: ${artifacts}`);
} catch (error) {
  await page?.screenshot({ path: join(artifacts, 'failure.png') }).catch(() => {});
  console.error(`Renderer failure evidence: ${artifacts}`);
  throw error;
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
