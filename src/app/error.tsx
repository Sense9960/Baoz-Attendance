"use client";

import { Button } from "@/components/ui/button";
import { ERROR_PAGE_TEXT } from "@/lib/ui-text";

// Shown when a page crashes. No details: the error is already in the server log.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-4 px-4 py-8 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{ERROR_PAGE_TEXT.errorTitle}</h1>
      <p className="text-sm text-muted-foreground">{ERROR_PAGE_TEXT.errorBody}</p>
      <Button size="lg" className="h-12 rounded-xl px-6 text-base" onClick={reset}>
        {ERROR_PAGE_TEXT.retry}
      </Button>
    </main>
  );
}
