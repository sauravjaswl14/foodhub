"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";

export type MapMarker = { id: string; lat: number; lng: number; emoji: string; label?: string; rider?: boolean };
export type MapLine = { id: string; points: [number, number][]; dashed?: boolean };

type Props = {
  center: [number, number];
  zoom?: number;
  markers: MapMarker[];
  lines?: MapLine[];
  /** re-fit the view whenever this key changes (e.g. when a new marker appears) */
  fitKey?: string;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
};

type Anim = { marker: Leaflet.Marker; lat: number; lng: number; tLat: number; tLng: number };

/**
 * Thin imperative Leaflet wrapper (OpenStreetMap tiles).
 * Marker moves are eased in a rAF loop, so a rider polled every few seconds glides instead of teleporting.
 */
export default function LeafletMap({ center, zoom = 13, markers, lines = [], fitKey, onPick, className = "" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const lf = useRef<typeof Leaflet | null>(null);
  const anims = useRef(new Map<string, Anim>());
  const polylines = useRef(new Map<string, Leaflet.Polyline>());
  const raf = useRef<number>(0);
  const pick = useRef(onPick);
  pick.current = onPick;
  const latest = useRef({ markers, lines, fitKey, center, zoom });
  latest.current = { markers, lines, fitKey, center, zoom };
  const lastFit = useRef<string | undefined>(undefined);

  // ---- create the map once ----
  useEffect(() => {
    let disposed = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (disposed || !el.current) return;
      lf.current = L;
      const m = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(latest.current.center, latest.current.zoom);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      m.on("click", (e: Leaflet.LeafletMouseEvent) => pick.current?.(e.latlng.lat, e.latlng.lng));
      // wheel zoom only after the map is focused, so the page still scrolls
      m.on("focus", () => m.scrollWheelZoom.enable());
      m.on("blur", () => m.scrollWheelZoom.disable());
      map.current = m;
      sync();

      const tick = () => {
        anims.current.forEach((a) => {
          const dLat = a.tLat - a.lat;
          const dLng = a.tLng - a.lng;
          if (Math.abs(dLat) + Math.abs(dLng) > 1e-7) {
            a.lat += dLat * 0.07;
            a.lng += dLng * 0.07;
            a.marker.setLatLng([a.lat, a.lng]);
          }
        });
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf.current);
      anims.current.clear();
      polylines.current.clear();
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- push prop changes into the map ----
  function sync() {
    const L = lf.current;
    const m = map.current;
    if (!L || !m) return;
    const { markers, lines, fitKey } = latest.current;

    const seen = new Set<string>();
    for (const mk of markers) {
      seen.add(mk.id);
      const existing = anims.current.get(mk.id);
      if (existing) {
        existing.tLat = mk.lat;
        existing.tLng = mk.lng;
      } else {
        const icon = L.divIcon({
          className: "",
          html: `<div class="fh-pin ${mk.rider ? "is-rider" : ""}" style="position:relative">${mk.emoji}</div>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });
        const marker = L.marker([mk.lat, mk.lng], { icon, title: mk.label, keyboard: false }).addTo(m);
        if (mk.label) marker.bindTooltip(mk.label, { direction: "top", offset: [0, -20] });
        anims.current.set(mk.id, { marker, lat: mk.lat, lng: mk.lng, tLat: mk.lat, tLng: mk.lng });
      }
    }
    anims.current.forEach((a, id) => {
      if (!seen.has(id)) {
        a.marker.remove();
        anims.current.delete(id);
      }
    });

    const lineSeen = new Set<string>();
    for (const ln of lines) {
      lineSeen.add(ln.id);
      const ex = polylines.current.get(ln.id);
      if (ex) ex.setLatLngs(ln.points);
      else
        polylines.current.set(
          ln.id,
          L.polyline(ln.points, { color: "#10281c", weight: 4, opacity: 0.75, dashArray: ln.dashed ? "2 10" : undefined, lineCap: "round" }).addTo(m),
        );
    }
    polylines.current.forEach((p, id) => {
      if (!lineSeen.has(id)) {
        p.remove();
        polylines.current.delete(id);
      }
    });

    if (fitKey !== undefined && fitKey !== lastFit.current && markers.length) {
      lastFit.current = fitKey;
      if (markers.length === 1) m.setView([markers[0].lat, markers[0].lng], latest.current.zoom);
      else m.fitBounds(L.latLngBounds(markers.map((x) => [x.lat, x.lng] as [number, number])), { padding: [60, 60], maxZoom: 16 });
    }
  }

  useEffect(sync, [markers, lines, fitKey]);

  return <div ref={el} className={`z-0 h-80 w-full overflow-hidden rounded-3xl border border-ink/15 ${className}`} role="application" aria-label="Map" tabIndex={0} />;
}
