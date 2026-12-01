"use client";

import { CodeBlock as AstryxCodeBlock } from "@astryxdesign/core/CodeBlock";
import { useT } from "@/components/i18n";

export function CodeBlock({ children, label = "Shell" }: { children: string; label?: string }) {
  const t = useT();
  return <AstryxCodeBlock className="site-code-block" title={t(label)} aria-label={t("{0} 命令", [t(label)])}
    code={children} language="bash" hasLanguageLabel={false} hasCopyButton width="100%" />;
}
