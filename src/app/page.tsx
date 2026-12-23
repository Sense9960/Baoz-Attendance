import { Download, KeyRound, LogOut, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BossPanels } from "@/components/BossPanels";
import { PresenceBoard } from "@/components/PresenceBoard";
import { Button } from "@/components/ui/button";
import { getSessionUser, signOut } from "@/lib/auth";
import { hasRole, STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { ACCOUNT_TEXT, ADMIN_TEXT, BOARD_TEXT, COMMON_TEXT, INSTALL_TEXT } from "@/lib/ui-text";
import { SignOutForm } from "@/components/SignOutForm";
import { expiredLoginPath } from "@/components/session-paths";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect(expiredLoginPath("/"));
  if (user.mustChangePassword) redirect("/account");

  const canEdit = hasRole(user, STATUS_EDITOR_ROLES);

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight">{BOARD_TEXT.title}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {COMMON_TEXT.hello}, {user.name}
          </p>
        </div>
        <nav className="flex shrink-0 items-center">
          {user.role === "ADMIN" && (
            <Button
              render={<Link href="/admin" />}
              nativeButton={false}
              variant="ghost"
              className="size-11 rounded-full p-0 text-muted-foreground"
              aria-label={ADMIN_TEXT.link}
              title={ADMIN_TEXT.link}
            >
              <Users aria-hidden className="size-5" />
            </Button>
          )}
          <Button
            render={<Link href="/account" />}
            nativeButton={false}
            variant="ghost"
            className="size-11 rounded-full p-0 text-muted-foreground"
            aria-label={ACCOUNT_TEXT.link}
            title={ACCOUNT_TEXT.link}
          >
            <KeyRound aria-hidden className="size-5" />
          </Button>
          <SignOutForm action={signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              className="size-11 rounded-full p-0 text-muted-foreground"
              aria-label={COMMON_TEXT.signOut}
              title={COMMON_TEXT.signOut}
            >
              <LogOut aria-hidden className="size-5" />
            </Button>
          </SignOutForm>
        </nav>
      </header>

      {canEdit && <BossPanels />}

      <PresenceBoard
        viewerId={user.id}
        hideViewerCard={canEdit}
        canSetForOthers={user.role === "SECRETARY"}
      />

      <footer className="mt-auto flex justify-center pt-2">
        <Button
          render={<Link href="/install" />}
          nativeButton={false}
          variant="ghost"
          className="h-11 gap-2 text-sm text-muted-foreground"
        >
          <Download aria-hidden className="size-4" />
          {INSTALL_TEXT.link}
        </Button>
      </footer>
    </main>
  );
}
