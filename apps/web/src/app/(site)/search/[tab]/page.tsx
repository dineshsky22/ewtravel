import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchPanel } from "@/components/search/search-panel";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { checkSearch, describeSearch, isSearchTab, SEARCH_TABS, todayMY, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Search | EW Travel", robots: { index: false } };

export default async function SearchPage({ params, searchParams }: {
  params: Promise<{ tab: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tab } = await params;
  if (!isSearchTab(tab)) notFound();
  const raw: Params = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const today = todayMY();
  const locale = await getLocale();
  const t = makeT(locale);
  const { values, errors } = checkSearch(tab, raw, today, t);
  const ok = Object.keys(errors).length === 0;
  const label = SEARCH_TABS.find((s) => s.key === tab)!.label;

  return (
    <main id="main" className="flex-1">
      <section className="bg-sky-900">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <SearchPanel today={today} locale={locale} initialTab={tab} initialValues={ok ? values : { ...raw, ...pick(values, raw) }} initialErrors={errors} />
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {ok ? (
          <>
            <h1 className="text-2xl font-semibold">{t(label)}</h1>
            <p className="mt-1 text-slate-600">{describeSearch(tab, values, t, locale)}</p>
            {/* Results come from the supplier connections, which are built in their own tasks. */}
            <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <p className="font-medium">{t("Live results are coming soon.")}</p>
              <p className="mt-2 text-slate-600">
                {t("We are connecting our suppliers. Create an account to be ready to book.")}{" "}
                <Link href="/signup" className="text-sky-800 underline">{t("Create an account")}</Link>
              </p>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{t("Check your search")}</h1>
            <p className="mt-1 text-slate-600">{t("Some details need fixing. They are marked in the form above.")}</p>
          </>
        )}
      </section>
    </main>
  );
}

/** Keeps what the visitor typed in text boxes, so a mistake does not clear the form. */
function pick(values: Params, raw: Params): Params {
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== "" || raw[k] === undefined));
}
