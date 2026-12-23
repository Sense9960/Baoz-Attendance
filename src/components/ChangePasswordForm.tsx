"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH, type ChangePasswordInput } from "@/lib/account-contract";
import { ACCOUNT_TEXT } from "@/lib/ui-text";
import { passwordFormError } from "./account-logic";
import { ApiRequestError, apiJson } from "./api-client";

const FIELDS = [
  { id: "current", label: ACCOUNT_TEXT.current, autoComplete: "current-password" },
  { id: "next", label: ACCOUNT_TEXT.next, autoComplete: "new-password" },
  { id: "confirm", label: ACCOUNT_TEXT.confirm, autoComplete: "new-password" },
] as const;

export function ChangePasswordForm() {
  const [values, setValues] = useState({ current: "", next: "", confirm: "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = passwordFormError(values.current, values.next, values.confirm);
    setError(problem);
    if (problem) return;
    setPending(true);
    const body: ChangePasswordInput = { currentPassword: values.current, newPassword: values.next };
    try {
      await apiJson<{ ok: true }>("/api/account/password", { method: "POST", body: JSON.stringify(body) });
      // The server signed out every session, this one included.
      window.location.assign("/login?changed=1");
    } catch (err) {
      const expected = err instanceof ApiRequestError && (err.status === 400 || err.status === 429);
      setError(expected ? err.message : ACCOUNT_TEXT.error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {FIELDS.map((field) => (
        <div key={field.id} className="flex flex-col gap-1.5">
          <Label htmlFor={field.id}>{field.label}</Label>
          <Input
            id={field.id}
            type="password"
            autoComplete={field.autoComplete}
            required
            value={values[field.id]}
            onChange={(e) => setValues((v) => ({ ...v, [field.id]: e.target.value }))}
            className="h-12 rounded-xl bg-background px-3"
          />
        </div>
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
