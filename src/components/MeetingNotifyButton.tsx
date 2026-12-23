"use client";

import { Bell, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { MEETING_TEXT, WATCH_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { ensurePushSubscription, isPushSupported } from "./push-client";
import type { PushSetupResult } from "./watch-logic";

const HINTS: Record<Exclude<PushSetupResult, "subscribed">, string> = {
  denied: MEETING_TEXT.pushDenied,
  unsupported: WATCH_TEXT.installHint,
  "not-configured": MEETING_TEXT.pushNotConfigured,
  failed: MEETING_TEXT.pushFailed,
};

// The boss turns on Web Push on this device to hear about new "Xin gặp" requests.
export function MeetingNotifyButton({ compact = false }: { compact?: boolean }) {
  const [result, setResult] = useState<PushSetupResult | null>(null);
  const [pending, setPending] = useState(false);

  // Permission already granted: (re)register silently, no user gesture needed.
  useEffect(() => {
    if (!isPushSupported() || Notification.permission !== "granted") return;
    let active = true;
    void ensurePushSubscription().then((r) => {
      if (active && r === "subscribed") setResult(r);
    });
    return () => {
      active = false;
    };
  }, []);

  async function enable() {
    setPending(true);
    setResult(await ensurePushSubscription());
    setPending(false);
  }

  if (result === "subscribed") {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Check aria-hidden className="size-4 shrink-0" />
        {compact ? MEETING_TEXT.pushOnShort : MEETING_TEXT.pushOn}
      </p>
    );
  }

  return (
    <div className={compact ? "contents" : "flex flex-col gap-2"}>
      <Button variant="outline" size="lg" className={cn("h-11 gap-2 rounded-xl", !compact && "w-full")} disabled={pending} onClick={enable}>
        <Bell aria-hidden className="size-4" />
        {pending ? MEETING_TEXT.pushEnabling : MEETING_TEXT.pushEnable}
      </Button>
      {result && (
        <p role="status" className="w-full text-xs text-muted-foreground">
          {HINTS[result]}{" "}
          {result === "unsupported" && (
            <Link href="/install" className="inline-flex min-h-11 items-center underline underline-offset-2">
              {WATCH_TEXT.installLink}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
