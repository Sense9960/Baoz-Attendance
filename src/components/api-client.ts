// Thin fetch helpers for /api/presence*. Types come from the shared contract only.
import type { ApiError } from "@/lib/presence-contract";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!res.ok) {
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
