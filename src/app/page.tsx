import { Download, LogOut, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PresenceBoard } from "@/components/PresenceBoard";
import { Button } from "@/components/ui/button";
import { getSessionUser, signOut } from "@/lib/auth";
import { hasRole, STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { BOARD_TEXT, COMMON_TEXT, INSTALL_TEXT } from "@/lib/ui-text";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{BOARD_TEXT.title}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {COMMON_TEXT.hello}, {user.name}
          </p>
        </div>
        <form action={signOutAction}>
          <Button
            type="submit"
            variant="ghost"
            className="size-11 shrink-0 rounded-full p-0 text-muted-foreground"
            aria-label={COMMON_TEXT.signOut}
            title={COMMON_TEXT.signOut}
          >
            <LogOut aria-hidden className="size-5" />
          </Button>
        </form>
      </header>

      {hasRole(user, STATUS_EDITOR_ROLES) && (
        <Button render={<Link href="/me" />} nativeButton={false} size="lg" className="h-12 gap-2 rounded-xl text-base shadow-sm">
          <SlidersHorizontal aria-hidden className="size-5" />
          {BOARD_TEXT.openMyPanel}
        </Button>
      )}

      <PresenceBoard viewerId={user.id} />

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
