import Link from "next/link";
import { redirect } from "next/navigation";
import { PresenceBoard } from "@/components/PresenceBoard";
import { Button } from "@/components/ui/button";
import { getSessionUser, signOut } from "@/lib/auth";
import { hasRole, STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { BOARD_TEXT, COMMON_TEXT } from "@/lib/ui-text";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 pb-[env(safe-area-inset-bottom)]">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{BOARD_TEXT.title}</h1>
        <p className="text-sm text-muted-foreground">
          {COMMON_TEXT.hello}, {user.name}
        </p>
      </header>

      <PresenceBoard />

      <footer className="mt-auto flex flex-col gap-3 pt-4">
        {hasRole(user, STATUS_EDITOR_ROLES) && (
          <Button render={<Link href="/me" />} nativeButton={false} size="lg" className="h-11">
            {BOARD_TEXT.openMyPanel}
          </Button>
        )}
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="lg" className="h-11 w-full">
            {COMMON_TEXT.signOut}
          </Button>
        </form>
      </footer>
    </main>
  );
}
