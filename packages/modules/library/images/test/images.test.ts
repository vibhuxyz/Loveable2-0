import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { useTestDatabase } from "../../test-support/db";
import { MOCK_TOKEN, startMockGateway, type MockGateway } from "../../test-support/mock-gateway";
import { cookieFrom, jsonRequest, ORIGIN } from "../../auth/test/helpers";
import { POST as signIn } from "../../auth/core/routes/sign-in";
import { ensureUser } from "../../auth/core/services";
import { rbacConfig } from "../../rbac/core";
import { hooks } from "../extend";
import { DELETE as removeImage, GET as listImages } from "../core/routes/images";
import { POST as upload } from "../core/routes/upload";
import { ImageModel } from "../core/models";
import { ImagesConfigSchema } from "../core/schema";
import { imagesConfig } from "../core/settings";
import { uploadImage } from "../core/services";
import { HttpError } from "../../auth/core";
import { buildSrcSet, intrinsicSize, isCloudinaryUrl, transformedUrl } from "../core/image-url";
import { matchesImageType } from "../core/image-type";
import { AppImage } from "../core/ui/AppImage";

const database = useTestDatabase("images");
const PASSWORD = "a long enough password";
type Json = Record<string, any>;

const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10];
const JPEG_HEADER = [0xff, 0xd8, 0xff, 0xe0];

function fileBytes(header: number[], totalBytes: number, fill = 7): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(totalBytes).fill(fill);
  bytes.set(header);
  return bytes;
}

let gateway: MockGateway;
let admin = "";
let customer = "";

async function cookieFor(email: string, role: string): Promise<string> {
  await ensureUser({ email, password: PASSWORD, role });
  return cookieFrom(await signIn(jsonRequest("/api/auth/sign-in", "POST", { body: { email, password: PASSWORD } }), undefined));
}

function multipartBody(slot: string, bytes: Uint8Array<ArrayBuffer>, type: string): { body: Uint8Array<ArrayBuffer>; contentType: string } {
  const boundary = `----upload-${crypto.randomUUID()}`;
  const encoder = new TextEncoder();
  const head = encoder.encode(
    `--${boundary}\r\nContent-Disposition: form-data; name="slot"\r\n\r\n${slot}\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="photo"\r\nContent-Type: ${type}\r\n\r\n`,
  );
  const tail = encoder.encode(`\r\n--${boundary}--\r\n`);
  const body = new Uint8Array(head.length + bytes.length + tail.length);
  body.set(head);
  body.set(bytes, head.length);
  body.set(tail, head.length + bytes.length);
  return { body, contentType: `multipart/form-data; boundary=${boundary}` };
}

function uploadRequest(options: { cookie?: string; slot?: string; type?: string; bytes?: Uint8Array<ArrayBuffer>; origin?: string | null }): Request {
  const { body, contentType } = multipartBody(options.slot ?? "product", options.bytes ?? fileBytes(PNG_HEADER, 2048), options.type ?? "image/png");
  const headers = new Headers({ "content-type": contentType });
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  return new Request(`${ORIGIN}/api/images/upload`, { method: "POST", headers, body });
}

async function send(options: Parameters<typeof uploadRequest>[0]) {
  const response = await upload(uploadRequest(options), undefined);
  return { status: response.status, json: (await response.json()) as Json };
}

beforeAll(async () => {
  gateway = startMockGateway();
  process.env.APPWRITE_API_URL = gateway.url;
  process.env.APPWRITE_INTEGRATION_TOKEN = MOCK_TOKEN;
  await database.setup();
  for (const role of ["admin", "customer"]) if (!rbacConfig.roles.includes(role)) rbacConfig.roles.push(role);
  [admin, customer] = await Promise.all([cookieFor("boss@example.com", "admin"), cookieFor("carol@example.com", "customer")]);
}, 120_000);
afterAll(async () => {
  gateway.stop();
  await database.teardown();
});

describe("upload limits", () => {
  test("an image under the limit is accepted and stored with the platform's URL", async () => {
    const response = await send({ cookie: admin, bytes: fileBytes(PNG_HEADER, 4096) });
    expect(response.status).toBe(201);
    expect(response.json.image).toMatchObject({ slot: "product", mimeType: "image/png", bytes: 4096 });
    expect(isCloudinaryUrl(response.json.image.url)).toBe(true);
    expect(gateway.uploadRequests.at(-1)).toMatchObject({ mimeType: "image/png", bytes: 4096 });
  }, 30_000);

  test("an image over the limit is rejected before it reaches the platform, even when the size header lies", async () => {
    const before = gateway.uploadRequests.length;
    const tooBig = fileBytes(PNG_HEADER, imagesConfig.upload.maxBytes + 1);
    const declared = await send({ cookie: admin, bytes: tooBig });
    expect([declared.status, declared.json.error.code]).toEqual([413, "FILE_TOO_LARGE"]);
    const form = new FormData();
    form.set("slot", "product");
    form.set("file", new File([tooBig], "big", { type: "image/png" }));
    const lying = new Request(`${ORIGIN}/api/images/upload`, { method: "POST", headers: { origin: ORIGIN, cookie: admin, "content-length": "100" }, body: form });
    expect((await upload(lying, undefined)).status).toBe(413);
    expect(gateway.uploadRequests.length).toBe(before);
  }, 60_000);

  test("exactly the limit is accepted when the settings say so", async () => {
    const saved = imagesConfig.upload.maxBytes;
    imagesConfig.upload.maxBytes = 3000;
    expect((await send({ cookie: admin, bytes: fileBytes(PNG_HEADER, 3000, 9) })).status).toBe(201);
    expect((await send({ cookie: admin, bytes: fileBytes(PNG_HEADER, 3001, 9) })).status).toBe(413);
    imagesConfig.upload.maxBytes = saved;
  }, 30_000);

  test("types are checked by declaration and by content", async () => {
    const before = gateway.uploadRequests.length;
    const user = { id: "u-admin", email: "boss@example.com", role: "admin" };
    const attempt = async (mimeType: string, bytes: Uint8Array<ArrayBuffer>) => {
      try {
        await uploadImage(user, { slot: "product", mimeType, bytes });
        return "accepted";
      } catch (error) {
        return error instanceof HttpError ? `${error.status} ${error.code}` : "unexpected";
      }
    };
    expect(await attempt("application/pdf", fileBytes(PNG_HEADER, 2048))).toBe("415 UNSUPPORTED_IMAGE_TYPE");
    expect(await attempt("image/gif", fileBytes(PNG_HEADER, 2048))).toBe("415 UNSUPPORTED_IMAGE_TYPE");
    expect(await attempt("image/svg+xml", new TextEncoder().encode("<svg></svg>") as Uint8Array<ArrayBuffer>)).toBe("415 UNSUPPORTED_IMAGE_TYPE");
    expect(await attempt("image/png", new Uint8Array(2048).fill(65))).toBe("422 CONTENT_TYPE_MISMATCH");
    expect(await attempt("image/jpeg", fileBytes(PNG_HEADER, 2048))).toBe("422 CONTENT_TYPE_MISMATCH");
    expect(await attempt("image/png", new Uint8Array(0))).toBe("422 EMPTY_FILE");
    expect(gateway.uploadRequests.length).toBe(before);
    expect(await attempt("image/jpeg", fileBytes(JPEG_HEADER, 2048, 3))).toBe("accepted");
    expect([415, 422]).toContain((await send({ cookie: admin, bytes: new Uint8Array(2048).fill(65) })).status);
  }, 60_000);

  test("unknown slots, anonymous visitors, customers and cross-origin posts are refused", async () => {
    expect((await send({ cookie: admin, slot: "banner" })).json.error.code).toBe("UNKNOWN_SLOT");
    expect((await send({})).status).toBe(401);
    expect((await send({ cookie: customer })).status).toBe(403);
    expect((await send({ cookie: admin, origin: "https://evil.example" })).status).toBe(403);
    const notMultipart = new Request(`${ORIGIN}/api/images/upload`, { method: "POST", headers: { origin: ORIGIN, cookie: admin, "content-type": "application/json" }, body: "{}" });
    expect((await upload(notMultipart, undefined)).status).toBe(415);
  }, 60_000);

  test("who may upload is a setting: granting customers the right changes the answer", async () => {
    const saved = imagesConfig.access.upload;
    imagesConfig.access.upload = ["admin", "customer"];
    expect((await send({ cookie: customer, bytes: fileBytes(PNG_HEADER, 2200) })).status).toBe(201);
    imagesConfig.access.upload = saved;
    expect((await send({ cookie: customer })).status).toBe(403);
  }, 30_000);

  test("the same file uploaded twice is stored once and the hook sees each upload", async () => {
    const seen: string[] = [];
    hooks.onImageUploaded = (image) => void seen.push(image.id);
    const bytes = fileBytes(PNG_HEADER, 2500, 21);
    const before = await ImageModel.countDocuments({});
    const first = await send({ cookie: admin, bytes });
    const second = await send({ cookie: admin, bytes });
    expect(second.json.image.id).toBe(first.json.image.id);
    expect((await ImageModel.countDocuments({})) - before).toBe(1);
    expect(seen.length).toBe(2);
    delete hooks.onImageUploaded;
  }, 30_000);

  test("a platform failure is reported, not hidden", async () => {
    const saved = process.env.APPWRITE_INTEGRATION_TOKEN;
    process.env.APPWRITE_INTEGRATION_TOKEN = "wrong-token";
    expect((await send({ cookie: admin, bytes: fileBytes(PNG_HEADER, 2600, 33) })).json.error.code).toBe("GATEWAY_REJECTED");
    delete process.env.APPWRITE_API_URL;
    expect((await send({ cookie: admin, bytes: fileBytes(PNG_HEADER, 2601, 34) })).json.error.code).toBe("GATEWAY_NOT_CONFIGURED");
    process.env.APPWRITE_INTEGRATION_TOKEN = saved;
    process.env.APPWRITE_API_URL = gateway.url;
  }, 30_000);
});

describe("listing and deleting", () => {
  test("admins list and delete; customers and visitors cannot", async () => {
    const created = await send({ cookie: admin, bytes: fileBytes(PNG_HEADER, 2700, 44) });
    const id = String(created.json.image.id);
    const list = async (cookie?: string) => listImages(jsonRequest("/api/images", "GET", { cookie }), undefined);
    expect((await list(admin)).status).toBe(200);
    expect((await list()).status).toBe(401);
    expect((await list(customer)).status).toBe(403);
    const remove = (cookie: string | undefined, target: string) => removeImage(jsonRequest(`/api/images/${target}`, "POST", { cookie }) && new Request(`${ORIGIN}/api/images/${target}`, { method: "DELETE", headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}) } }), { params: Promise.resolve({ id: target }) });
    expect((await remove(customer, id)).status).toBe(403);
    expect((await remove(undefined, id)).status).toBe(401);
    expect((await remove(admin, id)).status).toBe(204);
    expect((await remove(admin, id)).status).toBe(404);
    expect((await remove(admin, "nope")).status).toBe(404);
  }, 60_000);
});

describe("slots render the right sizes", () => {
  const url = "https://res.cloudinary.com/demo/image/upload/v123/sample.jpg";

  test("every width of the slot becomes a Cloudinary transformation in the slot's ratio and format", () => {
    const slot = imagesConfig.slots.product;
    if (!slot) throw new Error("no product slot");
    const srcSet = buildSrcSet(url, slot);
    expect(srcSet.split(", ").length).toBe(slot.widths.length);
    expect(srcSet).toContain("f_webp,q_auto,c_fill,ar_4:3,w_320,g_auto/v123/sample.jpg 320w");
    expect(srcSet).toContain("w_960,g_auto/v123/sample.jpg 960w");
  });

  test("a focal point becomes gravity coordinates", () => {
    expect(transformedUrl(url, { width: 600, aspectRatio: "1:1", format: "avif", focalPoint: { x: 25, y: 75 } })).toBe("https://res.cloudinary.com/demo/image/upload/f_avif,q_auto,c_fill,ar_1:1,w_600,g_xy_center,x_0.25,y_0.75/v123/sample.jpg");
    expect(transformedUrl(url, { width: 600, aspectRatio: "1:1", format: "avif", focalPoint: { x: 0, y: 100 } })).toContain("x_0,y_1/");
  });

  test("other hosts are returned untouched with no srcset, so nothing is broken", () => {
    const slot = imagesConfig.slots.hero;
    if (!slot) throw new Error("no hero slot");
    expect(transformedUrl("https://images.example.com/a.jpg", { width: 600, aspectRatio: "16:9", format: "avif" })).toBe("https://images.example.com/a.jpg");
    expect(buildSrcSet("/local.png", slot)).toBe("");
    expect(isCloudinaryUrl("https://res.cloudinary.com.evil.example/image/upload/x")).toBe(false);
  });

  test("AppImage markup carries srcset, sizes, size attributes, lazy loading and the focal point", () => {
    const html = renderToStaticMarkup(AppImage({ slot: "product", src: url, alt: "A lamp", focalPoint: { x: 30, y: 60 } }));
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('sizes="(min-width: 1024px) 25vw, 50vw"');
    expect(html).toContain("w_640");
    expect(html).toContain('alt="A lamp"');
    expect(html).toContain('width="960"');
    expect(html).toContain('height="720"');
    expect(html).toContain("aspect-ratio:4 / 3");
    expect(html).toContain("object-position:30% 60%");
  });

  test("a priority image loads eagerly with high fetch priority, and a local image keeps its own URL", () => {
    const hero = renderToStaticMarkup(AppImage({ slot: "hero", src: url, alt: "Hero", priority: true }));
    expect(hero).toContain('loading="eager"');
    expect(hero.toLowerCase()).toContain('fetchpriority="high"');
    const local = renderToStaticMarkup(AppImage({ slot: "avatar", src: "/me.png", alt: "Me" }));
    expect(local).toContain('src="/me.png"');
    expect(local).not.toContain("srcSet");
    expect(local).not.toContain("srcset");
  });

  test("intrinsic size follows the slot's ratio", () => {
    expect(intrinsicSize({ aspectRatio: "1:1", widths: [64, 256], sizes: "64px", format: "webp" })).toEqual({ width: 256, height: 256 });
    expect(intrinsicSize({ aspectRatio: "16:9", widths: [1600], sizes: "100vw", format: "avif" })).toEqual({ width: 1600, height: 900 });
  });

  test("making product images square is a settings change", () => {
    const slot = imagesConfig.slots.product;
    if (!slot) throw new Error("no product slot");
    const saved = slot.aspectRatio;
    slot.aspectRatio = "1:1";
    expect(renderToStaticMarkup(AppImage({ slot: "product", src: url, alt: "Square" }))).toContain("ar_1:1");
    slot.aspectRatio = saved;
  });
});

describe("settings and content checks", () => {
  test("the shipped settings are valid and bad ones are rejected", () => {
    expect(ImagesConfigSchema.safeParse(imagesConfig).success).toBe(true);
    const slot = { aspectRatio: "1:1", widths: [100, 200], sizes: "100vw", format: "webp" };
    const base = { ...imagesConfig, slots: { hero: slot } };
    expect(ImagesConfigSchema.safeParse(base).success).toBe(true);
    expect(ImagesConfigSchema.safeParse({ ...base, slots: { hero: { ...slot, widths: [200, 100] } } }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, slots: { hero: { ...slot, widths: [100, 100] } } }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, slots: { hero: { ...slot, aspectRatio: "5:7" } } }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, slots: { hero: { ...slot, format: "gif" } } }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, slots: {} }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, upload: { ...imagesConfig.upload, maxBytes: 11 * 1024 * 1024 } }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, upload: { ...imagesConfig.upload, allowedTypes: [] } }).success).toBe(false);
    expect(ImagesConfigSchema.safeParse({ ...base, upload: { ...imagesConfig.upload, allowedTypes: ["image/svg+xml"] } }).success).toBe(false);
  });

  test("content signatures for each allowed type", () => {
    expect(matchesImageType(fileBytes(PNG_HEADER, 20), "image/png")).toBe(true);
    expect(matchesImageType(fileBytes(JPEG_HEADER, 20), "image/jpeg")).toBe(true);
    const webp = new Uint8Array(20);
    webp.set(new TextEncoder().encode("RIFF"));
    webp.set(new TextEncoder().encode("WEBP"), 8);
    expect(matchesImageType(webp, "image/webp")).toBe(true);
    expect(matchesImageType(webp, "image/png")).toBe(false);
    expect(matchesImageType(new Uint8Array(3), "image/jpeg")).toBe(false);
  });
});
