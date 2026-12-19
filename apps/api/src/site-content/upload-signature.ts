import { createHash } from "node:crypto";
import type { UploadSignature } from "@repo/contracts";

const SITE_UPLOAD_FOLDER = "appwright/site";

export function signSiteUpload(options: {
  readonly cloudName: string;
  readonly apiKey: string;
  readonly apiSecret: string;
  readonly nowSeconds: number;
}): UploadSignature {
  const { cloudName, apiKey, apiSecret, nowSeconds } = options;
  const toSign = `folder=${SITE_UPLOAD_FOLDER}&timestamp=${nowSeconds}${apiSecret}`;
  const signature = createHash("sha1").update(toSign).digest("hex");
  return { cloudName, apiKey, timestamp: nowSeconds, folder: SITE_UPLOAD_FOLDER, signature };
}
