import { readFileSync, writeFileSync } from "node:fs";
import { buildSignature, parse } from "@openuidev/lang-core";

const fields = JSON.parse(readFileSync(new URL("../src/lib/chart-fields.json", import.meta.url), "utf8"));
const output = new URL("../../backend/prompts/skills/openui-charts/SKILL.md", import.meta.url);
const examples = [
  'root = Chart("bar", "Orders", ["A","B"], [3,7], ["#2563EB","#EA580C"])',
  'root = Chart("line", "Sales ($)", ["Jan","Feb"], [12,18], ["#0D9488"])',
  'root = Chart("grouped", "Orders", ["Jan","Feb"], [[3,7],[6,8]], ["#2563EB","#EA580C"], ["Last year","This year"])',
];
const catalog = new Map([["Chart", { params: fields.map(field => ({ name: field.name, required: !field.isOptional })) }]]);
for (const example of examples) {
  const { root, meta } = parse(example, catalog);
  if (!root || meta.errors.length || !root.props.colors) throw new Error(example);
}
const prompt = [
  "---",
  "name: openui-charts",
  "description: Call load_skill before showing an inline OpenUI chart in chat, whether the user asks or you decide a colored chart would clarify a comparison or trend.",
  "---",
  "",
  "For numeric comparisons or trends in a chat answer, use Lester’s inline OpenUI chart. Put one root statement per Markdown fence tagged openui, with ordinary prose outside. Give the takeaway, use actual data and localize labels. Skip charts when unnecessary.",
  buildSignature("Chart", fields),
  "Colors are supported directly in chat. Use #RRGGBB strings. Omit colors for automatic colors. For bar comparisons use one color or one per bar. For a line use one color. For grouped comparisons supply one row of values per label, one column per series (2–6 series), and one color per series (or [] for defaults). Keep each series color consistent. Use 1–24 labels and finite numbers. Never use scripts, actions, or queries. Examples are syntax only:",
  ...examples.map(example => ["```openui", example, "```"].join("\n")),
].join("\n") + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== prompt) throw new Error("Regenerate with node scripts/chart-prompt.mjs");
} else writeFileSync(output, prompt);
