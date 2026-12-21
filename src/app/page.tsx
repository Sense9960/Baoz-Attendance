import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getSessionUser, signOut } from "@/lib/auth";
import { COMMON_TEXT } from "@/lib/ui-text";

// Temporary home page until the status board is built in step 5.
export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-6">
      <p className="text-lg">
        {COMMON_TEXT.hello}, <strong>{user.name}</strong> ({user.role})
      </p>
      <p className="text-sm text-muted-foreground">{COMMON_TEXT.boardComingSoon}</p>
      <form action={signOutAction}>
        <Button type="submit" variant="outline" size="lg">
          {COMMON_TEXT.signOut}
        </Button>
      </form>
    </main>
  );
}
