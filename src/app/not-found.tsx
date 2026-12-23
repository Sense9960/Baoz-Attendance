import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ERROR_PAGE_TEXT } from "@/lib/ui-text";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-4 px-4 py-8 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{ERROR_PAGE_TEXT.notFoundTitle}</h1>
      <p className="text-sm text-muted-foreground">{ERROR_PAGE_TEXT.notFoundBody}</p>
      <Button nativeButton={false} render={<Link href="/" />} size="lg" className="h-12 rounded-xl px-6 text-base">
        {ERROR_PAGE_TEXT.home}
      </Button>
    </main>
  );
}
