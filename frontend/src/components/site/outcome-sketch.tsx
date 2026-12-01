"use client";

import { useState } from "react";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { T, useT } from "@/components/i18n";
import { ProductGlyph } from "../product-glyph";

export function OutcomeSketch() {
  const t = useT();
  const [kind, setKind] = useState("web");
  return <fieldset className="site-outcome-sketch">
    <legend><T>{"成果示例"}</T></legend>
    <RadioList orientation="horizontal" isLabelHidden label={t("成果示例")} value={kind} onChange={setKind}>
      <RadioListItem value="web" label={t("网页")} />
      <RadioListItem value="document" label={t("文档")} />
      <RadioListItem value="code" label={t("代码")} />
    </RadioList>
    <div className="site-outcome-sample" data-kind="web">
      <div className="site-outcome-file"><ProductGlyph kind="web" size={16} /><code>index.html</code></div>
      <div className="site-sample-web"><span>Lester</span><strong><T>{"让灵感"}</T>{" "}<T>{"落地。"}</T></strong><div className="site-sample-lines" aria-hidden="true"><i /><i /></div></div>
    </div>
    <div className="site-outcome-sample" data-kind="document">
      <div className="site-outcome-file"><ProductGlyph kind="document" size={16} /><code>brief.md</code></div>
      <div className="site-sample-document"><strong><T>{"产品需求报告"}</T></strong><span><T>{"一、项目背景"}</T></span><span><T>{"二、核心需求"}</T></span></div>
    </div>
    <div className="site-outcome-sample" data-kind="code">
      <div className="site-outcome-file"><ProductGlyph kind="code" size={16} /><code>main.py</code></div>
      <CodeBlock className="site-sample-code" code={'def summarize(rows):\n    return {"total": len(rows)}'} language="python" width="100%" hasLanguageLabel={false} hasCopyButton={false} />
    </div>
  </fieldset>;
}
