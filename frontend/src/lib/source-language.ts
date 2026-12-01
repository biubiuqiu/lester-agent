import { java } from "@astryxdesign/core/CodeBlock/languages/java";
import { ruby } from "@astryxdesign/core/CodeBlock/languages/ruby";
import { toml } from "@astryxdesign/core/CodeBlock/languages/toml";

const grammarByExtension = new Map<string, string | typeof java>([
  ["java", java], ["rb", ruby], ["toml", toml], ["htm", "html"], ["mjs", "js"], ["cjs", "js"],
]);

export function sourceLanguage(fileName: string) {
  const extension = /\.([^.\/]+)$/.exec(fileName)?.[1].toLowerCase() ?? "plaintext";
  return grammarByExtension.get(extension) ?? extension;
}
