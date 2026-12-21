"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { LOCALE_COOKIE } from "@/lib/i18n";

export async function setLocale(form: FormData): Promise<void> {
  (await cookies()).set(LOCALE_COOKIE, form.get("locale") === "ms" ? "ms" : "en", {
    path: "/",
    sameSite: "lax",
    maxAge: 365 * 24 * 60 * 60,
  });
  revalidatePath("/", "layout");
}
