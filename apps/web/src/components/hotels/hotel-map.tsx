"use client";
// A street map with a price pin for each hotel (Leaflet with OpenStreetMap tiles). Loaded in the browser only.
// OpenStreetMap's free tiles suit light use; a busy live site should switch TILE_URL to a paid tile service.
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

type Leaflet = typeof import("leaflet");
/** Leaflet is a CommonJS package; depending on the bundler it arrives as the module or as its default export. */
const loadLeaflet = () => import("leaflet").then((m) => ((m as unknown as { default?: Leaflet }).default ?? m) as Leaflet);

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type MapPin = { id: string; lat: number; lon: number; label: string; title: string };

export function HotelMap({ pins, active, onSelect, height = 420 }: { pins: MapPin[]; active?: string | null; onSelect?: (id: string) => void; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const layer = useRef<import("leaflet").LayerGroup | null>(null);
  const select = useRef(onSelect);
  const fitted = useRef("");
  useEffect(() => { select.current = onSelect; }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    void loadLeaflet().then((L) => {
      if (cancelled || !box.current || map.current) return;
      map.current = L.map(box.current, { scrollWheelZoom: false });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map.current);
      layer.current = L.layerGroup().addTo(map.current);
      draw(L);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // The map is made once; pins are redrawn below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(L: Leaflet) {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    for (const p of pins) {
      const on = p.id === active;
      const icon = L.divIcon({
        className: "",
        html: `<span style="display:inline-block;transform:translate(-50%,-100%);white-space:nowrap;padding:2px 6px;border-radius:6px;font:600 12px system-ui;box-shadow:0 1px 3px rgba(0,0,0,.3);background:${on ? "#ea580c" : "#0c4a6e"};color:#fff">${escape(p.label)}</span>`,
      });
      L.marker([p.lat, p.lon], { icon, title: p.title, keyboard: true, zIndexOffset: on ? 1000 : 0 })
        .on("click", () => select.current?.(p.id)).addTo(layer.current);
    }
    // Zoom to the pins only when they change, not when one is highlighted.
    const key = pins.map((p) => p.id).join();
    if (key === fitted.current) return;
    fitted.current = key;
    if (pins.length === 1) map.current.setView([pins[0]!.lat, pins[0]!.lon], 15);
    else if (pins.length) map.current.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lon])), { padding: [40, 40], maxZoom: 15 });
  }

  useEffect(() => {
    void loadLeaflet().then(draw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, active]);

  return <div ref={box} style={{ height }} className="z-0 w-full rounded-xl border border-slate-200" role="region" aria-label="Map of hotels" />;
}
