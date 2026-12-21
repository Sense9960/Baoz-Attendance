import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InstallGuide } from "@/components/InstallGuide";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { INSTALL_TEXT } from "@/lib/ui-text";

export default async function InstallPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex flex-col gap-1">
        <Button
          render={<Link href="/" />}
          nativeButton={false}
          variant="ghost"
          className="-ml-2 h-11 w-fit gap-1 px-2 text-muted-foreground"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {INSTALL_TEXT.back}
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">{INSTALL_TEXT.title}</h1>
        <p className="text-sm text-muted-foreground">{INSTALL_TEXT.subtitle}</p>
      </header>
      <InstallGuide />
    </main>
  );
}
