"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AdminUser, UpdateUserInput } from "@/lib/account-contract";
import { ADMIN_TEXT, ROLE_TEXT } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { UserForm } from "./UserForm";

type Props = {
  user: AdminUser;
  isSelf: boolean;
  pending: boolean;
  error: string | null;
  // Resolve true on success so the form / confirmation can close.
  onUpdate: (patch: UpdateUserInput) => Promise<boolean>;
  onResetPassword: () => Promise<boolean>;
};

type Mode = "view" | "edit" | "confirmReset" | "confirmLock";

const actionClass = "h-11 flex-1 px-3";

export function UserItem({ user, isSelf, pending, error, onUpdate, onResetPassword }: Props) {
  const [mode, setMode] = useState<Mode>("view");

  async function closeOnSuccess(action: Promise<boolean>) {
    if (await action) setMode("view");
  }

  return (
    <Card className={cn("gap-3 rounded-2xl p-4 shadow-sm", !user.active && "border border-dashed shadow-none ring-0")}>
      <div className="min-w-0">
        <h2 className="truncate text-base font-semibold">
          {user.name}
          {isSelf && <span className="font-normal text-muted-foreground"> ({ADMIN_TEXT.you})</span>}
        </h2>
        {user.title && <p className="truncate text-sm text-muted-foreground">{user.title}</p>}
        <p className="truncate text-sm text-muted-foreground">{user.email}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary">{ROLE_TEXT[user.role]}</Badge>
        {user.showStatus && <Badge variant="outline">{ADMIN_TEXT.onBoard}</Badge>}
        {!user.active && <Badge variant="destructive">{ADMIN_TEXT.locked}</Badge>}
        {user.mustChangePassword && <Badge variant="outline">{ADMIN_TEXT.mustChange}</Badge>}
      </div>

      {mode === "edit" ? (
        <UserForm
          user={user}
          lockRole={isSelf}
          pending={pending}
          onCancel={() => setMode("view")}
          onSubmit={({ name, title, role, showStatus }) =>
            void closeOnSuccess(onUpdate({ name, title, role, showStatus }))
          }
        />
      ) : mode === "view" ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className={actionClass} disabled={pending} onClick={() => setMode("edit")}>
            {ADMIN_TEXT.edit}
          </Button>
          <Button variant="outline" className={actionClass} disabled={pending} onClick={() => setMode("confirmReset")}>
            {ADMIN_TEXT.resetPassword}
          </Button>
          {!isSelf && (
            <Button
              variant={user.active ? "destructive" : "default"}
              className={actionClass}
              disabled={pending}
              onClick={() => (user.active ? setMode("confirmLock") : void onUpdate({ active: true }))}
            >
              {user.active ? ADMIN_TEXT.lock : ADMIN_TEXT.unlock}
            </Button>
          )}
        </div>
      ) : (
        <div role="group" className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-3">
          <p className="text-sm">
            {mode === "confirmLock"
              ? ADMIN_TEXT.confirmLock
              : isSelf
                ? ADMIN_TEXT.confirmResetSelf
                : ADMIN_TEXT.confirmReset}
          </p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              className="h-11 flex-1"
              disabled={pending}
              onClick={() =>
                void closeOnSuccess(mode === "confirmLock" ? onUpdate({ active: false }) : onResetPassword())
              }
            >
              {mode === "confirmLock" ? ADMIN_TEXT.lock : ADMIN_TEXT.resetPassword}
            </Button>
            <Button variant="outline" className="h-11 px-4" disabled={pending} onClick={() => setMode("view")}>
              {ADMIN_TEXT.cancel}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </Card>
  );
}
