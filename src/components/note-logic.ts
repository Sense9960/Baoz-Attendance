import type { Status } from "@/lib/presence-contract";

type Input = {
  status: Status | null; // saved status
  nextStatus: Status;
  saved: string; // saved note
  draft: string; // text in the note field
};

// The note to send when the user did not press "Lưu ghi chú": an old note does not
// follow a new status, but newly typed text is never lost.
export function noteForSave({ status, nextStatus, saved, draft }: Input): string {
  const typed = draft.trim();
  if (status === nextStatus) return typed ? draft : saved;
  return typed && typed !== saved ? draft : "";
}
