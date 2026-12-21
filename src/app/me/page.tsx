import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MyPresencePanel } from "@/components/MyPresencePanel";
import { getSessionUser } from "@/lib/auth";
import { hasRole, STATUS_EDITOR_ROLES } from "@/lib/auth/roles";
import { ME_TEXT } from "@/lib/ui-text";

export default async function MePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // STAFF never changes status: send them back to the board.
  if (!hasRole(user, STATUS_EDITOR_ROLES)) redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex flex-col gap-1">
        <Link
          href="/"
          className="-ml-2 inline-flex h-11 w-fit items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {ME_TEXT.back}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{ME_TEXT.title}</h1>
      </header>
      <MyPresencePanel />
    </main>
  );
}
