import { safeCallbackPath } from "@/lib/auth/redirect";
import { LOGIN_TEXT } from "@/lib/ui-text";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{LOGIN_TEXT.title}</h1>
        <p className="text-sm text-muted-foreground">{LOGIN_TEXT.subtitle}</p>
      </div>
      <LoginForm callbackUrl={safeCallbackPath(callbackUrl)} />
    </main>
  );
}
