export const ACTION_TIMEOUT_MS = 8_000;
export const NAVIGATION_TIMEOUT_MS = 20_000;
export const SETTLE_TIMEOUT_MS = 2_000;
export const NAVIGATION_ATTEMPTS = 2;
export const MAX_ACTIONS = 60;
export const MAX_ELEMENTS = 150;
export const MAX_HEADINGS = 12;
export const MAX_NAME_CHARS = 80;
export const MAX_VALUE_CHARS = 60;
export const MAX_PAGE_TEXT_CHARS = 6_000;
export const MAX_EVENTS = 200;
export const MAX_LOG_ENTRIES = 200;
export const MAX_SCREENSHOTS = 40;
export const MAX_TYPED_CHARS = 2_000;
export const MAX_LOG_VALUE_CHARS = 40;
export const DEFAULT_SCROLL_PX = 600;
export const MAX_SCROLL_PX = 5_000;
export const HEADED_SLOW_MO_MS = 150;
export const MAX_SLOW_MO_MS = 2_000;
export const DEFAULT_VIEWPORT = { width: 1280, height: 800 } as const;
export const REDACTED = "[redacted]";
export const REF_ATTRIBUTE = "data-aw-ref";
export const SNAPSHOT_LIMITS = {
  attribute: REF_ATTRIBUTE,
  maxElements: MAX_ELEMENTS,
  maxHeadings: MAX_HEADINGS,
  maxName: MAX_NAME_CHARS,
  maxValue: MAX_VALUE_CHARS,
} as const;
export const POST_INTERACTION_GRACE_MS = 150;
