import { IMAGES_CONFIG_FILE, IMAGE_UPLOAD_PATH, ONE_PIXEL_PNG_BASE64 } from "../constants";
import type { CheckContext, SignedInUser } from "../context";
import { ImagesConfigShape, readModuleConfig } from "../support";
import { expectStatus, failed, passed, skipped, type CheckResult } from "../types";

const UPLOAD_NAME = "admin can upload an image";
const DENIED_NAME = "customers cannot upload images";

function pngForm(slot: string): FormData {
  const form = new FormData();
  form.set("file", new File([Buffer.from(ONE_PIXEL_PNG_BASE64, "base64")], "pixel.png", { type: "image/png" }));
  form.set("slot", slot);
  return form;
}

function imageUrl(json: unknown): string | undefined {
  if (typeof json !== "object" || json === null || !("image" in json)) return undefined;
  const { image } = json;
  return typeof image === "object" && image !== null && "url" in image && typeof image.url === "string" ? image.url : undefined;
}

export async function runImageChecks(context: CheckContext, admin: SignedInUser | undefined, customer: SignedInUser | undefined): Promise<CheckResult[]> {
  const config = await readModuleConfig(context.workspaceDir, IMAGES_CONFIG_FILE, ImagesConfigShape);
  const slot = Object.keys(config?.slots ?? {})[0];
  if (!slot) return [skipped(UPLOAD_NAME, "the built app has no image module or slot"), skipped(DENIED_NAME, "the built app has no image module or slot")];
  const results: CheckResult[] = [];
  if (customer) {
    const denied = await customer.session.request({ method: "POST", path: IMAGE_UPLOAD_PATH, form: pngForm(slot) });
    results.push(expectStatus(DENIED_NAME, denied.status, [403], denied.text));
  } else {
    results.push(skipped(DENIED_NAME, "no signed-in customer"));
  }
  if (!admin) return [...results, skipped(UPLOAD_NAME, "no admin session")];
  const uploaded = await admin.session.request({ method: "POST", path: IMAGE_UPLOAD_PATH, form: pngForm(slot) });
  const url = imageUrl(uploaded.json);
  results.push(uploaded.status === 201 && url ? passed(UPLOAD_NAME, url) : failed(UPLOAD_NAME, `status ${uploaded.status}: ${uploaded.text.slice(0, 240)}`));
  return results;
}
