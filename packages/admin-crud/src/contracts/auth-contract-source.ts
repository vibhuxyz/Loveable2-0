export const AUTH_CONTRACT_SOURCE = `import { z } from "zod";
import { requestEmpty, requestJson, type ApiResult } from "./http";

export const MIN_PASSWORD_LENGTH = 8;

export const SignInInput = z.object({ email: z.email(), password: z.string().min(1) });
export type SignInInput = z.infer<typeof SignInInput>;

export const RegisterInput = z.object({
  email: z.email(),
  password: z.string().min(MIN_PASSWORD_LENGTH),
  name: z.string().trim().min(1).optional(),
});
export type RegisterInput = z.infer<typeof RegisterInput>;

export const SessionUser = z.looseObject({ id: z.string(), email: z.string(), name: z.string().optional() });
export type SessionUser = z.infer<typeof SessionUser>;

export const UserResponse = z.object({ user: SessionUser });
export const MeResponse = z.object({ user: SessionUser.nullable() });

export const ProfileUpdate = z.object({ name: z.string().trim().min(1) });
export type ProfileUpdate = z.infer<typeof ProfileUpdate>;

export const PasswordChange = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH),
});
export type PasswordChange = z.infer<typeof PasswordChange>;

const BASE_PATH = "/api/auth";

const userOf = (result: ApiResult<{ user: SessionUser }>): ApiResult<SessionUser> => (result.ok ? { ok: true, data: result.data.user } : result);

export const authApi = {
  register: async (input: RegisterInput, signal?: AbortSignal): Promise<ApiResult<SessionUser>> =>
    userOf(await requestJson(\`\${BASE_PATH}/register\`, UserResponse, { method: "POST", body: input, signal })),
  login: async (input: SignInInput, signal?: AbortSignal): Promise<ApiResult<SessionUser>> =>
    userOf(await requestJson(\`\${BASE_PATH}/login\`, UserResponse, { method: "POST", body: input, signal })),
  logout: (signal?: AbortSignal): Promise<ApiResult<null>> => requestEmpty(\`\${BASE_PATH}/logout\`, { method: "POST", signal }),
  me: async (signal?: AbortSignal): Promise<ApiResult<SessionUser | null>> => {
    const result = await requestJson(\`\${BASE_PATH}/me\`, MeResponse, { signal });
    return result.ok ? { ok: true, data: result.data.user } : result;
  },
  updateProfile: async (input: ProfileUpdate, signal?: AbortSignal): Promise<ApiResult<SessionUser>> =>
    userOf(await requestJson(\`\${BASE_PATH}/me\`, UserResponse, { method: "PATCH", body: input, signal })),
  changePassword: (input: PasswordChange, signal?: AbortSignal): Promise<ApiResult<null>> =>
    requestEmpty(\`\${BASE_PATH}/password\`, { method: "POST", body: input, signal }),
};
`;
