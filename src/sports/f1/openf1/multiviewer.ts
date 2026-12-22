import "server-only";
import { cachedFetch, TTL } from "@/lib/data/fetcher";
import type { Fetched } from "@/lib/data/types";

/**
 * Circuit geometry from MultiViewer, linked from OpenF1 meetings via `circuit_info_url`.
 * Provides the track outline (x/y points) and numbered corners for the current layout.
 */

export interface CircuitInfo {
  corners: { number: number; letter?: string; angle: number; trackPosition: { x: number; y: number } }[];
  x: number[];
  y: number[];
  rotation: number;
  circuitName?: string;
}

export function getCircuitInfo(circuitKey: number, year: number): Promise<Fetched<CircuitInfo>> {
  const url = `https://api.multiviewer.app/api/v1/circuits/${circuitKey}/${year}`;
  return cachedFetch<CircuitInfo>(`circuit/${circuitKey}/${year}`, url, { source: "multiviewer", ttl: TTL.week });
}
