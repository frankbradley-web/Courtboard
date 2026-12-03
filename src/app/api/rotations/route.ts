import { assertSameOrigin, getTeam, requireStaff } from "@/lib/auth";
import { json, readJson, rotationSchema } from "@/lib/api";
import { listRotations, writeRotationSlots } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const team = await getTeam();
  if (!team) return json({ rotations: [] });
  return json({ rotations: await listRotations(team.id) });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const body = await readJson(request, rotationSchema);
    const count = await sql<{ c: number }>(
      "select count(*)::int as c from rotations where team_id = $1",
      [team.id],
    );
    if ((count[0]?.c ?? 0) >= 30) {
      return json({ error: "Rotation limit is 30." }, 400);
    }
    const positions = new Set(body.slots.map((s) => s.courtPosition));
    if (positions.size !== 6) {
      return json({ error: "Each court spot 1–6 must appear once." }, 400);
    }
    const rows = await sql<{ id: string }>(
      `insert into rotations (team_id, name, system, notes)
       values ($1, $2, $3, $4)
       returning id`,
      [team.id, body.name, body.system, body.notes ?? ""],
    );
    const rotationId = rows[0]?.id;
    if (!rotationId) return json({ error: "Could not create rotation." }, 500);
    await writeRotationSlots(rotationId, body.slots);
    return json({ rotations: await listRotations(team.id) }, 201);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not create rotation." }, 500);
  }
}
