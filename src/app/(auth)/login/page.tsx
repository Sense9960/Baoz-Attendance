import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth";
import { safeCallbackPath } from "@/lib/auth/redirect";
import { LOGIN_TEXT } from "@/lib/ui-text";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  // Checked here, not in the middleware: only the DB knows whether the session was revoked.
  if (await getSessionUser()) redirect(safeCallbackPath(callbackUrl));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <span aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-primary shadow-sm">
          <span className="size-5 rounded-full bg-green-400 ring-4 ring-white/25" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">{LOGIN_TEXT.title}</h1>
          <p className="text-sm text-muted-foreground">{LOGIN_TEXT.subtitle}</p>
        </div>
      </div>
      <Card className="rounded-2xl py-5 shadow-sm">
        <CardContent className="px-5">
          <LoginForm callbackUrl={safeCallbackPath(callbackUrl)} />
        </CardContent>
      </Card>
    </main>
  );
}
