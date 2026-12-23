// Sign-in with throttling. Runs for the login form and for direct calls to
// /api/auth/callback/credentials alike. Privacy: never log emails or IPs.
import { CredentialsSignin } from "next-auth";
import { credentialsSchema, type VerifiedUser, verifyCredentials } from "@/lib/auth/credentials";
import { createThrottle, type Throttle } from "@/lib/auth/throttle";

export const LOGIN_THROTTLED_CODE = "throttled";

export class LoginThrottledError extends CredentialsSignin {
  code = LOGIN_THROTTLED_CODE;
}

const WINDOW_MS = 15 * 60_000;

type LoginThrottles = { pair: Throttle; email: Throttle; ip: Throttle };

export function createLoginThrottles(): LoginThrottles {
  return {
    // One person mistyping.
    pair: createThrottle({ limit: 5, windowMs: WINDOW_MS }),
    // One account guessed from many addresses. Higher, so a colleague cannot easily lock the boss out.
    email: createThrottle({ limit: 30, windowMs: WINDOW_MS }),
    // Many accounts guessed from one address. An office shares one IP; successes are refunded.
    ip: createThrottle({ limit: 50, windowMs: WINDOW_MS }),
  };
}

const globalForLogin = globalThis as unknown as { loginThrottles?: LoginThrottles };
const shared = (globalForLogin.loginThrottles ??= createLoginThrottles());

// The last X-Forwarded-For entry is the one added by our own proxy; earlier ones are
// whatever the client sent.
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

// The user, null for wrong credentials, or LoginThrottledError after too many failures.
export async function authorizeLogin(
  input: unknown,
  request: Request,
  throttles: LoginThrottles = shared,
): Promise<VerifiedUser | null> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return null;

  const { email } = parsed.data;
  const ip = clientIp(request);
  const pairKey = `${email}\n${ip}`;
  if (!throttles.pair.take(pairKey) || !throttles.ip.take(ip) || !throttles.email.take(email)) {
    throw new LoginThrottledError();
  }

  const user = await verifyCredentials(parsed.data);
  if (user) {
    throttles.pair.clear(pairKey);
    throttles.ip.refund(ip);
    throttles.email.refund(email);
  }
  return user;
}
