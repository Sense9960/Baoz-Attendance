"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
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
    // signIn throws a redirect on success; only wrong credentials are handled here.
    if (err instanceof AuthError) return { error: LOGIN_TEXT.invalid };
    throw err;
  }
}
