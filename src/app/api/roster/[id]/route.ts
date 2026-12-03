import { assertSameOrigin, requireStaff } from "@/lib/auth";
import { json, playerSchema, readJson } from "@/lib/api";
import { listPlayers } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const { id } = await params;
    const body = await readJson(request, playerSchema);
    const updated = await sql(
      `update players
       set name = $1, jersey_number = $2, position = $3, status = $4, notes = $5, photo_data = $6
       where id = $7 and team_id = $8
       returning id`,
      [
        body.name,
        body.jerseyNumber ?? null,
        body.position,
        body.status,
        body.notes ?? "",
        body.photoData ?? "",
        id,
        team.id,
      ],
    );
    if (updated.length === 0) return json({ error: "Player not found." }, 404);
    return json({ players: await listPlayers(team.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not update player." }, 500);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const { id } = await params;
    const deleted = await sql(
      "delete from players where id = $1 and team_id = $2 returning id",
      [id, team.id],
    );
    if (deleted.length === 0) return json({ error: "Player not found." }, 404);
    return json({ players: await listPlayers(team.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not delete player." }, 500);
  }
}
