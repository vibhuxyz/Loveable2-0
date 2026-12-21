import { Authentication, Database, Functions, Metrics, Realtime, Storage } from "./Examples";

export const PLATFORM_FEATURES = [
  { name: "Authentication", preview: Authentication, copy: "Manage sign-ins and permissions." },
  { name: "Databases", preview: Database, copy: "Store and validate app data." },
  { name: "Storage", preview: Storage, copy: "Upload files and optimize images." },
  { name: "Functions", preview: Functions, copy: "Run jobs and handle webhooks." },
  { name: "Realtime", preview: Realtime, copy: "Keep conversations and notifications in sync." },
  { name: "Observability", preview: Metrics, copy: "Track performance and investigate errors." },
] as const;
