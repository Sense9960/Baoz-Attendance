// Thin fetch helpers for /api/presence*. Types come from the shared contract only.
import type { ApiError } from "@/lib/presence-contract";
import { COMMON_TEXT } from "@/lib/ui-text";
import { expiredLoginPath } from "./session-paths";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

let signingOut = false;

// Call before signing out on purpose: a request still in flight must not say "expired".
export function markSigningOut(): void {
  signingOut = true;
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError(COMMON_TEXT.offline, 0); // never reached the server
  }
  if (!res.ok) {
    // Session ended (expired, revoked, account locked): back to the sign-in page.
    if (res.status === 401 && !signingOut && typeof window !== "undefined" && window.location.pathname !== "/login") {
      const here = window.location.pathname + window.location.search;
      window.location.assign(expiredLoginPath(here));
    }
    let message = res.statusText;
    try {
      message = ((await res.json()) as ApiError).error ?? message;
    } catch {
      // body was not JSON
    }
    throw new ApiRequestError(message, res.status);
  }
  return (await res.json()) as T;
}
