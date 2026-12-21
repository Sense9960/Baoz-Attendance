"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { LOGIN_TEXT } from "@/lib/ui-text";
import { loginAction, type LoginState } from "./actions";

const inputClass =
  "h-12 rounded-xl border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {LOGIN_TEXT.email}
        <input name="email" type="email" autoComplete="username" required className={inputClass} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {LOGIN_TEXT.password}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </label>

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="h-12 rounded-xl text-base">
        {pending ? LOGIN_TEXT.submitting : LOGIN_TEXT.submit}
      </Button>
    </form>
  );
}
