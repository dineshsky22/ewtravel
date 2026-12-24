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
    <div className="rounded-3xl bg-white/95 text-slate-900 shadow-2xl shadow-sky-950/15 ring-1 ring-white/60 backdrop-blur-xl">
      {single ? null : (
        <div role="tablist" aria-label={t9n("What do you want to book?")} className="flex gap-1 overflow-x-auto [scrollbar-width:none] border-b border-slate-100 px-3 pt-3 sm:px-5">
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
              className="relative shrink-0 rounded-t-xl px-4 py-3 text-sm font-semibold text-slate-500 transition-colors after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:rounded-full after:bg-orange-400 after:opacity-0 hover:text-sky-900 aria-selected:text-sky-900 aria-selected:after:opacity-100"
            >
              {t9n(t.label)}
            </button>
          ))}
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
            className="p-5 sm:p-7"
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
    <button type="submit" className="h-12 rounded-xl bg-gradient-to-r from-sky-900 to-sky-700 px-7 font-semibold text-white shadow-lg shadow-sky-900/25 transition hover:from-sky-800 hover:to-sky-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 sm:mt-5">
      {children}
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
