// Sign-in address for a session that ended; the login page checks callbackUrl before using it.
export function expiredLoginPath(from: string): string {
  return `/login?expired=1&callbackUrl=${encodeURIComponent(from)}`;
}
