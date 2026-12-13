import type { Deliverable, FileEntry } from "./api";

const supportDirectories = new Set(["agent-resources", "node_modules", "vendor", "venv", "__pycache__"]);
const supportDocuments = /^(readme(?:[.-].*)?|changelog|license|agents|claude|skill)\.md$/i;

// This is a file-type view of the live inventory, not a claim of task success.
export function deliverableKind(file: FileEntry): "html" | "markdown" | null {
  const segments = file.path.split("/");
  if (file.is_dir || segments.some((part) => part.startsWith(".") || supportDirectories.has(part)) || supportDocuments.test(file.name)) return null;
  if (/\.html?$/i.test(file.name)) return "html";
  if (/\.md$/i.test(file.name)) return "markdown";
  return null;
}

export function conversationDeliverables(files: FileEntry[]): FileEntry[] {
  return files.filter((file) => deliverableKind(file) !== null).toSorted((a, b) => b.modified_at.localeCompare(a.modified_at) || a.path.localeCompare(b.path));
}

type DeliveryAnchor =
  | { id: string; kind: "message"; message: { id: string; role: string; run_id?: string } }
  | { id: string; kind: "run"; events: { run_id: string; type: string; payload: Record<string, unknown> }[] };

// Visible timeline order already accounts for adjustments and folded tool messages.
// The run is a temporary anchor until its durable assistant reply arrives.
export function timelineDeliveries(items: DeliveryAnchor[], records: Deliverable[], conversationId: string) {
  const groups = new Map<string, Deliverable[]>();
  if (!records.length) return groups;
  const runs = new Map<string, string>(), replies = new Map<string, string>();
  const messageRuns = new Map<string, string>();
  for (const item of items) {
    if (item.kind !== "run") continue;
    for (const event of item.events) {
      runs.set(event.run_id, item.id);
      if (event.type === "MODEL_COMPLETED" && typeof event.payload.message_id === "string") {
        messageRuns.set(event.payload.message_id, event.run_id);
      }
    }
  }
  for (const item of items) {
    if (item.kind !== "message" || item.message.role !== "assistant") continue;
    const run = item.message.run_id || messageRuns.get(item.message.id);
    if (run) replies.set(run, item.id);
  }
  // The registry is newest first and upserts by conversation + entry path.
  const seen = new Set<string>();
  for (const record of records) {
    if (record.conversation_id !== conversationId || !record.run_id || seen.has(record.entry_path)) continue;
    seen.add(record.entry_path);
    const anchor = replies.get(record.run_id) ?? runs.get(record.run_id);
    if (!anchor) continue;
    const files = groups.get(anchor) ?? [];
    files.push(record);
    groups.set(anchor, files);
  }
  return groups;
}
