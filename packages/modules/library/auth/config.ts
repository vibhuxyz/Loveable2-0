import type { AuthConfig } from "./core/schema";

export default {
  "methods": [
    "email"
  ],
  "passwordReset": true,
  "sessionDays": 30,
  "passwordMinLength": 10,
  "defaultRole": "customer",
  "afterSignInPath": "/",
  "appearance": {
    "layout": "centered",
    "brandName": "Your site",
    "headline": "Welcome back",
    "tagline": "Sign in to pick up where you left off.",
    "imageAlt": ""
  }
} satisfies AuthConfig;
