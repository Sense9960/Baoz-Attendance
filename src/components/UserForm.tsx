"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_VALUES, type AdminUser, type Role } from "@/lib/account-contract";
import { ADMIN_TEXT, ROLE_TEXT } from "@/lib/ui-text";
import { canBeOnBoard } from "./admin-logic";

export type UserFormValues = { name: string; title: string; email: string; role: Role; showStatus: boolean };

type Props = {
  // Editing an account: no email field. Omitted = create.
  user?: AdminUser;
  lockRole?: boolean; // admins cannot demote themselves
  pending: boolean;
  onSubmit: (values: UserFormValues) => void;
  onCancel: () => void;
};

const fieldClass = "h-11 rounded-xl bg-background px-3";

export function UserForm({ user, lockRole = false, pending, onSubmit, onCancel }: Props) {
  const id = useId();
  const [values, setValues] = useState<UserFormValues>({
    name: user?.name ?? "",
    title: user?.title ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "STAFF",
    showStatus: user?.showStatus ?? false,
  });
  const set = (patch: Partial<UserFormValues>) => setValues((v) => ({ ...v, ...patch }));

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({ ...values, showStatus: canBeOnBoard(values.role) && values.showStatus });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-name`}>{ADMIN_TEXT.name}</Label>
        <Input
          id={`${id}-name`}
          required
          maxLength={100}
          value={values.name}
          onChange={(e) => set({ name: e.target.value })}
          className={fieldClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-title`}>{ADMIN_TEXT.jobTitle}</Label>
        <Input
          id={`${id}-title`}
          maxLength={100}
          value={values.title}
          onChange={(e) => set({ title: e.target.value })}
          className={fieldClass}
        />
      </div>
      {!user && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-email`}>{ADMIN_TEXT.email}</Label>
          <Input
            id={`${id}-email`}
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            value={values.email}
            onChange={(e) => set({ email: e.target.value })}
            className={fieldClass}
          />
        </div>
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
