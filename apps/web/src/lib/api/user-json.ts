import type { AuthUser } from "@/lib/auth/service";

/** The account as the apps see it. */
export function userJson(user: AuthUser) {
  return {
    id: user.id,
    kind: user.kind,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    locale: user.locale,
    emailVerified: user.emailVerifiedAt !== null,
    ...(user.kind === "staff" ? { roles: user.roles, permissions: [...user.permissions].sort() } : {}),
  };
}
