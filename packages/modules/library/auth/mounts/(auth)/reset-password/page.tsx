import { ResetPasswordPage } from "@/modules/auth/core/pages";

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ResetPasswordPage token={token ?? ""} />;
}
