// Countries for nationality fields, by ISO 3166-1 alpha-2 code. Names come from the browser or server's own
// language data, so they need no upkeep here.
const CODES = (
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY " +
  "CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI " +
  "KP KR XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK " +
  "PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO " +
  "TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW"
).split(" ");

const names = new Intl.DisplayNames(["en"], { type: "region" });

/** [code, name], Malaysia first, then by name. */
export const COUNTRIES: readonly (readonly [string, string])[] = [
  ["MY", "Malaysia"] as const,
  ...CODES.filter((c) => c !== "MY").map((c) => [c, names.of(c) ?? c] as const).sort((a, b) => a[1].localeCompare(b[1])),
];

export const isCountry = (code: string) => CODES.includes(code);

/** The ISO code for an English country name, or for the last part of "City, Country". Null when unknown. */
export function countryCodeOf(place: string | null | undefined): string | null {
  const name = place?.split(",").pop()?.trim().toLowerCase();
  if (!name) return null;
  return COUNTRIES.find(([, n]) => n.toLowerCase() === name)?.[0] ?? null;
}
