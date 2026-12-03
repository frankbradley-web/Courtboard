import type { Position, RotationSystem } from "./types";

/** Court percentages: net at top, our end line at bottom. */
export type CourtPoint = { x: number; y: number };

export type PlayMode = "service" | "serveReceive";
export type RallyStage = "ready" | "ballServed";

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

export function isFrontRow(zone: number): boolean {
  return zone === 2 || zone === 3 || zone === 4;
}

export type CourtRole =
  | "setter"
  | "outside"
  | "middle"
  | "opposite"
  | "libero"
  | "ds"
  | "pin"
  | "unknown";

export function roleFromPosition(position: Position | string): CourtRole {
  switch (position) {
    case "S":
      return "setter";
    case "OH":
      return "outside";
    case "OPP":
      return "opposite";
    case "M":
    case "MB":
      return "middle";
    case "L":
      return "libero";
    case "DS":
      return "ds";
    case "P":
      return "pin";
    default:
      return "unknown";
  }
}

/** Strict zone spots (fallback / empty guides). */
export const ZONE_POINTS: Record<number, CourtPoint> = {
  4: { x: 18, y: 24 },
  3: { x: 50, y: 20 },
  2: { x: 82, y: 24 },
  5: { x: 18, y: 72 },
  6: { x: 50, y: 78 },
  1: { x: 82, y: 76 },
};

/**
 * Serve-receive "in position" by setter's rotational zone (S1…S2).
 * Keyed by each player's rotational zone. Legal left-right / front-back order.
 * Passers (typically OHs + L) are deeper; setter tucked or deep; opposite off the pass.
 */
const RECEIVE_READY: Record<number, Record<number, CourtPoint>> = {
  // S in 1 (right back)
  1: {
    4: { x: 22, y: 28 },
    3: { x: 58, y: 26 },
    2: { x: 78, y: 46 },
    5: { x: 26, y: 58 },
    6: { x: 50, y: 62 },
    1: { x: 88, y: 82 },
  },
  // S in 6
  6: {
    4: { x: 24, y: 40 },
    3: { x: 70, y: 28 },
    2: { x: 84, y: 30 },
    5: { x: 28, y: 60 },
    6: { x: 48, y: 42 },
    1: { x: 74, y: 58 },
  },
  // S in 5
  5: {
    4: { x: 30, y: 34 },
    3: { x: 55, y: 40 },
    2: { x: 82, y: 28 },
    5: { x: 34, y: 48 },
    6: { x: 58, y: 62 },
    1: { x: 78, y: 64 },
  },
  // S in 4 (front)
  4: {
    4: { x: 42, y: 24 },
    3: { x: 58, y: 36 },
    2: { x: 78, y: 44 },
    5: { x: 28, y: 58 },
    6: { x: 50, y: 62 },
    1: { x: 82, y: 72 },
  },
  // S in 3 (front)
  3: {
    4: { x: 24, y: 40 },
    3: { x: 50, y: 24 },
    2: { x: 78, y: 42 },
    5: { x: 28, y: 60 },
    6: { x: 50, y: 64 },
    1: { x: 80, y: 70 },
  },
  // S in 2 (front)
  2: {
    4: { x: 24, y: 42 },
    3: { x: 48, y: 36 },
    2: { x: 68, y: 24 },
    5: { x: 30, y: 58 },
    6: { x: 55, y: 60 },
    1: { x: 82, y: 68 },
  },
};

/**
 * Service "in position" before contact: server on end line; others ready to
 * release to base (still roughly in rotational order for NFHS/USAV).
 */
const SERVICE_READY: Record<number, Record<number, CourtPoint>> = {
  1: {
    4: { x: 24, y: 30 },
    3: { x: 50, y: 28 },
    2: { x: 76, y: 30 },
    5: { x: 26, y: 62 },
    6: { x: 50, y: 64 },
    1: { x: 82, y: 90 },
  },
  6: {
    4: { x: 24, y: 30 },
    3: { x: 50, y: 28 },
    2: { x: 76, y: 30 },
    5: { x: 26, y: 62 },
    6: { x: 50, y: 64 },
    1: { x: 82, y: 90 },
  },
  5: {
    4: { x: 24, y: 30 },
    3: { x: 50, y: 28 },
    2: { x: 76, y: 30 },
    5: { x: 26, y: 62 },
    6: { x: 50, y: 64 },
    1: { x: 82, y: 90 },
  },
  4: {
    4: { x: 28, y: 28 },
    3: { x: 50, y: 28 },
    2: { x: 74, y: 28 },
    5: { x: 26, y: 62 },
    6: { x: 50, y: 64 },
    1: { x: 82, y: 90 },
  },
  3: {
    4: { x: 28, y: 28 },
    3: { x: 50, y: 28 },
    2: { x: 74, y: 28 },
    5: { x: 26, y: 62 },
    6: { x: 50, y: 64 },
    1: { x: 82, y: 90 },
  },
  2: {
    4: { x: 28, y: 28 },
    3: { x: 50, y: 28 },
    2: { x: 74, y: 28 },
    5: { x: 26, y: 62 },
    6: { x: 50, y: 64 },
    1: { x: 82, y: 90 },
  },
};

/** After the serve: switch to base by role (5-1 style teaching defaults). */
function baseAfterServe(
  role: CourtRole,
  zone: number,
  setterFront: boolean,
): CourtPoint {
  const front = isFrontRow(zone);

  if (role === "setter") {
    // Always release toward the right-front setting target.
    return setterFront ? { x: 68, y: 22 } : { x: 64, y: 24 };
  }
  if (role === "middle") {
    return front ? { x: 50, y: 20 } : { x: 50, y: 74 };
  }
  if (role === "opposite") {
    return front ? { x: 80, y: 22 } : { x: 80, y: 70 };
  }
  if (role === "outside" || role === "pin") {
    return front ? { x: 20, y: 22 } : { x: 50, y: 74 };
  }
  if (role === "libero") {
    return { x: 22, y: 72 };
  }
  if (role === "ds") {
    return { x: 50, y: 76 };
  }
  return ZONE_POINTS[zone] ?? { x: 50, y: 50 };
}

/** 6-2 / 4-2 tweak: when two setters, front/back setting target differs slightly. */
function adjustForSystem(
  system: RotationSystem,
  role: CourtRole,
  zone: number,
  point: CourtPoint,
  stage: RallyStage,
): CourtPoint {
  if (stage !== "ballServed") return point;
  if (system === "6-2" && role === "setter" && !isFrontRow(zone)) {
    // Back-row setter penetrates to target.
    return { x: 64, y: 24 };
  }
  if (system === "6-2" && role === "setter" && isFrontRow(zone)) {
    // Front-row setter becomes a right-side hitter.
    return { x: 80, y: 22 };
  }
  if (system === "4-2" && role === "setter" && isFrontRow(zone)) {
    // Front-row setter sets from near zone 3/2.
    return { x: 60, y: 22 };
  }
  if (system === "4-2" && role === "setter" && !isFrontRow(zone)) {
    return { x: 78, y: 70 };
  }
  return point;
}

export function findSetterZone(
  entries: { zone: number; role: CourtRole }[],
): number {
  const setter = entries.find((e) => e.role === "setter");
  return setter?.zone ?? 1;
}

export function pointForPlayer(args: {
  system: RotationSystem;
  mode: PlayMode;
  stage: RallyStage;
  zone: number;
  role: CourtRole;
  setterZone: number;
}): CourtPoint {
  const { system, mode, stage, zone, role, setterZone } = args;
  const rotationKey = setterZone;

  if (stage === "ready") {
    const table =
      mode === "serveReceive"
        ? RECEIVE_READY[rotationKey] ?? RECEIVE_READY[1]
        : SERVICE_READY[rotationKey] ?? SERVICE_READY[1];
    return table[zone] ?? ZONE_POINTS[zone];
  }

  // ballServed → switch to base
  const base = baseAfterServe(role, zone, isFrontRow(setterZone));
  return adjustForSystem(system, role, zone, base, stage);
}

export const MODE_COPY: Record<
  PlayMode,
  { title: string; ready: string; served: string }
> = {
  serveReceive: {
    title: "Serve receive",
    ready:
      "Opponent is about to serve. Players stand in a legal receive shape (passers deep, setter tucked or ready).",
    served:
      "Serve is contacted — overlap rule lifts. Players switch to base: setter to target, hitters to left/middle/right.",
  },
  service: {
    title: "Service",
    ready:
      "Your team serves. Server on the end line; teammates stand ready to release to base defense.",
    served:
      "Serve is contacted — players switch to base defense (libero left back, OH left front, middle middle, opposite right).",
  },
};
