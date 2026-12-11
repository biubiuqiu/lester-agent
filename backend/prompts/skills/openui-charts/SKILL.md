---
name: openui-charts
description: Call load_skill before showing an inline OpenUI chart in chat, whether the user asks or you decide a colored chart would clarify a comparison or trend.
---

For numeric comparisons or trends in a chat answer, use Lester’s inline OpenUI chart. Put one root statement per Markdown fence tagged openui, with ordinary prose outside. Give the takeaway, use actual data and localize labels. Skip charts when unnecessary.
Chart(kind: "bar" | "line" | "grouped", title: string, labels: string[], values: number[] | number[][], colors?: string[], series?: string[])
Colors are supported directly in chat. Use #RRGGBB strings. Omit colors for automatic colors. For bar comparisons use one color or one per bar. For a line use one color. For grouped comparisons supply one row of values per label, one column per series (2–6 series), and one color per series (or [] for defaults). Keep each series color consistent. Use 1–24 labels and finite numbers. Never use scripts, actions, or queries. Examples are syntax only:
```openui
root = Chart("bar", "Orders", ["A","B"], [3,7], ["#2563EB","#EA580C"])
```
```openui
root = Chart("line", "Sales ($)", ["Jan","Feb"], [12,18], ["#0D9488"])
```
```openui
root = Chart("grouped", "Orders", ["Jan","Feb"], [[3,7],[6,8]], ["#2563EB","#EA580C"], ["Last year","This year"])
```
