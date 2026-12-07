import { T } from "@/components/i18n";
import { CodeXml, FileText, PanelsTopLeft } from "lucide-react";

const formats = [
  { kind: "web", label: "网页", icon: PanelsTopLeft },
  { kind: "document", label: "文档", icon: FileText },
  { kind: "code", label: "代码", icon: CodeXml },
] as const;

export function OutcomeSketch() {
  return (
    <fieldset className="site-outcome-sketch">
      <legend className="site-sr-only"><T>{"成果示例"}</T></legend>
      <div className="site-outcome-toolbar">
        <span aria-hidden="true"><T>{"成果示例"}</T></span>
        <div className="site-outcome-choices">
          {formats.map(({ kind, label, icon: Icon }) => (
            <label key={kind}>
              <input type="radio" name="outcome-format" value={kind} defaultChecked={kind === "web"} aria-controls={`sample-${kind}`} />
              <Icon size={15} aria-hidden="true" /><T>{label}</T>
            </label>
          ))}
        </div>
      </div>
      <div className="site-outcome-sample" id="sample-web" data-kind="web">
        <div className="site-outcome-file"><code>index.html</code></div>
        <div className="site-sample-web">
          <p className="site-sample-byline"><T>{"周末读书会"}</T></p>
          <strong><T>{"带一本没读完的书来。"}</T></strong>
          <p><T>{"从折角的那一页读起，聊聊你为什么停在那里。"}</T></p>
        </div>
      </div>
      <div className="site-outcome-sample" id="sample-document" data-kind="document">
        <div className="site-outcome-file"><code>brief.md</code></div>
        <div className="site-sample-document">
          <strong><T>{"产品需求报告"}</T></strong>
          <dl>
            <dt><T>{"活动目标"}</T></dt><dd><T>{"邀请读者带书参加周末读书会。"}</T></dd>
            <dt><T>{"报名表单"}</T></dt><dd><T>{"收集姓名、书名和想分享的一页。"}</T></dd>
          </dl>
        </div>
      </div>
      <div className="site-outcome-sample" id="sample-code" data-kind="code">
        <div className="site-outcome-file"><code>main.py</code></div>
        <pre className="site-sample-code"><code><b>def</b>{" summarize(rows):\n    "}<b>return</b>{' {\n        "readers": len(rows),\n        "books": len({r["book"] for r in rows}),\n    }'}</code></pre>
      </div>
    </fieldset>
  );
}
