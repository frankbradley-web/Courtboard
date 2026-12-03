import { assertSameOrigin, requireStaff } from "@/lib/auth";
import { json, readJson, rotationSchema } from "@/lib/api";
import { listRotations, writeRotationSlots } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const { id } = await params;
    const body = await readJson(request, rotationSchema);
    const positions = new Set(body.slots.map((s) => s.courtPosition));
    if (positions.size !== 6) {
      return json({ error: "Each court spot 1–6 must appear once." }, 400);
    }
    const updated = await sql(
      `update rotations
       set name = $1, system = $2, notes = $3
       where id = $4 and team_id = $5
       returning id`,
      [body.name, body.system, body.notes ?? "", id, team.id],
    );
    if (updated.length === 0) {
      return json({ error: "Rotation not found." }, 404);
    }
    await writeRotationSlots(id, body.slots);
    return json({ rotations: await listRotations(team.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not update rotation." }, 500);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const { id } = await params;
    const deleted = await sql(
      "delete from rotations where id = $1 and team_id = $2 returning id",
      [id, team.id],
    );
    if (deleted.length === 0) {
      return json({ error: "Rotation not found." }, 404);
    }
    return json({ rotations: await listRotations(team.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not delete rotation." }, 500);
  }
}
