import { SearchPanel } from "@/components/search/search-panel";
import { SEARCH_TABS, todayMY, type SearchTab } from "@/lib/search";

const HEADINGS: Record<SearchTab, string> = {
  flights: "Search flights",
  hotels: "Find a hotel",
  packages: "Holiday packages",
  activities: "Things to do",
  transport: "Airport transfers and transport",
};

/** The page behind each main menu link: its own search form, with room for featured products later. */
export function ProductLanding({ tab }: { tab: SearchTab }) {
  const info = SEARCH_TABS.find((t) => t.key === tab)!;
  return (
    <main id="main">
      <section className="bg-gradient-to-br from-sky-900 to-sky-700 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:px-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{HEADINGS[tab]}</h1>
            <p className="mt-2 text-sky-100">{info.blurb}</p>
          </div>
          <SearchPanel today={todayMY()} initialTab={tab} single />
        </div>
      </section>
    </main>
  );
}
