"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { COMMON_TEXT } from "@/lib/ui-text";
import { markSigningOut } from "./api-client";

type Props = { action: () => Promise<void>; className?: string; children: ReactNode };

export function SignOutForm({ action, className, children }: Props) {
  const [offline, setOffline] = useState(false);

  function check(e: FormEvent<HTMLFormElement>) {
    // Without a network the server action would end on the crash page.
    setOffline(!navigator.onLine);
    if (!navigator.onLine) e.preventDefault();
    else markSigningOut();
  }

  return (
    <form action={action} onSubmit={check} className={className}>
      {children}
      {offline && (
        <p role="alert" className="max-w-40 text-sm text-destructive">
          {COMMON_TEXT.offline}
        </p>
      )}
    </form>
  );
}
