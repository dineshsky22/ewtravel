// Small pieces shared by the content and product forms.
import "server-only";
import { text, type FieldErrors } from "@/lib/validate";

export const STATUS_OPTIONS = [["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]] as const;

export function readStatus(form: FormData): "draft" | "published" | "archived" {
  const value = form.get("status");
  return value === "published" || value === "archived" ? value : "draft";
}

/** The last part of the page address. Made from the title when the box is empty. */
export function readSlug(form: FormData, title: string, errors: FieldErrors): string {
  const typed = text(form.get("slug"));
  const slug = (typed || title).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  if (!slug) errors.slug = "Enter a page address with English letters or numbers.";
  return slug;
}

/** Postgres error 23505. Drizzle wraps the database error in `cause`. */
export function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}
