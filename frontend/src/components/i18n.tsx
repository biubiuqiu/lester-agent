"use client";

import { ContentButton } from "@/components/action-button";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { loadMessages, localeCookie, localeNames, locales, translator, type Locale, type Messages } from "@/lib/i18n";
import { loadAstryxMessages } from "@/lib/i18n/astryx";
import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@astryxdesign/core/DropdownMenu";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LanguageFlag } from "./language-flag";

type I18nValue = { hasMessage: (key: string) => boolean; locale: Locale; t: ReturnType<typeof translator>; changeLanguage: (locale: Locale) => Promise<void>; pending: boolean; error: boolean };
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale: initialLocale, messages: initialMessages, astryxMessages, children }: { locale: Locale; messages: Messages; astryxMessages: Record<string, string>; children: ReactNode }) {
  const router = useRouter();
  const [language, setLanguage] = useState({ locale: initialLocale, messages: initialMessages, astryx: astryxMessages });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const changing = useRef(false);
  const t = useMemo(() => translator(language.messages), [language.messages]);
  const userLabel = t("用户");
  const chatLabels = useMemo(() => ({
    [language.locale]: {
      "@astryx.chatMessage.messageFrom": `{sender, select, user {${userLabel}} other {Lester}}`,
      "@astryx.codeBlock.copyCode": t("复制代码"),
      "@astryx.chatLayout.newMessages": t("有新内容 · 回到底部"),
      "@astryx.chatLayoutScrollButton.scrollToBottom": t("有新内容 · 回到底部"),
      "@astryx.chatToolCalls.status.running": t("进行中"),
      "@astryx.chatToolCalls.status.complete": t("已完成"),
      "@astryx.chatToolCalls.status.error": t("执行失败"),
    },
  }), [language.locale, t, userLabel]);
  useEffect(() => { document.documentElement.lang = language.locale; }, [language.locale]);
  const changeLanguage = useCallback(async (locale: Locale) => {
    if (changing.current || locale === language.locale) return;
    changing.current = true; setPending(true); setError(false);
    try {
      const [messages, astryx] = await Promise.all([loadMessages(locale), loadAstryxMessages(locale)]);
      document.cookie = `${localeCookie}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      setLanguage({ locale, messages, astryx });
      router.refresh();
    } catch { setError(true); }
    finally { changing.current = false; setPending(false); }
  }, [language.locale, router]);
  const value = useMemo(() => ({ locale: language.locale, hasMessage: (key: string) => Object.hasOwn(language.messages, key), t, changeLanguage, pending, error }), [language, t, changeLanguage, pending, error]);
  return <I18nContext.Provider value={value}>
    <InternationalizationProvider locale={language.locale} overrides={chatLabels} messages={{ [language.locale]: language.astryx }}>
      <Theme theme={neutralTheme} mode="light">{children}</Theme>
    </InternationalizationProvider>
  </I18nContext.Provider>;
}
export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("I18nProvider is required");
  return value;
}
export function useT() { return useI18n().t; }
/** Translate interface copy only. User messages, file bytes and editable values stay untouched. */
export function T({ children }: { children: string }) { const t = useT(); return t(children); }
export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { locale, t, changeLanguage, pending, error } = useI18n();
  const name = t("界面语言");
  return <div className={`language-control${compact ? " compact" : ""}`}>
    <DropdownMenu alignment="end" menuWidth={208} renderTrigger={trigger =>
      <ContentButton {...trigger} type="button" className="language-trigger" aria-label={`${name} · ${localeNames[locale]}`} title={name} disabled={pending}>
        <LanguageFlag locale={locale} />
        <span className="language-trigger-name" lang={locale}>{localeNames[locale]}</span>
        <span className="language-trigger-code" aria-hidden="true">{locale === "zh-CN" ? "ZH" : locale.toUpperCase()}</span>
        <ChevronDown size={13} aria-hidden="true" />
      </ContentButton>
    }>
      <DropdownMenuRadioGroup label={name} value={locale} onChange={value => {
        const next = locales.find(item => item === value);
        if (next) void changeLanguage(next);
      }}>
        {locales.map(value => <DropdownMenuRadioItem key={value} value={value}
          label={<span lang={value}>{localeNames[value]}</span>} icon={<LanguageFlag locale={value} />} isDisabled={pending} />)}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
    {error ? <span role="alert">{t("语言加载失败，请重试")}</span> : null}
  </div>;
}
