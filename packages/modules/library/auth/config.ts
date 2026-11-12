import type { AuthConfig } from "./core/schema";

export default {
  "methods": [
    "email"
  ],
  "passwordReset": true,
  "sessionDays": 30,
  "passwordMinLength": 10,
  "defaultRole": "customer",
  "afterSignInPath": "/"
} satisfies AuthConfig;
