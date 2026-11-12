const HOOKS_TYPE_NAME_PATTERN = /^[A-Z][A-Za-z0-9]*Hooks$/;

export function renderExtendStub(hooksTypeName: string): string {
  if (!HOOKS_TYPE_NAME_PATTERN.test(hooksTypeName)) {
    throw new Error(`Hooks type name "${hooksTypeName}" must look like PaymentsHooks`);
  }
  return `import type { ${hooksTypeName} } from "./core/hooks";\n\nexport const hooks = {} satisfies Partial<${hooksTypeName}>;\n`;
}
