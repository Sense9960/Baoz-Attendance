"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminUserWithPassword } from "@/lib/account-contract";
import { ADMIN_TEXT } from "@/lib/ui-text";

// The generated password, shown this one time. Closing drops it from memory.
export function PasswordReveal({ result, onClose }: { result: AdminUserWithPassword; onClose: () => void }) {
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(result.password);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <Card role="status" className="gap-3 rounded-2xl border-2 border-primary p-4 shadow-sm">
      <p className="text-sm font-medium break-words">{ADMIN_TEXT.passwordFor(result.user.email)}</p>
      <Input
        readOnly
        value={result.password}
        aria-label={ADMIN_TEXT.password}
        onFocus={(e) => e.target.select()}
        className="h-12 rounded-xl px-3 font-mono text-lg md:text-lg"
      />
      <p className="text-xs text-muted-foreground">{ADMIN_TEXT.passwordOnce}</p>
      {copy === "failed" && <p className="text-sm text-destructive">{ADMIN_TEXT.copyFailed}</p>}
      <div className="flex gap-2">
        <Button size="lg" className="h-11 flex-1 gap-2" onClick={copyPassword}>
          <Copy aria-hidden className="size-4" />
          {copy === "done" ? ADMIN_TEXT.copied : ADMIN_TEXT.copy}
        </Button>
        <Button variant="outline" size="lg" className="h-11 px-4" onClick={onClose}>
          {ADMIN_TEXT.done}
        </Button>
      </div>
    </Card>
  );
}
