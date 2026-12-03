export const POSITIONS = ["S", "OH", "OPP", "P", "M", "L", "DS"] as const;
export type Position = (typeof POSITIONS)[number];

export const POSITION_GROUPS: {
  id: string;
  label: string;
  options: { code: Position; label: string }[];
}[] = [
  {
    id: "setter",
    label: "Setter",
    options: [{ code: "S", label: "Setter (S)" }],
  },
  {
    id: "pin",
    label: "Pin",
    options: [
      { code: "OH", label: "Outside (OH)" },
      { code: "OPP", label: "Opposite (Op)" },
      { code: "P", label: "Pin (P)" },
    ],
  },
  {
    id: "middle",
    label: "Middle",
    options: [{ code: "M", label: "Middle (M)" }],
  },
  {
    id: "libero",
    label: "Libero",
    options: [
      { code: "L", label: "Libero (L)" },
      { code: "DS", label: "DS" },
    ],
  },
];

export const STATUSES = ["active", "injured", "out"] as const;
export type PlayerStatus = (typeof STATUSES)[number];

export const ROTATION_SYSTEMS = ["5-1", "6-2", "4-2"] as const;
export type RotationSystem = (typeof ROTATION_SYSTEMS)[number];

/** Visual order on court diagram: net at top, serve at bottom-right. */
export const COURT_DIAGRAM_ORDER = [4, 3, 2, 5, 6, 1] as const;

export const COURT_LABELS: Record<number, string> = {
  1: "Right back · serve",
  2: "Right front",
  3: "Middle front",
  4: "Left front",
  5: "Left back",
  6: "Middle back",
};

export const ROTATION_SYSTEM_INFO: Record<
  RotationSystem,
  { title: string; blurb: string; setters: number }
> = {
  "5-1": {
    title: "5-1",
    blurb:
      "One setter all the way around. Three hitters when setter is back row; two when setter is front row. Most common for HS.",
    setters: 1,
  },
  "6-2": {
    title: "6-2",
    blurb:
      "Two setters opposite each other. Back-row setter sets, so you keep three front-row hitters every rotation.",
    setters: 2,
  },
  "4-2": {
    title: "4-2",
    blurb:
      "Two setters opposite each other. Front-row setter sets. Simple for developing teams; two front-row hitters.",
    setters: 2,
  },
};

export type Player = {
  id: string;
  name: string;
  jerseyNumber: number | null;
  position: Position;
  status: PlayerStatus;
  notes: string;
  photoData: string;
  sortOrder: number;
};

export type Drill = {
  id: string;
  name: string;
  durationMinutes: number;
  details: string;
  sortOrder: number;
};

export type Practice = {
  id: string;
  title: string;
  practiceDate: string;
  startTime: string;
  location: string;
  focus: string;
  notes: string;
  drills: Drill[];
};

export type RotationSlot = {
  courtPosition: number;
  playerId: string | null;
};

export type Rotation = {
  id: string;
  name: string;
  system: RotationSystem;
  notes: string;
  slots: RotationSlot[];
};

export type TeamBootstrap = {
  configured: boolean;
  teamName: string | null;
  isStaff: boolean;
  isSample: boolean;
  players: Player[];
  practices: Practice[];
  rotations: Rotation[];
};

export function positionLabel(code: string): string {
  for (const group of POSITION_GROUPS) {
    for (const option of group.options) {
      if (option.code === code) return option.label;
    }
  }
  return code;
}

export function normalizePosition(code: string): Position {
  if (code === "MB") return "M";
  if ((POSITIONS as readonly string[]).includes(code)) {
    return code as Position;
  }
  return "OH";
}
