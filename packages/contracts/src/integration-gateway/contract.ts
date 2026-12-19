export const GATEWAY_PATH_PREFIX = "/v1/integrations/";
export const GATEWAY_AUTH = "Call it only from server code: `${APPWRITE_API_URL}<path>` with an `Authorization: Bearer ${APPWRITE_INTEGRATION_TOKEN}` header. Never put the token or provider secrets in client code. Every gateway request must also send an `Idempotency-Key` header (8-128 characters from A-Z a-z 0-9 . _ : -, for example `crypto.randomUUID()`) and a JSON body; reuse the same key only when retrying the same request.";

export interface GatewayRoute {
  readonly method: "POST";
  readonly path: string;
  readonly body: string;
  readonly returns: string;
}

export type IntegrationContract =
  | { readonly provider: string; readonly kind: "gateway"; readonly routes: readonly GatewayRoute[]; readonly requiredEnv: readonly string[] }
  | { readonly provider: string; readonly kind: "in-app"; readonly summary: string; readonly requiredEnv: readonly string[] };

const GATEWAY_ENV = ["APPWRITE_API_URL", "APPWRITE_INTEGRATION_TOKEN"] as const;

export const INTEGRATION_CONTRACTS: readonly IntegrationContract[] = [
  {
    provider: "email",
    kind: "gateway",
    requiredEnv: GATEWAY_ENV,
    routes: [{ method: "POST", path: "/v1/integrations/email/send", body: "{ to: email, subject: string, text?: string, html?: string } (text or html required)", returns: "202 { status: \"accepted\", provider: \"brevo\", messageId?, credentialMode }" }],
  },
  {
    provider: "razorpay",
    kind: "gateway",
    requiredEnv: GATEWAY_ENV,
    routes: [
      { method: "POST", path: "/v1/integrations/razorpay/orders", body: "{ amountMinor: string of digits, currency: 3-letter code, receipt?: string }", returns: "201 { orderId, amountMinor, currency, keyId, environment, credentialMode }" },
      { method: "POST", path: "/v1/integrations/razorpay/verify", body: "{ orderId, paymentId, signature }", returns: "200 { orderId, paymentId, status: created | authorized | captured | failed, amountMinor, currency }" },
    ],
  },
  {
    provider: "cloudinary",
    kind: "gateway",
    requiredEnv: GATEWAY_ENV,
    routes: [{ method: "POST", path: "/v1/integrations/cloudinary/upload", body: "{ mimeType: image/jpeg | image/png | image/webp, dataBase64: string }", returns: "201 { status: \"uploaded\", publicId, secureUrl, bytes }" }],
  },
  {
    provider: "google-oauth",
    kind: "in-app",
    requiredEnv: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "AUTH_SECRET"],
    summary:
      "Sign-in with Google runs inside the app as a server-side OAuth authorization-code flow; there is no gateway route. Use the callback path /api/auth/callback/google (the user registers it in Google Cloud Console). Validate state and PKCE, and check the ID token issuer, audience, signature and expiry. Keep the session in the app's own signed cookie using process.env.AUTH_SECRET, and fail at startup if a required variable is missing.",
  },
  {
    provider: "mongodb",
    kind: "in-app",
    requiredEnv: ["MONGODB_URI"],
    summary: "Connect from server code with process.env.MONGODB_URI. There is no gateway route for app data.",
  },
];

export const GATEWAY_PATHS: ReadonlySet<string> = new Set(INTEGRATION_CONTRACTS.flatMap((contract) => (contract.kind === "gateway" ? contract.routes.map((route) => route.path) : [])));
