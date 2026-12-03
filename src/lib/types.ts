export const POSITIONS = ["OH", "OPP", "MB", "S", "L", "DS"] as const;
export type Position = (typeof POSITIONS)[number];

export const STATUSES = ["active", "injured", "out"] as const;
export type PlayerStatus = (typeof STATUSES)[number];

export type Player = {
  id: string;
  name: string;
  jerseyNumber: number | null;
  position: Position;
  status: PlayerStatus;
  notes: string;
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

export type TeamBootstrap = {
  configured: boolean;
  teamName: string | null;
  isStaff: boolean;
  isSample: boolean;
  players: Player[];
  practices: Practice[];
};
