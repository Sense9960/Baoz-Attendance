"use client";

import { useSyncExternalStore } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { INSTALL_TEXT } from "@/lib/ui-text";

type Platform = "ios" | "android";
type Guide = { title: string; steps: readonly string[] };

const subscribeNoop = () => () => {};
const standaloneQuery = "(display-mode: standalone)";

function subscribeStandalone(onChange: () => void) {
  const mq = window.matchMedia(standaloneQuery);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getStandalone() {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia(standaloneQuery).matches;
}

function getPlatform(): Platform {
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  return isIos ? "ios" : "android";
}

function GuideCard({ guide }: { guide: Guide }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{guide.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-3">
          {guide.steps.map((step, i) => (
            <li key={step} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
              >
                {i + 1}
              </span>
              <span className="pt-1">{step}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

export function InstallGuide() {
  const standalone = useSyncExternalStore(subscribeStandalone, getStandalone, () => false);
  const platform = useSyncExternalStore(subscribeNoop, getPlatform, () => "android" as Platform);

  if (standalone) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg" role="status">
            {INSTALL_TEXT.installed}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">{INSTALL_TEXT.installedHint}</CardContent>
      </Card>
    );
  }

  const ordered: Guide[] =
    platform === "ios"
      ? [INSTALL_TEXT.iphone, INSTALL_TEXT.android]
      : [INSTALL_TEXT.android, INSTALL_TEXT.iphone];

  return (
    <div className="flex flex-col gap-4">
      {ordered.map((guide) => (
        <GuideCard key={guide.title} guide={guide} />
      ))}
    </div>
  );
}
