const HYDRATION_MESSAGE = /hydrat(?:ion|ed|ing)|did not match\. server|text content does not match server-rendered html|Minified React error #(?:418|423|425)\b|react\.dev\/errors\/(?:418|423|425)\b/i;

export function isHydrationMismatch(message: string): boolean {
  return HYDRATION_MESSAGE.test(message);
}
