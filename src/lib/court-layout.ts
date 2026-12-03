/** Court percentages: net at top, our end line at bottom. */
export type CourtPoint = { x: number; y: number };

/** Strict rotational zones (service / base). */
export const SERVICE_POINTS: Record<number, CourtPoint> = {
  4: { x: 18, y: 24 },
  3: { x: 50, y: 20 },
  2: { x: 82, y: 24 },
  5: { x: 18, y: 72 },
  6: { x: 50, y: 78 },
  1: { x: 82, y: 76 },
};

/**
 * Serve-receive offsets: passers step into the court, setter tucks toward
 * the net / right side while keeping rotational order legal.
 */
export const SERVE_RECEIVE_POINTS: Record<number, CourtPoint> = {
  4: { x: 24, y: 42 },
  3: { x: 50, y: 34 },
  2: { x: 78, y: 40 },
  5: { x: 30, y: 66 },
  6: { x: 52, y: 70 },
  1: { x: 76, y: 62 },
};

/** Clockwise side-out: player in zone moves to next zone. */
export const CLOCKWISE_NEXT: Record<number, number> = {
  1: 6,
  6: 5,
  5: 4,
  4: 3,
  3: 2,
  2: 1,
};

export function zoneAfterRotations(startZone: number, steps: number): number {
  let zone = startZone;
  const n = ((steps % 6) + 6) % 6;
  for (let i = 0; i < n; i++) {
    zone = CLOCKWISE_NEXT[zone];
  }
  return zone;
}

export function pointsForPhase(
  phase: "service" | "serveReceive",
): Record<number, CourtPoint> {
  return phase === "service" ? SERVICE_POINTS : SERVE_RECEIVE_POINTS;
}
