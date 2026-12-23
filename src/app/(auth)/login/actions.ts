"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
import { LoginThrottledError } from "@/lib/auth/login";
import { safeCallbackPath } from "@/lib/auth/redirect";
import { LOGIN_TEXT } from "@/lib/ui-text";

export type LoginState = { error?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: safeCallbackPath(formData.get("callbackUrl")),
    });
    return {};
  } catch (err) {
    // signIn throws a redirect on success; only failed sign-ins are handled here.
    if (err instanceof LoginThrottledError) return { error: LOGIN_TEXT.throttled };
    if (err instanceof AuthError) return { error: LOGIN_TEXT.invalid };
    throw err;
  }
}
