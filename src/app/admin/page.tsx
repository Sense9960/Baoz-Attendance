import { redirect } from "next/navigation";
import { AdminUsers } from "@/components/AdminUsers";
import { PageHeader } from "@/components/PageHeader";
import { getSessionUser } from "@/lib/auth";
import { ADMIN_TEXT } from "@/lib/ui-text";
import { expiredLoginPath } from "@/components/session-paths";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect(expiredLoginPath("/admin"));
  if (user.role !== "ADMIN" || user.mustChangePassword) redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <PageHeader title={ADMIN_TEXT.title} backLabel={ADMIN_TEXT.back} />
      <AdminUsers currentUserId={user.id} />
    </main>
  );
}
