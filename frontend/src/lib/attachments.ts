export const maxAttachmentBytes = 25 << 20;
export function appendAttachments(current: File[], incoming: File[], missing: string[] = []) {
  const files = [...current], oversized: string[] = [], duplicates: string[] = [];
  const missingFiles = [...missing];
  for (const file of incoming) {
    if (file.size > maxAttachmentBytes) { oversized.push(file.name); continue; }
    if (files.some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified && item.type === file.type)) { duplicates.push(file.name); continue; }
    files.push(file);
    // A reload only preserves names. Resolve one entry per accepted file.
    const index = missingFiles.indexOf(file.name);
    if (index >= 0) missingFiles.splice(index, 1);
  }
  return { files, oversized, duplicates, missingFiles };
}

export function attachmentSize(size: number) {
  return size < 1024 ? `${size} B` : size < (1 << 20) ? `${(size / 1024).toFixed(1)} KiB` : `${(size / (1 << 20)).toFixed(1)} MiB`;
}
