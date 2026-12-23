"use client";

import { useSearchParams } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { loginErrors, type LoginErrors } from "@/components/form-errors";
import { FormField } from "@/components/FormField";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { COMMON_TEXT, ACCOUNT_TEXT, LOGIN_TEXT } from "@/lib/ui-text";
import { loginAction, type LoginState } from "./actions";

const inputClass = "h-12 rounded-xl bg-background px-3";
const NO_ERRORS: LoginErrors = { email: null, password: null };

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const params = useSearchParams();
  const passwordChanged = params.get("changed") === "1";
  const expired = params.get("expired") === "1";
  // The fields are uncontrolled: text typed or autofilled before React has loaded never
  // reaches React state (and a controlled field would wipe it), so read the fields themselves.
  const [errors, setErrors] = useState<LoginErrors>(NO_ERRORS);
  const [offline, setOffline] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // A failed sign-in: the password is the field to type again.
  useEffect(() => {
    const password = passwordRef.current;
    if (!state.error || !password) return;
    password.value = "";
    password.focus();
  }, [state]);

  function submit(e: FormEvent<HTMLFormElement>) {
    // Sent by hand: React resets the fields after a form action, which would lose the email.
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const found = loginErrors(emailRef.current?.value ?? "", passwordRef.current?.value ?? "");
    setErrors(found);
    if (found.email || found.password) {
      (found.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    // Without a network the server action would end on the crash page and lose the form.
    setOffline(!navigator.onLine);
    if (navigator.onLine) startTransition(() => formAction(data));
  }

  const hasFieldError = Boolean(errors.email || errors.password);

  return (
    <form action={formAction} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      {passwordChanged && !state.error && (
        <p role="status" className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm font-medium">
          {ACCOUNT_TEXT.changed}
        </p>
      )}

      {expired && !state.error && (
        <p role="status" className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm font-medium">
          {LOGIN_TEXT.expired}
        </p>
      )}

      <FormField
        ref={emailRef}
        id="email"
        name="email"
        type="email"
        label={LOGIN_TEXT.email}
        autoComplete="username"
        onChange={() => setErrors((v) => ({ ...v, email: null }))}
        error={errors.email}
        className={inputClass}
      />

      <FormField
        ref={passwordRef}
        id="password"
        name="password"
        type="password"
        label={LOGIN_TEXT.password}
        autoComplete="current-password"
        onChange={() => setErrors((v) => ({ ...v, password: null }))}
        error={errors.password}
        className={inputClass}
      />

      {state.error && !hasFieldError ? (
        <Alert variant="destructive" className="border-0 bg-transparent p-0">
          <AlertDescription className="text-destructive">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      {offline && (
        <p role="alert" className="text-sm text-destructive">
          {COMMON_TEXT.offline}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending} className="h-12 rounded-xl text-base">
        {pending ? LOGIN_TEXT.submitting : LOGIN_TEXT.submit}
      </Button>
    </form>
  );
}
