import { sql } from "./db";
import {
  normalizePosition,
  type Player,
  type PlayerStatus,
  type Practice,
  type Rotation,
  type RotationSystem,
} from "./types";

type PlayerRow = {
  id: string;
  name: string;
  jersey_number: number | null;
  position: string;
  status: string;
  notes: string;
  photo_data: string | null;
  sort_order: number;
};

type PracticeRow = {
  id: string;
  title: string;
  practice_date: string;
  start_time: string;
  location: string;
  focus: string;
  notes: string;
};

type DrillRow = {
  id: string;
  practice_id: string;
  name: string;
  duration_minutes: number;
  details: string;
  sort_order: number;
};

type RotationRow = {
  id: string;
  name: string;
  system: string;
  notes: string;
};

type SlotRow = {
  rotation_id: string;
  court_position: number;
  player_id: string | null;
};

function mapPlayer(row: PlayerRow): Player {
  return {
    id: row.id,
    name: row.name,
    jerseyNumber: row.jersey_number,
    position: normalizePosition(row.position),
    status: row.status as PlayerStatus,
    notes: row.notes,
    photoData: row.photo_data ?? "",
    sortOrder: row.sort_order,
  };
}

export async function listPlayers(teamId: string): Promise<Player[]> {
  const rows = await sql<PlayerRow>(
    `select id, name, jersey_number, position, status, notes, photo_data, sort_order
     from players
     where team_id = $1
     order by sort_order asc, name asc`,
    [teamId],
  );
  return rows.map(mapPlayer);
}

export async function listPractices(teamId: string): Promise<Practice[]> {
  const practices = await sql<PracticeRow>(
    `select id, title, practice_date::text as practice_date, start_time, location, focus, notes
     from practices
     where team_id = $1
     order by practice_date asc, start_time asc`,
    [teamId],
  );
  if (practices.length === 0) return [];
  const drills = await sql<DrillRow>(
    `select d.id, d.practice_id, d.name, d.duration_minutes, d.details, d.sort_order
     from drills d
     inner join practices p on p.id = d.practice_id
     where p.team_id = $1
     order by d.sort_order asc`,
    [teamId],
  );
  const byPractice = new Map<string, DrillRow[]>();
  for (const drill of drills) {
    const list = byPractice.get(drill.practice_id) ?? [];
    list.push(drill);
    byPractice.set(drill.practice_id, list);
  }
  return practices.map((p) => ({
    id: p.id,
    title: p.title,
    practiceDate: p.practice_date.slice(0, 10),
    startTime: p.start_time,
    location: p.location,
    focus: p.focus,
    notes: p.notes,
    drills: (byPractice.get(p.id) ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      durationMinutes: d.duration_minutes,
      details: d.details,
      sortOrder: d.sort_order,
    })),
  }));
}

export async function listRotations(teamId: string): Promise<Rotation[]> {
  const rotations = await sql<RotationRow>(
    `select id, name, system, notes
     from rotations
     where team_id = $1
     order by created_at asc`,
    [teamId],
  );
  if (rotations.length === 0) return [];
  const slots = await sql<SlotRow>(
    `select s.rotation_id, s.court_position, s.player_id
     from rotation_slots s
     inner join rotations r on r.id = s.rotation_id
     where r.team_id = $1
     order by s.court_position asc`,
    [teamId],
  );
  const byRotation = new Map<string, SlotRow[]>();
  for (const slot of slots) {
    const list = byRotation.get(slot.rotation_id) ?? [];
    list.push(slot);
    byRotation.set(slot.rotation_id, list);
  }
  return rotations.map((rotation) => {
    const found = byRotation.get(rotation.id) ?? [];
    const slotMap = new Map(
      found.map((s) => [s.court_position, s.player_id] as const),
    );
    return {
      id: rotation.id,
      name: rotation.name,
      system: rotation.system as RotationSystem,
      notes: rotation.notes,
      slots: [1, 2, 3, 4, 5, 6].map((courtPosition) => ({
        courtPosition,
        playerId: slotMap.get(courtPosition) ?? null,
      })),
    };
  });
}

export async function emptySlots(): Promise<
  { court_position: number; player_id: string | null }[]
> {
  return [1, 2, 3, 4, 5, 6].map((court_position) => ({
    court_position,
    player_id: null,
  }));
}

export async function writeRotationSlots(
  rotationId: string,
  slots: { courtPosition: number; playerId: string | null }[],
): Promise<void> {
  await sql("delete from rotation_slots where rotation_id = $1", [rotationId]);
  for (const slot of slots) {
    await sql(
      `insert into rotation_slots (rotation_id, court_position, player_id)
       values ($1, $2, $3)`,
      [rotationId, slot.courtPosition, slot.playerId],
    );
  }
}

export async function seedSampleTeam(teamId: string): Promise<void> {
  const samplePlayers = [
    ["Maya Chen", 3, "S"],
    ["Jordan Blake", 7, "OH"],
    ["Sam Rivera", 9, "OH"],
    ["Avery Kim", 12, "M"],
    ["Reese Patel", 14, "M"],
    ["Quinn Lopez", 2, "L"],
    ["Casey Nguyen", 11, "OPP"],
    ["Taylor Brooks", 5, "DS"],
  ] as const;

  const playerIds: string[] = [];
  for (let i = 0; i < samplePlayers.length; i++) {
    const [name, jersey, position] = samplePlayers[i];
    const rows = await sql<{ id: string }>(
      `insert into players (team_id, name, jersey_number, position, status, notes, photo_data, sort_order)
       values ($1, $2, $3, $4, 'active', '', '', $5)
       returning id`,
      [teamId, name, jersey, position, i],
    );
    if (rows[0]?.id) playerIds.push(rows[0].id);
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = tomorrow.toISOString().slice(0, 10);
  const practiceRows = await sql<{ id: string }>(
    `insert into practices (team_id, title, practice_date, start_time, location, focus, notes)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id`,
    [
      teamId,
      "Midweek Serve + Transition",
      date,
      "18:00",
      "BRUSA Main Facility",
      "Serve receive + left-side transition",
      "Sample plan — edit or delete anytime.",
    ],
  );
  const practiceId = practiceRows[0]?.id;
  if (practiceId) {
    const drills = [
      ["Dynamic warm-up", 10, "Jog, skips, shoulder openers"],
      ["Serving targets", 15, "Zone 1 and 5 under pressure"],
      ["3-person pepper", 12, "Control + high hands"],
      ["Transition 6v6", 25, "Free ball to attack, reset defense"],
      ["Cool-down talk", 8, "Roles for Saturday dual"],
    ] as const;
    for (let i = 0; i < drills.length; i++) {
      const [name, mins, details] = drills[i];
      await sql(
        `insert into drills (practice_id, name, duration_minutes, details, sort_order)
         values ($1, $2, $3, $4, $5)`,
        [practiceId, name, mins, details, i],
      );
    }
  }

  // Sample 5-1: setter in 1, opposite across in 4, OH/M filled.
  const rotationRows = await sql<{ id: string }>(
    `insert into rotations (team_id, name, system, notes)
     values ($1, $2, '5-1', $3)
     returning id`,
    [
      teamId,
      "Starting 5-1",
      "Sample rotation — tap a court spot to add or clear players, and switch systems anytime.",
    ],
  );
  const rotationId = rotationRows[0]?.id;
  if (!rotationId || playerIds.length < 6) return;

  const starterMap: Record<number, string> = {
    1: playerIds[0], // S
    2: playerIds[6], // OPP
    3: playerIds[3], // M
    4: playerIds[1], // OH
    5: playerIds[2], // OH
    6: playerIds[5], // L
  };
  await writeRotationSlots(
    rotationId,
    [1, 2, 3, 4, 5, 6].map((courtPosition) => ({
      courtPosition,
      playerId: starterMap[courtPosition] ?? null,
    })),
  );
}
