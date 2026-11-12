import type { ModuleDefinition } from "../../src/definition";
import { ImagesConfigSchema } from "./core/schema";

export const imagesDefinition: ModuleDefinition = {
  manifest: {
    id: "images",
    version: "1.0.1",
    title: "Image management",
    requires: ["auth", "rbac"],
    provides: {
      models: ["ImageAsset"],
      routes: ["/api/images", "/api/images/upload", "/api/images/[id]", "/admin/images"],
      components: ["AppImage", "ImageUploader", "ImageGallery"],
      envVars: ["APPWRITE_API_URL", "APPWRITE_INTEGRATION_TOKEN"],
      tests: ["images.test.ts"],
    },
    hooks: ["onImageUploaded"],
  },
  settingsSchema: ImagesConfigSchema,
  hooksTypeName: "ImagesHooks",
  dependencies: {},
};
