"use client";

import dynamic from "next/dynamic";

/** Leaflet touches `window`, so it only ever loads in the browser. */
export const Map = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div className="grid h-80 w-full animate-pulse place-items-center rounded-3xl bg-ink/10 text-4xl">🗺️</div>,
});

export type { MapMarker, MapLine } from "./leaflet-map";
