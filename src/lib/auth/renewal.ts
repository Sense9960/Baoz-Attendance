// Auth.js re-signs the session cookie (another 30 days) on every request that reaches the
// middleware. Such a cookie is made from the one the browser sent, so it must never arrive
// next to, or after, a newer one: it would undo a sign-out or a fresh sign-in. OpenNext puts
// middleware cookies after those of a server action, and a prefetch may arrive seconds late.
//
// So only opening or reloading a page renews the session. Its headers arrive before the page
// does, that is, before anything on it can be tapped.
export function mayRenewSession(request: { method: string; headers: Headers; nextUrl: { pathname: string } }): boolean {
  const { method, headers, nextUrl } = request;
  return (
    method === "GET" && // not a server action
    nextUrl.pathname !== "/login" && // about to get a new cookie
    // Navigations ask for HTML; Next.js fetches (prefetch, in-app navigation) send "*/*".
    // Its RSC headers are no help: Next.js hides them from middleware.
    (headers.get("accept") ?? "").includes("text/html") &&
    // Pages the browser loads ahead of time, before the user goes there.
    !/prefetch|prerender/.test(headers.get("sec-purpose") ?? headers.get("purpose") ?? "")
  );
}
