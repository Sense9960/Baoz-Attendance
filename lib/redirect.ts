// Turns a callbackUrl (relative or absolute) into a safe path on this site.
// Keeps only path + query, so it can never send the user to another host.
export function safeCallbackPath(raw: unknown): string {
  if (typeof raw !== "string" || raw === "") return "/";
  try {
    const url = new URL(raw, "http://local.invalid");
    const path = url.pathname + url.search;
    if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/login")) return "/";
    return path;
  } catch {
    return "/";
  }
}
