"use client";
// The five-tab search panel on the homepage and product pages.
// Each tab is a plain GET form to /search/<tab>, so it works without JavaScript and a search can be bookmarked or shared.
// With JavaScript, the fields are checked here first with the same rules the search page uses.
import { useId, useRef, useState } from "react";
import { makeT, type Locale, type T } from "@/lib/i18n";
import { airportName } from "@/lib/airports";
import { AirportInput } from "./airport-input";
import {
  addDays, CABINS, checkSearch, hotelRooms, legSuffix, MAX_DAYS_AHEAD, MAX_LEGS, MAX_ROOMS, ROOM_LIMITS, SEARCH_TABS, type RoomRequest, type Errors, type Params, type SearchTab,
} from "@/lib/search";

// Same drawings as the homepage tiles.
const TAB_ICONS: Record<SearchTab, string> = {
  flights: "M2 16l20-6-20-6 3 6-3 6zm3-6h9",
  hotels: "M3 20V6h11v14M14 10h7v10M6 9h2M6 13h2M10 9h1M10 13h1M17 13h1M17 16h1M2 20h20",
  packages: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
  activities: "M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.4l1.1-6L3.4 9.3l6-.8z",
  transport: "M4 16V8a3 3 0 013-3h10a3 3 0 013 3v8M4 16h16v3H4zM7 19v2M17 19v2M4 11h16",
};

type Props = {
  today: string;
  locale: Locale;
  initialTab?: SearchTab;
  initialValues?: Params;
  initialErrors?: Errors;
  /** Product pages show only their own tab. */
  single?: boolean;
};

export function SearchPanel({ today, locale, initialTab = "flights", initialValues = {}, initialErrors = {}, single = false }: Props) {
  const [tab, setTab] = useState<SearchTab>(initialTab);
  const [errors, setErrors] = useState<Partial<Record<SearchTab, Errors>>>({ [initialTab]: initialErrors });
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const t9n = makeT(locale);
  const tabs = single ? SEARCH_TABS.filter((t) => t.key === initialTab) : SEARCH_TABS;

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const next = e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(tabs[next]!.key);
    tabRefs.current[next]?.focus();
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>, key: SearchTab) {
    const params = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
    const result = checkSearch(key, params, today, t9n);
    setErrors((prev) => ({ ...prev, [key]: result.errors }));
    const first = Object.keys(result.errors)[0];
    if (first) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }

  return (
    // A slowly moving gold border and glow, with a plane flying along the line under the tabs.
    <div className="search-frame relative rounded-3xl p-[2px] shadow-2xl shadow-sky-950/25">
      <div aria-hidden="true" className="search-glow pointer-events-none absolute -inset-2 rounded-[2rem] opacity-50 blur-2xl" />
      <div className="relative rounded-[calc(1.5rem-2px)] bg-white text-slate-900">
      {single ? null : (
        <div className="relative flex items-center justify-between gap-4 px-3 py-3 sm:px-5">
          <div aria-hidden="true" className="search-route pointer-events-none absolute inset-x-4 bottom-0 h-px">
            <svg viewBox="0 0 24 24" className="search-plane absolute -top-[7px] h-3.5 w-3.5 text-orange-400" fill="currentColor"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)" /></svg>
          </div>
          <div role="tablist" aria-label={t9n("What do you want to book?")} className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {tabs.map((t, i) => (
            <button
              key={t.key}
              ref={(el) => { tabRefs.current[i] = el; }}
              type="button"
              role="tab"
              id={`${id}-tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls={`${id}-panel-${t.key}`}
              tabIndex={tab === t.key ? 0 : -1}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className="flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-slate-500 transition-all hover:bg-slate-100 hover:text-sky-900 aria-selected:bg-sky-900 aria-selected:text-white aria-selected:shadow-md aria-selected:shadow-sky-900/20"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="tab-icon h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={TAB_ICONS[t.key]} /></svg>
              {t9n(t.label)}
            </button>
          ))}
          </div>
          <p className="hidden shrink-0 items-center gap-2 text-xs font-medium text-slate-500 lg:flex">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="M9 12l2 2 4-4" /></svg>
            {t9n("Secure payment")} · {t9n("Card, FPX and GrabPay")}
          </p>
        </div>
      )}
      {tabs.map((t) => {
        const values = t.key === initialTab ? initialValues : {};
        const err = errors[t.key] ?? {};
        return (
          <div
            key={t.key}
            role={single ? undefined : "tabpanel"}
            id={`${id}-panel-${t.key}`}
            aria-labelledby={single ? undefined : `${id}-tab-${t.key}`}
            hidden={tab !== t.key}
            className="panel-in p-5 sm:p-7"
          >
            <form method="get" action={`/search/${t.key}`} noValidate onSubmit={(e) => onSubmit(e, t.key)} aria-label={`${t9n("Search")}: ${t9n(t.label)}`}>
              {t.key === "flights" ? <FlightFields id={id} v={values} err={err} today={today} t={t9n} locale={locale} /> : null}
              {t.key === "hotels" ? <HotelFields id={id} v={values} err={err} today={today} t={t9n} locale={locale} /> : null}
              {t.key === "packages" ? <PackageFields id={id} v={values} err={err} today={today} t={t9n} locale={locale} /> : null}
              {t.key === "activities" ? <ActivityFields id={id} v={values} err={err} today={today} t={t9n} locale={locale} /> : null}
              {t.key === "transport" ? <TransportFields id={id} v={values} err={err} today={today} t={t9n} locale={locale} /> : null}
            </form>
          </div>
        );
      })}
      </div>
    </div>
  );
}

type FieldsProps = { id: string; v: Params; err: Errors; today: string; t: T; locale: Locale };

function Field({ id, name, label, error, className = "", children }: {
  id: string; name: string; label: string; error?: string; className?: string;
  children: (props: { id: string; name: string; "aria-invalid"?: true; "aria-describedby"?: string; className: string }) => React.ReactNode;
}) {
  const fieldId = `${id}-${name}`;
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={fieldId} className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</label>
      {children({
        id: fieldId,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${fieldId}-error` : undefined,
        className: "h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base outline-none transition focus:border-sky-700 focus:bg-white focus:ring-4 focus:ring-sky-700/10 aria-invalid:border-red-600",
      })}
      {error ? <p id={`${fieldId}-error`} className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

function Count({ id, name, label, min, max, value, error }: { id: string; name: string; label: string; min: number; max: number; value: string | undefined; error?: string }) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <Field id={id} name={name} label={label} error={error}>
      {(p) => (
        <select {...p} defaultValue={value ?? String(min)}>
          {options.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      )}
    </Field>
  );
}

function SearchButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="submit" className="btn-shine group relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-sky-900 to-sky-700 px-7 font-semibold text-white shadow-lg shadow-sky-900/25 transition hover:from-sky-800 hover:to-sky-600 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 sm:mt-5">
      {children}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  );
}

const lastDay = (today: string) => addDays(today, MAX_DAYS_AHEAD);

function FlightFields({ id, v, err, today, t }: FieldsProps) {
  const [trip, setTrip] = useState(v.trip === "oneway" || v.trip === "multi" ? v.trip : "return");
  const [legs, setLegs] = useState(Math.min(MAX_LEGS, Math.max(2, Number(v.legs) || 2)));
  const [depart, setDepart] = useState(v.depart ?? "");
  const airport = (name: string, label: string) => (
    <Field id={id} name={name} label={label} error={err[name]}>
      {(p) => <AirportInput input={p} defaultValue={airportName(v[name])} placeholder={t("City or airport code")} />}
    </Field>
  );
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <legend className="sr-only">{t("Trip type")}</legend>
        {[["return", "Return"], ["oneway", "One-way"], ["multi", "Multi-city"]].map(([value, text]) => (
          <label key={value} className="flex items-center gap-2">
            <input type="radio" name="trip" value={value} checked={trip === value} onChange={() => setTrip(value!)} className="accent-sky-700" />
            {t(text!)}
          </label>
        ))}
      </fieldset>
      {trip === "multi" ? (
        <div className="flex flex-col gap-3">
          <input type="hidden" name="legs" value={legs} />
          {Array.from({ length: legs }, (_, k) => {
            const n = legSuffix(k + 1);
            return (
              <fieldset key={k} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
                <legend className="mb-1 text-sm font-semibold text-slate-700">{t("Flight {n}", { n: k + 1 })}</legend>
                {airport(`from${n}`, t("From"))}
                {airport(`to${n}`, t("To"))}
                <Field id={id} name={`depart${n}`} label={t("Depart")} error={err[`depart${n}`]}>
                  {(p) => <input {...p} type="date" min={today} max={lastDay(today)} defaultValue={v[`depart${n}`]} />}
                </Field>
                {k === legs - 1 && legs > 2 ? (
                  <button type="button" onClick={() => setLegs(legs - 1)} className="h-11 self-end rounded-md px-3 text-sm text-slate-600 underline hover:text-slate-900">
                    {t("Remove")}
                  </button>
                ) : <span aria-hidden className="hidden lg:block lg:w-16" />}
              </fieldset>
            );
          })}
          {legs < MAX_LEGS ? (
            <button type="button" onClick={() => setLegs(legs + 1)} className="self-start rounded-full border border-sky-700/40 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-50">
              + {t("Add another flight")}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {airport("from", t("From"))}
          {airport("to", t("To"))}
          <Field id={id} name="depart" label={t("Depart")} error={err.depart}>
            {(p) => <input {...p} type="date" min={today} max={lastDay(today)} value={depart} onChange={(e) => setDepart(e.target.value)} />}
          </Field>
          {trip === "return" ? (
            <Field id={id} name="return" label={t("Return")} error={err.return}>
              {(p) => <input {...p} type="date" min={depart || today} max={lastDay(today)} defaultValue={v.return} />}
            </Field>
          ) : null}
        </div>
      )}
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Count id={id} name="adults" label={t("Adults (12+)")} min={1} max={9} value={v.adults} error={err.adults} />
        <Count id={id} name="children" label={t("Children (2–11)")} min={0} max={8} value={v.children} error={err.children} />
        <Count id={id} name="infants" label={t("Infants (under 2)")} min={0} max={9} value={v.infants} error={err.infants} />
        <Field id={id} name="cabin" label={t("Cabin")} error={err.cabin}>
          {(p) => (
            <select {...p} defaultValue={v.cabin ?? "economy"}>
              {Object.entries(CABINS).map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
            </select>
          )}
        </Field>
        <SearchButton>{t("Search flights")}</SearchButton>
      </div>
    </div>
  );
}

function HotelFields({ id, v, err, today, t }: FieldsProps) {
  const [checkin, setCheckin] = useState(v.checkin ?? "");
  const [rooms, setRooms] = useState<RoomRequest[]>(() => (v.rooms ? hotelRooms(v) : [{ adults: 2, children: 0, ages: [] }]));
  const setRoom = (i: number, patch: Partial<RoomRequest>) => setRooms(rooms.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const select = "h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base outline-none transition focus:border-sky-700 focus:bg-white focus:ring-4 focus:ring-sky-700/10 aria-invalid:border-red-600";
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <Field id={id} name="destination" label={t("Destination")} error={err.destination}>
          {(p) => <input {...p} defaultValue={v.destination} placeholder={t("City, area or hotel name")} maxLength={100} />}
        </Field>
        <Field id={id} name="checkin" label={t("Check-in")} error={err.checkin}>
          {(p) => <input {...p} type="date" min={today} max={lastDay(today)} value={checkin} onChange={(e) => setCheckin(e.target.value)} />}
        </Field>
        <Field id={id} name="checkout" label={t("Check-out")} error={err.checkout}>
          {(p) => <input {...p} type="date" min={checkin ? addDays(checkin, 1) : addDays(today, 1)} max={addDays(lastDay(today), 30)} defaultValue={v.checkout} />}
        </Field>
      </div>
      <input type="hidden" name="rooms" value={rooms.length} />
      <div className="flex flex-col gap-3">
        {rooms.map((r, i) => {
          const n = i + 1;
          const ageError = err[`ages${n}`];
          return (
            <fieldset key={i} className="flex flex-wrap items-end gap-3">
              <legend className="mb-1 text-sm font-semibold text-slate-700">{t("Room {n}", { n })}</legend>
              <label className="flex w-28 flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t("Adults")}
                <select name={`a${n}`} value={r.adults} onChange={(e) => setRoom(i, { adults: Number(e.target.value) })} aria-invalid={err[`a${n}`] ? true : undefined} className={select}>
                  {Array.from({ length: ROOM_LIMITS.adults }, (_, k) => k + 1).map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className="flex w-28 flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t("Children")}
                <select name={`c${n}`} value={r.children} onChange={(e) => {
                  const c = Number(e.target.value);
                  setRoom(i, { children: c, ages: Array.from({ length: c }, (_, k) => r.ages[k] ?? -1) });
                }} className={select}>
                  {Array.from({ length: ROOM_LIMITS.children + 1 }, (_, k) => k).map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              {r.ages.map((age, k) => (
                <label key={k} className="flex w-32 flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t("Age of child {n}", { n: k + 1 })}
                  <select value={age} onChange={(e) => setRoom(i, { ages: r.ages.map((x, j) => (j === k ? Number(e.target.value) : x)) })}
                    aria-invalid={ageError && age < 0 ? true : undefined} className={select}>
                    <option value={-1}>{t("Choose")}</option>
                    {Array.from({ length: 18 }, (_, x) => x).map((x) => <option key={x} value={x}>{x === 0 ? t("Under 1") : x}</option>)}
                  </select>
                </label>
              ))}
              <input type="hidden" name={`ages${n}`} value={r.ages.filter((x) => x >= 0).join(",")} />
              {rooms.length > 1 ? (
                <button type="button" onClick={() => setRooms(rooms.filter((_, k) => k !== i))} className="h-11 px-2 text-sm text-slate-600 underline hover:text-slate-900">
                  {t("Remove")}
                </button>
              ) : null}
              {ageError ? <p className="w-full text-sm text-red-700">{ageError}</p> : null}
            </fieldset>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {rooms.length < MAX_ROOMS ? (
          <button type="button" onClick={() => setRooms([...rooms, { adults: 2, children: 0, ages: [] }])}
            className="rounded-full border border-sky-700/40 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-50">
            + {t("Add a room")}
          </button>
        ) : <span />}
        <SearchButton>{t("Search hotels")}</SearchButton>
      </div>
    </div>
  );
}

function PackageFields({ id, v, err, today, t, locale }: FieldsProps) {
  // The next 12 months, starting with this one.
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + i);
    return { value: d.toISOString().slice(0, 7), text: d.toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", { month: "long", year: "numeric", timeZone: "UTC" }) };
  });
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
      <Field id={id} name="destination" label={t("Where to?")} error={err.destination}>
        {(p) => <input {...p} defaultValue={v.destination} placeholder={t("Country or city, for example Japan")} maxLength={100} />}
      </Field>
      <Field id={id} name="month" label={t("When")} error={err.month}>
        {(p) => (
          <select {...p} defaultValue={v.month ?? ""}>
            <option value="">{t("Any month")}</option>
            {months.map((m) => <option key={m.value} value={m.value}>{m.text}</option>)}
          </select>
        )}
      </Field>
      <Count id={id} name="travellers" label={t("Travellers")} min={1} max={20} value={v.travellers ?? "2"} error={err.travellers} />
      <SearchButton>{t("Find packages")}</SearchButton>
    </div>
  );
}

function ActivityFields({ id, v, err, today, t }: FieldsProps) {
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
      <Field id={id} name="destination" label={t("Where?")} error={err.destination}>
        {(p) => <input {...p} defaultValue={v.destination} placeholder={t("City or attraction")} maxLength={100} />}
      </Field>
      <Field id={id} name="date" label={t("Date (optional)")} error={err.date}>
        {(p) => <input {...p} type="date" min={today} max={lastDay(today)} defaultValue={v.date} />}
      </Field>
      <Count id={id} name="participants" label={t("People")} min={1} max={20} value={v.participants ?? "2"} error={err.participants} />
      <SearchButton>{t("Find activities")}</SearchButton>
    </div>
  );
}

function TransportFields({ id, v, err, today, t }: FieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={id} name="pickup" label={t("Pick-up")} error={err.pickup}>
          {(p) => <input {...p} defaultValue={v.pickup} placeholder={t("Airport, hotel or address")} maxLength={100} />}
        </Field>
        <Field id={id} name="dropoff" label={t("Drop-off")} error={err.dropoff}>
          {(p) => <input {...p} defaultValue={v.dropoff} placeholder={t("Airport, hotel or address")} maxLength={100} />}
        </Field>
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field id={id} name="date" label={t("Date")} error={err.date}>
          {(p) => <input {...p} type="date" min={today} max={lastDay(today)} defaultValue={v.date} />}
        </Field>
        <Field id={id} name="time" label={t("Time")} error={err.time}>
          {(p) => <input {...p} type="time" step={900} defaultValue={v.time ?? "10:00"} />}
        </Field>
        <Count id={id} name="passengers" label={t("Passengers")} min={1} max={40} value={v.passengers ?? "2"} error={err.passengers} />
        <SearchButton>{t("Search transport")}</SearchButton>
      </div>
    </div>
  );
}
