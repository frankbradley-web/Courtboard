import { sql } from "./db";
import type { Player, Practice, Position, PlayerStatus } from "./types";

type PlayerRow = {
  id: string;
  name: string;
  jersey_number: number | null;
  position: string;
  status: string;
  notes: string;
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

function mapPlayer(row: PlayerRow): Player {
  return {
    id: row.id,
    name: row.name,
    jerseyNumber: row.jersey_number,
    position: row.position as Position,
    status: row.status as PlayerStatus,
    notes: row.notes,
    sortOrder: row.sort_order,
  };
}

export async function listPlayers(teamId: string): Promise<Player[]> {
  const rows = await sql<PlayerRow>(
    `select id, name, jersey_number, position, status, notes, sort_order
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

export async function seedSampleTeam(teamId: string): Promise<void> {
  const samplePlayers = [
    ["Maya Chen", 3, "S"],
    ["Jordan Blake", 7, "OH"],
    ["Sam Rivera", 9, "OH"],
    ["Avery Kim", 12, "MB"],
    ["Reese Patel", 14, "MB"],
    ["Quinn Lopez", 2, "L"],
    ["Casey Nguyen", 11, "OPP"],
    ["Taylor Brooks", 5, "DS"],
  ] as const;

  for (let i = 0; i < samplePlayers.length; i++) {
    const [name, jersey, position] = samplePlayers[i];
    await sql(
      `insert into players (team_id, name, jersey_number, position, status, notes, sort_order)
       values ($1, $2, $3, $4, 'active', '', $5)`,
      [teamId, name, jersey, position, i],
    );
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
  if (!practiceId) return;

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
