import { assertSameOrigin, requireStaff } from "@/lib/auth";
import { json, practiceSchema, readJson } from "@/lib/api";
import { listPractices } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const { id } = await params;
    const body = await readJson(request, practiceSchema);
    const updated = await sql(
      `update practices
       set title = $1, practice_date = $2, start_time = $3, location = $4, focus = $5, notes = $6
       where id = $7 and team_id = $8
       returning id`,
      [
        body.title,
        body.practiceDate,
        body.startTime ?? "",
        body.location ?? "",
        body.focus ?? "",
        body.notes ?? "",
        id,
        team.id,
      ],
    );
    if (updated.length === 0) return json({ error: "Practice not found." }, 404);
    await sql("delete from drills where practice_id = $1", [id]);
    for (let i = 0; i < body.drills.length; i++) {
      const drill = body.drills[i];
      await sql(
        `insert into drills (practice_id, name, duration_minutes, details, sort_order)
         values ($1, $2, $3, $4, $5)`,
        [
          id,
          drill.name,
          drill.durationMinutes,
          drill.details ?? "",
          i,
        ],
      );
    }
    return json({ practices: await listPractices(team.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not update practice." }, 500);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const { id } = await params;
    const deleted = await sql(
      "delete from practices where id = $1 and team_id = $2 returning id",
      [id, team.id],
    );
    if (deleted.length === 0) return json({ error: "Practice not found." }, 404);
    return json({ practices: await listPractices(team.id) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not delete practice." }, 500);
  }
}
