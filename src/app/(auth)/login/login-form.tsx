"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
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
  // Controlled: React empties uncontrolled fields after the action, so a wrong password
  // would also cost the user the email they typed.
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<LoginErrors>(NO_ERRORS);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // A failed sign-in: the password is the field to type again.
  useEffect(() => {
    if (state.error) passwordRef.current?.focus();
  }, [state]);

  const [offline, setOffline] = useState(false);

  function check(e: FormEvent<HTMLFormElement>) {
    const found = loginErrors(email, passwordRef.current?.value ?? "");
    setErrors(found);
    if (!found.email && !found.password) {
      // Without a network the server action would end on the crash page and lose the form.
      setOffline(!navigator.onLine);
      if (!navigator.onLine) e.preventDefault();
      return;
    }
    e.preventDefault(); // also stops the server action
    (found.email ? emailRef : passwordRef).current?.focus();
  }

  const hasFieldError = Boolean(errors.email || errors.password);

  return (
    <form action={formAction} onSubmit={check} noValidate className="flex flex-col gap-4">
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
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setErrors((v) => ({ ...v, email: null }));
        }}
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
