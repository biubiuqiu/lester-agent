import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ChatLayout } from '@astryxdesign/core/Chat';
import { Text } from '@astryxdesign/core/Text';
import { DesktopTheme } from './theme.jsx';

let layout, composer, transcript, translate;
export function initializeChat(t) {
  translate = t;
  layout = createRoot(document.getElementById("chat"));
  renderShell();
}
export function setComposer(node, t) {
  composer = node;
  translate = t;
  renderShell();
}
export function setTranscript(node) {
  transcript = node;
  renderShell();
}

function renderShell() {
  const t = translate;
  flushSync(() => layout.render(<DesktopTheme t={t}><ChatLayout id="transcript" density="spacious" className="local-chat-layout" composer={
    <div id="composer-area">
      <div id="approval" className="approval" hidden /><div id="receipt" className="notice receipt" hidden />
      <form id="composer">{composer}</form><div id="task-examples" className="local-examples" hidden />
      <p id="composer-hint" className="composer-hint" />
    </div>
  }>
    <div id="welcome"><Text as="h1" type="display-2" data-t="welcome">{t('welcome')}</Text>
      <p id="welcome-hint" data-t="welcomeHint" /><div id="welcome-actions" /></div>
    <div id="messages" aria-live="off">{transcript}</div>
  </ChatLayout></DesktopTheme>));
}
