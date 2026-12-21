// Small input checks shared by the website forms and the API. Messages are shown to customers.

export type FieldErrors = Partial<Record<string, string>>;

export const PASSWORD_MIN = 10;
const PASSWORD_MAX = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function checkEmail(value: unknown, errors: FieldErrors, field = "email"): string {
  const email = text(value).toLowerCase();
  if (!email) errors[field] = "Enter your email address.";
  else if (email.length > 254 || !EMAIL_RE.test(email)) errors[field] = "Enter a valid email address.";
  return email;
}

/** Not trimmed: spaces are allowed in passwords. */
export function checkNewPassword(value: unknown, errors: FieldErrors, field = "password"): string {
  const password = typeof value === "string" ? value : "";
  if (password.length < PASSWORD_MIN) errors[field] = `Use at least ${PASSWORD_MIN} characters.`;
  else if (password.length > PASSWORD_MAX) errors[field] = `Use at most ${PASSWORD_MAX} characters.`;
  return password;
}

export function checkName(value: unknown, errors: FieldErrors, field = "fullName"): string {
  const name = text(value).replace(/\s+/g, " ");
  if (name.length < 2) errors[field] = "Enter your full name.";
  else if (name.length > 120) errors[field] = "Use at most 120 characters.";
  return name;
}

/** Optional. Digits, spaces, dashes and a leading plus, for example +60 12-345 6789. */
export function checkPhone(value: unknown, errors: FieldErrors, field = "phone"): string | null {
  const phone = text(value);
  if (!phone) return null;
  if (!/^\+?[0-9][0-9 -]{6,19}$/.test(phone)) errors[field] = "Enter a valid phone number, for example +60 12-345 6789.";
  return phone;
}

export function checkLocale(value: unknown): "en" | "ms" {
  return value === "ms" ? "ms" : "en";
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Only same-site paths, so a login link cannot send people to another website. */
export function safeNextPath(value: unknown, fallback: string): string {
  const path = text(value);
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\") || /[\u0000-\u001f]/.test(path)) return fallback;
  return path;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** A page on this site or an https address. Anything else, such as "javascript:", is refused. Empty gives null. */
export function checkLink(value: unknown, errors: FieldErrors, field: string): string | null {
  const link = text(value);
  if (!link) return null;
  const internal = safeNextPath(link, "") === link;
  if (link.length > 500 || (!internal && !(link.startsWith("https://") && URL.canParse(link)))) {
    errors[field] = "Use a page on this site, for example /packages, or an address that starts with https://.";
  }
  return link;
}
