"use client";

import { UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AdminUser,
  AdminUserList,
  AdminUserWithPassword,
  CreateUserInput,
  UpdateUserInput,
} from "@/lib/account-contract";
import { ADMIN_TEXT } from "@/lib/ui-text";
import { adminErrorMessage, upsertUser } from "./admin-logic";
import { ApiRequestError, apiJson } from "./api-client";
import { PasswordReveal } from "./PasswordReveal";
import { UserForm, type UserFormValues } from "./UserForm";
import { UserItem } from "./UserItem";

const URL_USERS = "/api/admin/users";
const NEW = "new"; // busy / error key of the create form

export function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [reveal, setReveal] = useState<AdminUserWithPassword | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setUsers((await apiJson<AdminUserList>(URL_USERS)).users);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (reveal) window.scrollTo({ top: 0 });
  }, [reveal]);

  async function run(key: string, task: () => Promise<void>): Promise<boolean> {
    setBusy(key);
    setError(null);
    try {
      await task();
      return true;
    } catch (err) {
      const status = err instanceof ApiRequestError ? err.status : undefined;
      setError({ key, message: adminErrorMessage(status, err instanceof Error ? err.message : "") });
      return false;
    } finally {
      setBusy(null);
    }
  }

  function showPassword(result: AdminUserWithPassword) {
    setUsers((list) => upsertUser(list ?? [], result.user));
    setReveal(result);
  }

  async function create(values: UserFormValues) {
    const body: CreateUserInput = values;
    const ok = await run(NEW, async () =>
      showPassword(await apiJson<AdminUserWithPassword>(URL_USERS, { method: "POST", body: JSON.stringify(body) })),
    );
    if (ok) setCreating(false);
  }

  const update = (id: string, patch: UpdateUserInput) =>
    run(id, async () => {
      const saved = await apiJson<AdminUser>(`${URL_USERS}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setUsers((list) => upsertUser(list ?? [], saved));
    });

  const resetPassword = (id: string) =>
    run(id, async () =>
      showPassword(
        await apiJson<AdminUserWithPassword>(`${URL_USERS}/${encodeURIComponent(id)}/reset-password`, {
          method: "POST",
        }),
      ),
    );

  if (loadFailed) {
    return (
      <Card className="items-start gap-2 rounded-2xl p-4">
        <p role="alert" className="text-sm text-destructive">
          {ADMIN_TEXT.loadError}
        </p>
        <Button variant="outline" className="h-11 px-4" onClick={() => void load()}>
          {ADMIN_TEXT.retry}
        </Button>
      </Card>
    );
  }

  if (!users) {
    return (
      <Skeleton className="h-40 rounded-2xl" aria-busy="true">
        <span className="sr-only">{ADMIN_TEXT.loading}</span>
      </Skeleton>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {reveal && <PasswordReveal key={reveal.password} result={reveal} onClose={() => setReveal(null)} />}

      {creating ? (
        <Card className="gap-3 rounded-2xl p-4 shadow-sm">
          <h2 className="text-base font-semibold">{ADMIN_TEXT.newUser}</h2>
          <UserForm pending={busy === NEW} onSubmit={(v) => void create(v)} onCancel={() => setCreating(false)} />
          {error?.key === NEW && (
            <p role="alert" className="text-sm text-destructive">
              {error.message}
            </p>
          )}
        </Card>
      ) : (
        <Button size="lg" className="h-12 gap-2 rounded-xl text-base" onClick={() => setCreating(true)}>
          <UserPlus aria-hidden className="size-5" />
          {ADMIN_TEXT.newUser}
        </Button>
      )}

      {users.map((user) => (
        <UserItem
          key={user.id}
          user={user}
          isSelf={user.id === currentUserId}
          pending={busy !== null}
          error={error?.key === user.id ? error.message : null}
          onUpdate={(patch) => update(user.id, patch)}
          onResetPassword={() => resetPassword(user.id)}
        />
      ))}
    </div>
  );
}
