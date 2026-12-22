"use client";
// A text box with airport suggestions (an ARIA combobox). The box keeps "City (CODE)", which the search reads.
// Without JavaScript it is a plain text box, and a 3-letter code or a city name still works.
import { useState } from "react";
import { airportLabel, searchAirports } from "@/lib/airports";

type InputProps = { id: string; name: string; "aria-invalid"?: true; "aria-describedby"?: string; className: string };

export function AirportInput({ input, defaultValue, placeholder }: { input: InputProps; defaultValue: string; placeholder: string }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = open ? searchAirports(value) : [];
  const listId = `${input.id}-list`;

  function choose(index: number) {
    const a = matches[index];
    if (a) setValue(airportLabel(a));
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const n = matches.length;
      if (n) setActive((i) => (e.key === "ArrowDown" ? (i + 1) % n : (i <= 0 ? n - 1 : i - 1)));
    } else if (e.key === "Enter" && open && active >= 0) {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className="relative">
      <input
        {...input}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        maxLength={60}
        onChange={(e) => { setValue(e.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={onKeyDown}
        onBlur={() => { setOpen(false); setActive(-1); }}
      />
      <ul
        id={listId}
        role="listbox"
        hidden={!open || matches.length === 0}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
      >
        {matches.map((a, i) => (
          <li
            key={a.code}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // mousedown, not click, so the choice lands before the box loses focus and closes the list.
            onMouseDown={(e) => { e.preventDefault(); choose(i); }}
            onMouseEnter={() => setActive(i)}
            className="flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm aria-selected:bg-sky-50"
          >
            <span><span className="font-medium">{a.city}</span> <span className="text-slate-500">({a.code})</span></span>
            <span className="truncate text-xs text-slate-500">{a.country}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
