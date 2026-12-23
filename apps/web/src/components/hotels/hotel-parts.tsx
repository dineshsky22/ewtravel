// Small pieces for hotel pages. No hooks, so server and browser pages can both use them.
import type { RoomOption } from "@/lib/hotels/types";
import type { T } from "@/lib/i18n";
import type { RoomRequest } from "@/lib/search";

export function Stars({ n }: { n: number }) {
  return <span aria-label={`${n} stars`} className="text-amber-500">{"★".repeat(n)}</span>;
}

export function describeGroup(r: RoomRequest, t: T): string {
  const adults = t(r.adults === 1 ? "{n} adult" : "{n} adults", { n: r.adults });
  if (!r.children) return adults;
  const ages = r.ages.map((a) => (a === 0 ? t("under 1") : String(a))).join(", ");
  return `${adults}, ${t(r.children === 1 ? "{n} child" : "{n} children", { n: r.children })} (${t("age")} ${ages})`;
}

export function boardText(o: RoomOption, t: T) {
  return o.board === "breakfast" ? t("Breakfast included") : t("Room only");
}

