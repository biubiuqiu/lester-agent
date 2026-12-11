import { parse } from "@openuidev/lang-core";
import { createMarkdownFenceTransform, createMarkdownPlugin, type MarkdownExtensionNode } from "@astryxdesign/core/Markdown/plugins";
import fields from "../lib/chart-fields.json";
import "./openui-chart.css";

const palette = ["#3973ce", "#db792c", "#12877e", "#9455b5", "#c34469", "#77872b"];
type ChartData = { kind: "bar" | "line" | "grouped"; title: string; labels: string[]; values: number[]; colors: string[]; series: string[] };
type ChartNode = MarkdownExtensionNode<"openui", "chart", ChartData, "block">;
const catalog = new Map([["Chart", { params: fields.map(field => ({ name: field.name, required: !field.isOptional })) }]]);

function validLabels(items: unknown): items is string[] {
  return Array.isArray(items) && items.every(label => typeof label === "string" && label.length <= 100 && label.trim());
}

function readChart(code: string): ChartData | null {
  // This surface accepts one literal chart. Never evaluate generated expressions or tools.
  if (code.length > 8192 || !/^\s*root\s*=\s*Chart\s*\(/.test(code) || !code.trimEnd().endsWith(")")) return null;
  try {
    const { root, meta } = parse(code, catalog);
    if (!root || root.typeName !== "Chart" || meta.incomplete || meta.errors.length || meta.statementCount !== 1) return null;
    const { kind, title, labels, values, series, colors } = root.props;
    if (kind !== "line" && kind !== "bar" && kind !== "grouped") return null;
    if (typeof title !== "string" || !title.trim() || title.length > 160) return null;
    if (!validLabels(labels) || !labels.length || labels.length > 24 || !Array.isArray(values) || labels.length !== values.length) return null;
    const groups = kind === "grouped" ? series : [];
    if (!validLabels(groups) || groups.length > 6) return null;
    if (kind === "grouped" && (groups.length < 2 || !values.every(row => Array.isArray(row) && row.length === groups.length))) return null;
    const numbers = kind === "grouped" ? values.flat() : values;
    if (!numbers.every(Number.isFinite)) return null;
    const custom = Array.isArray(colors) ? colors : [colors];
    const safeColors = custom.length && custom.every(color => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) ? custom : palette;
    return { kind, title, labels, values: numbers, colors: safeColors, series: groups };
  } catch { return null; }
}

function ChartFigure({ kind, title, labels, values, colors, series }: ChartData) {
  const columns = series.length || 1;
  const colorAt = (i: number) => colors[(series.length ? i % columns : i) % colors.length];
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
    {kind === "line" && <svg style={{ color: colors[0] }} viewBox="0 0 300 80" aria-hidden="true">
      <path d={`M4 ${y(0)} H296`} stroke="currentColor" opacity=".25" />
      <polyline points={scaled.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
      {scaled.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="currentColor" />)}
    </svg>}
    <dl>{values.map((value, i) => {
      const label = labels[Math.floor(i / columns)];
      return <div key={i} className={series.length && i && i % columns === 0 ? "openui-group-start" : undefined}>
        <dt>{series.length ? label + " · " + series[i % columns] : label}</dt>
        <dd>
          {kind !== "line" && <span className="openui-track" aria-hidden="true"><i style={{
            backgroundColor: colorAt(i),
            left: Math.min(baseline, level(scaled[i])) * 100 + "%",
            width: Math.abs(level(scaled[i]) - baseline) * 100 + "%",
          }} /></span>}
          {String(value)}
        </dd>
      </div>;
    })}</dl>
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
    toText: ({ data }) => [data.title, ...data.labels.map((label, i) => {
      const row = data.series.length ? data.series.map((name, j) => name + " " + data.values[i * data.series.length + j]).join(", ") : data.values[i];
      return `${label}: ${row}`;
    })].join("\n"),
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
