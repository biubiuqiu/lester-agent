import { fileKind } from "@/lib/file-kind";
import { ProductGlyph } from "./product-glyph";

export function FileGlyph({ file, open = false, size = 16 }: {
  file: { name: string; is_dir?: boolean }; open?: boolean; size?: number;
}) {
  const kind = file.is_dir ? "folder" : fileKind(file.name);
  return <ProductGlyph kind={kind} open={open} size={size} className={`file-kind ${kind}`} />;
}
