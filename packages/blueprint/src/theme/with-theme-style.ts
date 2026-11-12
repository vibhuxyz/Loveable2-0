const THEME_STYLE_IMPORTS = [
  'import { ThemeStyle } from "@/components/patterns/page/theme-style";',
  'import theme from "@/theme.config";',
].join("\n");
const THEME_STYLE_ELEMENT = "<ThemeStyle theme={theme} />";
const BODY_OPEN_TAG = /<body\b[^>]*>/;
const IMPORT_STATEMENT = /^import\b[^;]*;[ \t]*$/gm;
const BODY_CHILD_INDENT = "        ";

export type LayoutEdit =
  | { ok: true; source: string }
  | { ok: false; reason: string };

function endOfLastImport(source: string): number | undefined {
  const matches = [...source.matchAll(IMPORT_STATEMENT)];
  const last = matches[matches.length - 1];
  return last ? last.index + last[0].length : undefined;
}

export function withThemeStyle(source: string): LayoutEdit {
  if (source.includes("<ThemeStyle")) return { ok: true, source };
  const body = BODY_OPEN_TAG.exec(source);
  if (!body) return { ok: false, reason: "has no <body> tag" };
  const importEnd = endOfLastImport(source);
  if (importEnd === undefined || importEnd > body.index) return { ok: false, reason: "has no import statement before <body>" };
  const bodyEnd = body.index + body[0].length;
  return {
    ok: true,
    source: `${source.slice(0, importEnd)}\n${THEME_STYLE_IMPORTS}${source.slice(importEnd, bodyEnd)}\n${BODY_CHILD_INDENT}${THEME_STYLE_ELEMENT}${source.slice(bodyEnd)}`,
  };
}
