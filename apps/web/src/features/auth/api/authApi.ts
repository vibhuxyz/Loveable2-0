import { apiUrl, httpClient } from "@/shared/lib/httpClient";
import {
  authResponseSchema,
  oauthProvidersSchema,
  userSchema,
  type OAuthProvider,
} from "../schemas/authSchemas";

export const authApi = {
  register: (email: string, password: string) =>
    httpClient
      .post("/auth/register", { email, password })
      .then(authResponseSchema.parse),
  login: (email: string, password: string) =>
    httpClient
      .post("/auth/login", { email, password })
      .then(authResponseSchema.parse),
  me: () => httpClient.get("/auth/me").then(userSchema.parse),
  oauthProviders: () =>
    httpClient.get("/auth/oauth/providers").then(oauthProvidersSchema.parse),
  exchangeOAuthCode: (code: string) =>
    httpClient
      .post("/auth/oauth/exchange", { code })
      .then(authResponseSchema.parse),
  oauthStartUrl: (provider: OAuthProvider) =>
    apiUrl(`/auth/oauth/${provider}/start`),
};
