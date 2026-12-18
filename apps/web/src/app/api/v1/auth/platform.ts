import type { FieldErrors } from "@/lib/validate";

/** The API sign-in routes are for the apps. The website signs in through its own forms. */
export function appPlatform(value: unknown, errors: FieldErrors): "ios" | "android" | null {
  if (value === "ios" || value === "android") return value;
  errors.platform = "Use ios or android.";
  return null;
}
