export const APP_CONFIG_FILE = "src/app.config.ts";
export const THEME_CONFIG_FILE = "src/theme.config.ts";
export const HOME_PAGE_CONFIG_FILE = "src/page-configs/home.page.ts";

export const SCAFFOLD_MODULE_OWNS = ["src/page-configs/**", APP_CONFIG_FILE, THEME_CONFIG_FILE] as const;

export const MODULE_INSTALL_OWNS = [
  "src/modules/**",
  "src/app/(auth)/**",
  "src/app/api/auth/**",
  "src/app/403/**",
  "src/app/admin/**",
  "src/app/api/crud/**",
  "src/app/api/payments/**",
  "src/app/orders/**",
  "src/app/api/images/**",
  APP_CONFIG_FILE,
] as const;

export const MODULE_TASK_ENV_OWNS: Readonly<Record<string, readonly string[]>> = {
  auth: ["env:AUTH_SECRET"],
  payment: ["env:APPWRITE_API_URL", "env:APPWRITE_INTEGRATION_TOKEN", "env:RAZORPAY_WEBHOOK_SECRET"],
  media: ["env:APPWRITE_API_URL", "env:APPWRITE_INTEGRATION_TOKEN"],
  admin: [],
};

export const MODULE_TASK_TYPES: ReadonlySet<string> = new Set(Object.keys(MODULE_TASK_ENV_OWNS));
