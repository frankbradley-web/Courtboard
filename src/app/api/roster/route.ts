import { assertSameOrigin, getTeam, requireStaff } from "@/lib/auth";
import { json, playerSchema, readJson } from "@/lib/api";
import { listPlayers } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const team = await getTeam();
  if (!team) return json({ players: [] });
  return json({ players: await listPlayers(team.id) });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const body = await readJson(request, playerSchema);
    const count = await sql<{ c: number }>(
      "select count(*)::int as c from players where team_id = $1",
      [team.id],
    );
    if ((count[0]?.c ?? 0) >= 50) {
      return json({ error: "Roster limit is 50 players." }, 400);
    }
    const maxSort = await sql<{ m: number | null }>(
      "select max(sort_order) as m from players where team_id = $1",
      [team.id],
    );
    const sortOrder = (maxSort[0]?.m ?? -1) + 1;
    await sql(
      `insert into players (team_id, name, jersey_number, position, status, notes, photo_data, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        team.id,
        body.name,
        body.jerseyNumber ?? null,
        body.position,
        body.status,
        body.notes ?? "",
        body.photoData ?? "",
        sortOrder,
      ],
    );
    return json({ players: await listPlayers(team.id) }, 201);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not add player." }, 500);
  }
}
