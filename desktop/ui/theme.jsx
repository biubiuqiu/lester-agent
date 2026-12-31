import esES from '@astryxdesign/core/locales/es-ES.generated.js';
import frFR from '@astryxdesign/core/locales/fr-FR.generated.js';
import koKR from '@astryxdesign/core/locales/ko-KR.generated.js';
import jaJP from '@astryxdesign/core/locales/ja-JP.generated.js';
import zhCN from '@astryxdesign/core/locales/zh-CN.generated.js';
import { Theme } from '@astryxdesign/core/theme';
import { lesterTheme } from '../../frontend/src/components/action-icons/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';

const messages = { "zh-CN": zhCN, es: esES, fr: frFR, ja: jaJP, ko: koKR };

export function DesktopTheme({ children, t, locale = document.documentElement.lang || 'en' }) {
  const overrides = { [locale]: { '@astryx.chatMessage.messageFrom': `{sender, select, user {${t('you')}} other {Lester}}` } };
  return <InternationalizationProvider locale={locale} overrides={overrides} messages={messages}>
    <Theme theme={lesterTheme} mode="light">{children}</Theme>
  </InternationalizationProvider>;
}
