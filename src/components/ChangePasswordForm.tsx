"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PASSWORD_MIN_LENGTH, type ChangePasswordInput } from "@/lib/account-contract";
import { ACCOUNT_TEXT } from "@/lib/ui-text";
import { passwordFieldErrors, type PasswordField } from "./account-logic";
import { ApiRequestError, apiJson, markSigningOut } from "./api-client";
import { FormField } from "./FormField";

const FIELDS = [
  { id: "current", label: ACCOUNT_TEXT.current, autoComplete: "current-password" },
  { id: "next", label: ACCOUNT_TEXT.next, autoComplete: "new-password" },
  { id: "confirm", label: ACCOUNT_TEXT.confirm, autoComplete: "new-password" },
] as const;

export function ChangePasswordForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<PasswordField, string>>>({});

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Read the fields, not React state: autofill can run before React has loaded.
    const input = (id: PasswordField) => form.querySelector<HTMLInputElement>(`#${id}`);
    const values = {
      current: input("current")?.value ?? "",
      next: input("next")?.value ?? "",
      confirm: input("confirm")?.value ?? "",
    };
    const found = passwordFieldErrors(values);
    setFieldErrors(found);
    setError(null);
    const first = FIELDS.find((field) => found[field.id]);
    if (first) {
      input(first.id)?.focus();
      return;
    }
    setPending(true);
    const body: ChangePasswordInput = { currentPassword: values.current, newPassword: values.next };
    try {
      await apiJson<{ ok: true }>("/api/account/password", { method: "POST", body: JSON.stringify(body) });
      // The server signed out every session, this one included.
      markSigningOut();
      window.location.assign("/login?changed=1");
    } catch (err) {
      const expected = err instanceof ApiRequestError && [0, 400, 429].includes(err.status);
      setError(expected ? err.message : ACCOUNT_TEXT.error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {FIELDS.map((field) => (
        <FormField
          key={field.id}
          id={field.id}
          type="password"
          label={field.label}
          autoComplete={field.autoComplete}
          onChange={() => setFieldErrors((v) => ({ ...v, [field.id]: undefined }))}
          error={fieldErrors[field.id]}
          className="h-12 rounded-xl bg-background px-3"
        />
      ))}
      <p className="text-xs text-muted-foreground">{ACCOUNT_TEXT.hint(PASSWORD_MIN_LENGTH)}</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 rounded-xl text-base" disabled={pending}>
        {pending ? ACCOUNT_TEXT.submitting : ACCOUNT_TEXT.submit}
      </Button>
    </form>
  );
}
