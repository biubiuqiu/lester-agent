import { parse } from "@openuidev/lang-core";
import { createMarkdownFenceTransform, createMarkdownPlugin, type MarkdownExtensionNode } from "@astryxdesign/core/Markdown/plugins";
import "./openui-chart.css";

type ChartData = { kind: "bar" | "line"; title: string; labels: string[]; values: number[] };
type ChartNode = MarkdownExtensionNode<"openui", "chart", ChartData, "block">;
const catalog = new Map([["Chart", { params: ["kind", "title", "labels", "values"].map(name => ({ name, required: true })) }]]);

function readChart(code: string): ChartData | null {
  // This surface accepts one literal chart. Never evaluate generated expressions or tools.
  if (code.length > 8192 || !/^\s*root\s*=\s*Chart\s*\(/.test(code) || !code.trimEnd().endsWith(")")) return null;
  try {
    const { root, meta } = parse(code, catalog);
    if (!root || root.typeName !== "Chart" || meta.incomplete || meta.errors.length || meta.statementCount !== 1) return null;
    const { kind, title, labels, values } = root.props;
    if ((kind !== "line" && kind !== "bar") || typeof title !== "string" || !title.trim() || title.length > 160 ||
      !Array.isArray(labels) || !Array.isArray(values) || !labels.length || labels.length > 24 || labels.length !== values.length ||
      !labels.every(label => typeof label === "string" && label.length <= 100 && label.trim()) ||
      !values.every(value => typeof value === "number" && Number.isFinite(value))) return null;
    return { kind, title, labels, values };
  } catch { return null; }
}

function ChartFigure({ kind, title, labels, values }: ChartData) {
  const magnitude = Math.max(...values.map(Math.abs)) || 1;
  const scaled = values.map(value => value / magnitude);
  const min = Math.min(0, ...scaled);
  const range = Math.max(0, ...scaled) - min || 1;
  const level = (value: number) => (value - min) / range;
  const baseline = level(0);
  const x = (index: number) => 4 + index * 292 / Math.max(1, values.length - 1);
  const y = (value: number) => 76 - level(value) * 72;
  return <figure className="openui-chart">
    <figcaption>{title}</figcaption>
    {kind === "line" && <svg viewBox="0 0 300 80" aria-hidden="true">
      <path d={`M4 ${y(0)} H296`} stroke="currentColor" opacity=".25" />
      <polyline points={scaled.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
      {scaled.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="currentColor" />)}
    </svg>}
    <dl>{labels.map((label, i) => <div key={i}>
      <dt>{label}</dt><dd>{kind === "bar" && <span className="openui-track" aria-hidden="true"><i style={{
        left: Math.min(baseline, level(scaled[i])) * 100 + "%", width: Math.abs(level(scaled[i]) - baseline) * 100 + "%",
      }} /></span>}{String(values[i])}</dd>
    </div>)}</dl>
  </figure>;
}

const chartPlugin = createMarkdownPlugin<"openui", ChartNode>({
  name: "openui", apiVersion: 1,
  transform: createMarkdownFenceTransform({
    languages: ["openui"],
    createNode: ({ code }) => {
      const data = readChart(code);
      return data ? { type: "extension", display: "block", plugin: "openui", name: "chart", data } : null;
    },
  }),
  renderers: { chart: {
    render: ({ node }) => <ChartFigure {...node.data} />,
    toText: ({ data }) => [data.title, ...data.labels.map((label, i) => `${label}: ${data.values[i]}`)].join("\n"),
  } },
});

// While tokens arrive, suppress an unfinished chart declaration. Once the
// message settles, the normal Markdown code fallback preserves malformed input.
type PendingNode = MarkdownExtensionNode<"openui-pending", "pending", Record<string, never>, "block">;
const pendingPlugin = createMarkdownPlugin<"openui-pending", PendingNode>({
  name: "openui-pending", apiVersion: 1,
  transform: createMarkdownFenceTransform({
    languages: ["openui"],
    createNode: () => ({ type: "extension", display: "block", plugin: "openui-pending", name: "pending", data: {} }),
  }),
  renderers: { pending: { render: () => <span hidden />, toText: () => "" } },
});

export const chartPlugins = [chartPlugin] as const;
export const streamingChartPlugins = [chartPlugin, pendingPlugin] as const;
