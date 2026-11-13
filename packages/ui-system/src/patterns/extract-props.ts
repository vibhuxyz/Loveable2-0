import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const TRAILING_SEPARATOR = /[;,]\s*$/;

function propsInterface(source: ts.SourceFile, exportName: string): ts.InterfaceDeclaration | undefined {
  const wanted = `${exportName}Props`;
  return source.statements.find(
    (statement): statement is ts.InterfaceDeclaration => ts.isInterfaceDeclaration(statement) && statement.name.text === wanted,
  );
}

function flatten(text: string): string {
  return text.replace(/\s+/g, " ").replace(TRAILING_SEPARATOR, "").trim();
}

export function extractPropsSummary(sourceText: string, exportName: string): string | null {
  const source = ts.createSourceFile(`${exportName}.tsx`, sourceText, ts.ScriptTarget.ES2023, true, ts.ScriptKind.TSX);
  const declaration = propsInterface(source, exportName);
  if (!declaration) return null;
  return `{ ${declaration.members.map((member) => flatten(member.getText(source))).join("; ")} }`;
}

function exportedFunction(source: ts.SourceFile, exportName: string): ts.FunctionDeclaration | undefined {
  return source.statements.find(
    (statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === exportName,
  );
}

function loadProgram(tsconfigPath: string): ts.Program {
  const loaded = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  if (loaded.error) throw new Error(`Cannot read ${tsconfigPath}: ${ts.flattenDiagnosticMessageText(loaded.error.messageText, " ")}`);
  const parsed = ts.parseJsonConfigFileContent(loaded.config, ts.sys, path.dirname(tsconfigPath));
  return ts.createProgram(parsed.fileNames, parsed.options);
}

export function extractResolvedPropsSummary(options: { tsconfigPath: string; file: string; exportName: string }): string | null {
  const program = loadProgram(options.tsconfigPath);
  const source = program.getSourceFile(options.file);
  const parameter = source ? exportedFunction(source, options.exportName)?.parameters[0] : undefined;
  if (!parameter) return null;
  const checker = program.getTypeChecker();
  return flatten(checker.typeToString(checker.getTypeAtLocation(parameter), undefined, ts.TypeFormatFlags.NoTruncation));
}

export function patternPropsSummary(options: { patternsDir: string; file: string; exportName: string }): string | null {
  const file = path.join(options.patternsDir, options.file);
  return (
    extractPropsSummary(readFileSync(file, "utf8"), options.exportName) ??
    extractResolvedPropsSummary({ tsconfigPath: path.join(options.patternsDir, "tsconfig.json"), file, exportName: options.exportName })
  );
}
