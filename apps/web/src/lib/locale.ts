import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { LOCALE_COOKIE, type Locale } from "./i18n";

/** The language chosen with the switch in the header. English by default. */
export const getLocale = cache(async (): Promise<Locale> => ((await cookies()).get(LOCALE_COOKIE)?.value === "ms" ? "ms" : "en"));
