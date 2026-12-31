export const textExtensions = new Set([
  "c", "cc", "conf", "cpp", "css", "csv", "env", "go", "h", "hpp", "ini", "java", "js", "jsx",
  "json", "log", "md", "mjs", "php", "properties", "py", "rb", "rs", "scss", "sh", "sql", "svg",
  "toml", "ts", "tsx", "txt", "xml", "yaml", "yml",
]);
export const imageExtensions = new Set(["avif", "bmp", "gif", "ico", "jpeg", "jpg", "png", "webp"]);
const codeExtensions = new Set(["c", "cc", "cpp", "css", "go", "h", "hpp", "java", "js", "jsx", "mjs", "php", "py", "rb", "rs", "scss", "sh", "sql", "ts", "tsx"]);

export function fileExtension(path: string) {
  const name = path.split("/").at(-1) || "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

// Artwork is independent from preview support. Only the viewer decides how to open a file.
const fileFormats = {
  spreadsheet: ["csv", "tsv", "xls", "xlsx", "xlsm", "xlsb", "ods", "numbers"],
  markdown: ["md", "markdown", "mdx", "mdown", "mkd"],
  pdf: ["pdf"],
  slides: ["ppt", "pptx", "pptm", "odp", "key"],
  archive: ["zip", "rar", "7z", "gz", "tgz", "bz2", "xz", "tar", "zst", "tbz2", "txz"],
  audio: ["mp3", "wav", "flac", "aac", "m4a", "ogg", "opus", "aiff", "mid", "midi"],
  video: ["mp4", "mov", "webm", "m4v", "avi", "mkv", "mpeg", "mpg"],
  database: ["db", "sqlite", "sqlite3", "duckdb"],
  config: ["ini", "toml", "yaml", "yml", "conf", "cfg", "properties"],
  word: ["doc", "docx", "docm", "odt", "rtf", "pages"],
  vector: ["svg", "svgz", "eps", "ai"],
  typeface: ["ttf", "otf", "woff", "woff2", "eot", "ttc"],
  json: ["json", "jsonl", "ndjson", "geojson", "jsonc"],
  web: ["html", "htm"],
  image: ["heic", "heif", "tif", "tiff"],
  code: ["cjs", "cs", "dart", "kt", "kts", "lua", "pl", "r", "scala", "svelte", "swift", "vue", "xml", "zsh"],
} as const;
type Format = keyof typeof fileFormats;
const formatByExtension = new Map<string, Format>();
for (const format of Object.keys(fileFormats) as Format[]) {
  for (const extension of fileFormats[format]) formatByExtension.set(extension, format);
}

export function fileKind(name: string) {
  const extension = fileExtension(name);
  if (imageExtensions.has(extension)) return "image";
  if (codeExtensions.has(extension)) return "code";
  return formatByExtension.get(extension) ?? "document";
}
