"use server";
// Website forms for sign up, login, password and profile. The mobile apps use /api/v1/auth instead.
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { clearSessionCookie, currentToken, getCurrentUser, setSessionCookie } from "@/lib/auth/current";
import {
  authenticate, changePassword, createSession, registerCustomer, requestPasswordReset, resetPassword, revokeSession,
  sendEmailVerification, verifyEmail,
} from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";
import {
  checkEmail, checkLocale, checkName, checkNewPassword, checkPhone, hasErrors, safeNextPath, text, type FieldErrors,
} from "@/lib/validate";

export type FormState = { errors?: FieldErrors; message?: string; success?: string; values?: Record<string, string> } | undefined;

function landingFor(kind: "customer" | "staff") {
  return kind === "staff" ? "/admin" : "/account";
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const errors: FieldErrors = {};
  const fullName = checkName(form.get("fullName"), errors);
  const email = checkEmail(form.get("email"), errors);
  const phone = checkPhone(form.get("phone"), errors);
  const password = checkNewPassword(form.get("password"), errors);
  if (form.get("terms") !== "on") errors.terms = "Please accept the terms to continue.";
  const values = { fullName, email, phone: phone ?? "" };
  if (hasErrors(errors)) return { errors, values };

  const info = await requestInfo();
  const result = await registerCustomer({ fullName, email, password, phone, locale: checkLocale(form.get("locale")) }, info);
  if (!result.ok) {
    return { errors: { email: "An account with this email already exists. Log in or reset your password." }, values };
  }
  const session = await createSession(result.userId, "customer", "web", info);
  await setSessionCookie(session.token, session.expiresAt);
  redirect(safeNextPath(form.get("next"), "/account?welcome=1"));
}

export async function logIn(_prev: FormState, form: FormData): Promise<FormState> {
  const errors: FieldErrors = {};
  const email = checkEmail(form.get("email"), errors);
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  if (!password) errors.password = "Enter your password.";
  if (hasErrors(errors)) return { errors, values: { email } };

  const info = await requestInfo();
  const result = await authenticate(email, password, info);
  if (!result.ok) {
    return {
      message: result.error === "locked"
        ? "Too many attempts. Wait 15 minutes, or reset your password."
        : "The email or password is not right.",
      values: { email },
    };
  }
  const session = await createSession(result.userId, result.kind, "web", info);
  await setSessionCookie(session.token, session.expiresAt);
  redirect(safeNextPath(form.get("next"), landingFor(result.kind)));
}

export async function logOut(): Promise<void> {
  const token = await currentToken();
  if (token) await revokeSession(token);
  await clearSessionCookie();
  redirect("/");
}

export async function forgotPassword(_prev: FormState, form: FormData): Promise<FormState> {
  const errors: FieldErrors = {};
  const email = checkEmail(form.get("email"), errors);
  if (hasErrors(errors)) return { errors, values: { email } };
  await requestPasswordReset(email, await requestInfo());
  // The same answer whether or not the account exists.
  return { success: "If an account uses this email, we have sent a link to reset the password. It works for 1 hour." };
}

export async function setNewPassword(_prev: FormState, form: FormData): Promise<FormState> {
  const errors: FieldErrors = {};
  const password = checkNewPassword(form.get("password"), errors);
  if (!errors.password && form.get("confirm") !== password) errors.confirm = "The two passwords do not match.";
  if (hasErrors(errors)) return { errors };
  const ok = await resetPassword(text(form.get("token")), password, await requestInfo());
  if (!ok) return { message: "This link has expired or was already used. Ask for a new one." };
  await clearSessionCookie();
  redirect("/login?reset=1");
}

export async function updateProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const errors: FieldErrors = {};
  const fullName = checkName(form.get("fullName"), errors);
  const phone = checkPhone(form.get("phone"), errors);
  const locale = checkLocale(form.get("locale"));
  const values = { fullName, phone: phone ?? "", locale };
  if (hasErrors(errors)) return { errors, values };

  await getDb().update(users).set({ fullName, phone, locale }).where(eq(users.id, user.id));
  await audit({
    actorId: user.id, action: "user.profile_updated", entityType: "user", entityId: user.id,
    before: { fullName: user.fullName, phone: user.phone, locale: user.locale }, after: { fullName, phone, locale },
  });
  revalidatePath("/account");
  return { success: "Saved.", values };
}

export async function updatePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const token = await currentToken();
  if (!user || !token) redirect("/login?next=/account");
  const errors: FieldErrors = {};
  const current = typeof form.get("current") === "string" ? (form.get("current") as string) : "";
  if (!current) errors.current = "Enter your current password.";
  const next = checkNewPassword(form.get("password"), errors);
  if (!errors.password && form.get("confirm") !== next) errors.confirm = "The two passwords do not match.";
  if (hasErrors(errors)) return { errors };

  const ok = await changePassword(user.id, current, next, token, await requestInfo());
  if (!ok) return { errors: { current: "Your current password is not right." } };
  return { success: "Password changed. You were signed out on your other devices." };
}

export async function resendVerification(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  if (!user.emailVerifiedAt) await sendEmailVerification(user.id, user.email);
  return { success: "We have sent the link again. Check your inbox." };
}

export async function confirmEmail(_prev: FormState, form: FormData): Promise<FormState> {
  const ok = await verifyEmail(text(form.get("token")));
  if (!ok) return { message: "This link has expired or was already used. Sign in and ask for a new one from your account page." };
  revalidatePath("/account");
  return { success: "Thank you. Your email is confirmed." };
}
