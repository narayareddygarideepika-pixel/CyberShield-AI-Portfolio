import { AuthForm } from "@/components/auth/auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const { registered } = await searchParams;
  return (
    <AuthForm
      mode="login"
      initialNotice={registered === "1" ? "Account created. Sign in to open your command center." : ""}
    />
  );
}