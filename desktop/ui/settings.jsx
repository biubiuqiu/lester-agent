import { Dialog } from '@astryxdesign/core/Dialog';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { DesktopTheme } from './theme.jsx';

function SettingsContent() {
  return <div className="desktop-settings-content">
    <div className="dialog-heading"><h2 id="settings-title" data-t="settings"></h2><span className="action-slot" id="close-settings-action"></span></div>
    <div className="settings-layout">
      <nav className="settings-nav" role="tablist" aria-orientation="vertical" data-aria="settings" aria-label="Settings" id="settings-tabs"></nav>
      <div className="settings-content">
        <div className="settings-scroll">
          <section id="settings-general" role="tabpanel" aria-labelledby="settings-tab-general">
            <h3 data-t="general"></h3>
            <div id="language-control"></div>
            <p id="storage-status" className="field-hint storage-status"></p>
          </section>
          <section id="settings-models" role="tabpanel" aria-labelledby="settings-tab-models" hidden>
            <div className="section-heading"><h3 data-t="models"></h3><div id="add-model-action" className="action-slot"></div></div>
            <div id="model-list"></div>
            <form id="model-form" hidden>
              <input name="id" type="hidden" />
              <div id="model-fields"></div>
              <div className="form-actions" id="model-actions"></div>
            </form>
            <p className="field-hint" data-t="modelHint"></p>
          </section>
          <section id="settings-cloud" role="tabpanel" aria-labelledby="settings-tab-cloud" hidden>
            <h3 data-t="cloud"></h3><p className="field-hint" data-t="serverHint"></p>
            <form id="cloud-form"><div id="cloud-origin-field"></div><div id="save-server-action" className="action-slot"></div></form>
            <div id="cloud-status" className="cloud-status"></div><div className="form-actions" id="cloud-actions"></div>
          </section>
        </div>
        <div id="settings-error" className="settings-error" hidden />
      </div>
    </div>
  </div>;
}

let root, translate, requestClose;

export function initializeSettings(t, onClose) {
  root = createRoot(document.getElementById('settings-root'));
  translate = t;
  requestClose = onClose;
  showSettings(false);
}

export function showSettings(open) {
  flushSync(() => root.render(
    <DesktopTheme t={translate}>
      <Dialog id="settings" isOpen={open} purpose="form" padding={0}
        aria-labelledby="settings-title" width="min(800px, calc(100vw - 32px))" maxHeight="calc(100dvh - 48px)"
        onOpenChange={visible => { if (!visible) requestClose(); }}>
        <SettingsContent />
      </Dialog>
    </DesktopTheme>
  ));
}
