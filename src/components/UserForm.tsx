"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ROLE_VALUES, type AdminUser, type Role } from "@/lib/account-contract";
import { ADMIN_TEXT, FORM_TEXT, ROLE_TEXT } from "@/lib/ui-text";
import { canBeOnBoard } from "./admin-logic";
import { emailError } from "./form-errors";
import { FormField } from "./FormField";

export type UserFormValues = { name: string; title: string; email: string; role: Role; showStatus: boolean };

type Props = {
  // Editing an account: no email field. Omitted = create.
  user?: AdminUser;
  lockRole?: boolean; // admins cannot demote themselves
  pending: boolean;
  serverEmailError?: string | null;
  onSubmit: (values: UserFormValues) => void;
  onCancel: () => void;
};

const fieldClass = "h-11 rounded-xl bg-background px-3";

export function UserForm({ user, lockRole = false, pending, serverEmailError, onSubmit, onCancel }: Props) {
  const id = useId();
  const [values, setValues] = useState<UserFormValues>({
    name: user?.name ?? "",
    title: user?.title ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "STAFF",
    showStatus: user?.showStatus ?? false,
  });
  const [errors, setErrors] = useState<{ name?: string | null; email?: string | null }>({});
  const set = (patch: Partial<UserFormValues>) => setValues((v) => ({ ...v, ...patch }));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = {
      name: values.name.trim() ? null : FORM_TEXT.nameMissing,
      email: user ? null : emailError(values.email),
    };
    setErrors(found);
    if (found.name || found.email) {
      const invalid = `${id}-${found.name ? "name" : "email"}`;
      [...e.currentTarget.querySelectorAll("input")].find((input) => input.id === invalid)?.focus();
      return;
    }
    onSubmit({ ...values, showStatus: canBeOnBoard(values.role) && values.showStatus });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <FormField
        id={`${id}-name`}
        label={ADMIN_TEXT.name}
        maxLength={100}
        value={values.name}
        onChange={(e) => {
          set({ name: e.target.value });
          setErrors((v) => ({ ...v, name: null }));
        }}
        error={errors.name}
        className={fieldClass}
      />
      <FormField
        id={`${id}-title`}
        label={ADMIN_TEXT.jobTitle}
        maxLength={100}
        value={values.title}
        onChange={(e) => set({ title: e.target.value })}
        className={fieldClass}
      />
      {!user && (
        <FormField
          id={`${id}-email`}
          type="email"
          label={ADMIN_TEXT.email}
          maxLength={254}
          autoComplete="off"
          value={values.email}
          onChange={(e) => {
            set({ email: e.target.value });
            setErrors((v) => ({ ...v, email: null }));
          }}
          error={errors.email ?? serverEmailError}
          className={fieldClass}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-role`}>{ADMIN_TEXT.role}</Label>
        <select
          id={`${id}-role`}
          value={values.role}
          disabled={lockRole}
          onChange={(e) => set({ role: e.target.value as Role })}
          className="h-11 rounded-xl border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        >
          {ROLE_VALUES.map((role) => (
            <option key={role} value={role}>
              {ROLE_TEXT[role]}
            </option>
          ))}
        </select>
      </div>
      {canBeOnBoard(values.role) && (
        <Label className="min-h-11 gap-3">
          <input
            type="checkbox"
            checked={values.showStatus}
            onChange={(e) => set({ showStatus: e.target.checked })}
            className="size-5 accent-primary"
          />
          {ADMIN_TEXT.showStatus}
        </Label>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="h-11 flex-1" disabled={pending}>
          {pending ? ADMIN_TEXT.saving : user ? ADMIN_TEXT.save : ADMIN_TEXT.create}
        </Button>
        <Button type="button" variant="outline" size="lg" className="h-11 px-4" disabled={pending} onClick={onCancel}>
          {ADMIN_TEXT.cancel}
        </Button>
      </div>
    </form>
  );
}
