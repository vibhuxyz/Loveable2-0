export const APP_READY_TIMEOUT_MS = 180_000;
export const APP_READY_POLL_MS = 3_000;
export const CHECK_REQUEST_TIMEOUT_MS = 60_000;
export const SIGN_UP_PATH = "/api/auth/sign-up";
export const SIGN_IN_PATH = "/api/auth/sign-in";
export const ME_PATH = "/api/auth/me";
export const CRUD_PATH = "/api/crud";
export const IMAGE_UPLOAD_PATH = "/api/images/upload";
export const AUTH_PAGES = ["/sign-in", "/sign-up"] as const;
export const ADMIN_ROLE = "admin";
export const CRUD_CONFIG_FILE = "src/modules/crud/config.ts";
export const IMAGES_CONFIG_FILE = "src/modules/images/config.ts";
export const AUTH_CONFIG_FILE = "src/modules/auth/config.ts";
export const WRONG_PASSWORD = "definitely-not-the-password";
export const ERROR_PAGE_MARKERS = ["Application error", "Internal Server Error", "Unhandled Runtime Error"] as const;
export const ONE_PIXEL_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==";
