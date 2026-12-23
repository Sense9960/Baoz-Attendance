import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// Title of a sub page, with an optional way back to the board.
export function PageHeader({ title, backLabel }: { title: string; backLabel?: string }) {
  return (
    <header className="flex items-center gap-2 pt-2">
      {backLabel && (
        <Button
          render={<Link href="/" />}
          nativeButton={false}
          variant="ghost"
          className="size-11 shrink-0 rounded-full p-0"
          aria-label={backLabel}
          title={backLabel}
        >
          <ArrowLeft aria-hidden className="size-5" />
        </Button>
      )}
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
    </header>
  );
}
