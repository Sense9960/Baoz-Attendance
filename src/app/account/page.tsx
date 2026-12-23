import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser, signOut } from "@/lib/auth";
import { ACCOUNT_TEXT, COMMON_TEXT } from "@/lib/ui-text";

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <PageHeader title={ACCOUNT_TEXT.title} backLabel={user.mustChangePassword ? undefined : ACCOUNT_TEXT.back} />
      <p className="truncate text-sm text-muted-foreground">
        {user.name} · {user.email}
      </p>
      {user.mustChangePassword && (
        <p role="status" className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm font-medium">
          {ACCOUNT_TEXT.mustChange}
        </p>
      )}
      <Card className="rounded-2xl py-5 shadow-sm">
        <CardContent className="px-5">
          <ChangePasswordForm />
        </CardContent>
      </Card>
      <form action={signOutAction} className="mt-auto flex justify-center pt-2">
        <Button type="submit" variant="ghost" className="h-11 text-sm text-muted-foreground">
          {COMMON_TEXT.signOut}
        </Button>
      </form>
    </main>
  );
}
