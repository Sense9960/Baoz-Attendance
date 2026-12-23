"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCOUNT_TEXT, LOGIN_TEXT } from "@/lib/ui-text";
import { loginAction, type LoginState } from "./actions";

const inputClass = "h-12 rounded-xl bg-background px-3";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const passwordChanged = useSearchParams().get("changed") === "1";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      {passwordChanged && !state.error && (
        <p role="status" className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm font-medium">
          {ACCOUNT_TEXT.changed}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">{LOGIN_TEXT.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">{LOGIN_TEXT.password}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </div>

      {state.error ? (
        <Alert variant="destructive" className="border-0 bg-transparent p-0">
          <AlertDescription className="text-destructive">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="h-12 rounded-xl text-base">
        {pending ? LOGIN_TEXT.submitting : LOGIN_TEXT.submit}
      </Button>
    </form>
  );
}
