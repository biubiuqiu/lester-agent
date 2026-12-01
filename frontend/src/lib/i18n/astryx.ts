import type { Locale } from "@/lib/i18n";

export async function loadAstryxMessages(locale: Locale): Promise<Record<string, string>> {
  switch (locale) {
    case "zh-CN": return (await import("@astryxdesign/core/locales/zh-CN.generated.js")).default;
    case "ja": return (await import("@astryxdesign/core/locales/ja-JP.generated.js")).default;
    case "ko": return (await import("@astryxdesign/core/locales/ko-KR.generated.js")).default;
    case "fr": return (await import("@astryxdesign/core/locales/fr-FR.generated.js")).default;
    case "es": return (await import("@astryxdesign/core/locales/es-ES.generated.js")).default;
    case "en": return {};
  }
}
