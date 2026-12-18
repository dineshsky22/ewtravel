// Who is signed in for this request. The website uses a cookie; the mobile apps send "Authorization: Bearer <token>".
// Check access here in every page, server action and API route: a check in a layout does not protect actions.
import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Permission } from "./permissions";
import { userForSessionToken, type AuthUser } from "./service";

export const SESSION_COOKIE = "ewt_session";

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The raw session token from the cookie or the Authorization header. */
export const currentToken = cache(async (): Promise<string | null> => {
  const bearer = (await headers()).get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  return bearer ?? (await cookies()).get(SESSION_COOKIE)?.value ?? null;
});

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = await currentToken();
  return token ? userForSessionToken(token) : null;
});

/** For customer pages: sends signed-out visitors to the login page and back afterwards. */
export async function requireUser(returnTo: string): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** For the staff admin. Signed-out visitors go to the login page; customers get a 404. */
export async function requireStaff(permission: Permission = "admin.access"): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.kind !== "staff" || !user.permissions.has("admin.access")) notFound();
  if (!user.permissions.has(permission)) redirect("/admin/no-access");
  return user;
}
