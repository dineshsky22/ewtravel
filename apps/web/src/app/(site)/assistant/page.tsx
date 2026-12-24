import type { Metadata } from "next";
import Link from "next/link";
import { AssistantChat } from "@/components/assistant/chat";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = {
  title: "Trip planner | EW Travel",
  description: "Ask our travel assistant for destination ideas, day-by-day plans, budgets and activities, with links to trips you can book.",
};

export default async function AssistantPage() {
  const locale = await getLocale();
  const t = makeT(locale);
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{t("Trip planner")}</h1>
      <p className="text-slate-700">{t("Ask for destination ideas, a day-by-day plan, a budget or things to do. Prices of our listings are shown as they are; other costs are estimates.")}</p>
      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
        {t("In an emergency, do not wait for the assistant.")} <Link href="/sos" className="font-semibold underline">{t("Open the SOS numbers")}</Link>
      </p>
      <AssistantChat
        locale={locale}
        labels={{
          placeholder: t("Ask about your next trip"), send: t("Send"), thinking: t("Planning…"), error: t("Something went wrong. Try again."),
          sos: t("Official emergency numbers"), openSos: t("Open the SOS page"), examples: t("Try one of these:"), you: t("You"), assistant: t("Assistant"),
          prompts: [t("Plan 3 days in Bali"), t("Ideas for a family holiday in Malaysia"), t("5 days in Japan on RM 6000")],
        }}
      />
    </main>
  );
}
