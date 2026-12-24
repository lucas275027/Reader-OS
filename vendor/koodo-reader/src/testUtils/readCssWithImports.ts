import fs from "fs";
import path from "path";

export function readCssWithImports(entryPath: string, seen = new Set<string>()): string {
  const absolutePath = path.resolve(entryPath);
  if (seen.has(absolutePath)) return "";
  seen.add(absolutePath);

  const css = fs.readFileSync(absolutePath, "utf8");
  return css.replace(/@import\s+["']([^"']+)["']\s*;?/g, (_match, importPath: string) => {
    if (!importPath.startsWith(".")) return _match;
    return readCssWithImports(path.resolve(path.dirname(absolutePath), importPath), seen);
  });
}
