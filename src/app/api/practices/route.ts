import { assertSameOrigin, getTeam, requireStaff } from "@/lib/auth";
import { json, practiceSchema, readJson } from "@/lib/api";
import { listPractices } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const team = await getTeam();
  if (!team) return json({ practices: [] });
  return json({ practices: await listPractices(team.id) });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const team = await requireStaff();
    const body = await readJson(request, practiceSchema);
    const count = await sql<{ c: number }>(
      "select count(*)::int as c from practices where team_id = $1",
      [team.id],
    );
    if ((count[0]?.c ?? 0) >= 100) {
      return json({ error: "Practice limit is 100." }, 400);
    }
    const rows = await sql<{ id: string }>(
      `insert into practices (team_id, title, practice_date, start_time, location, focus, notes)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning id`,
      [
        team.id,
        body.title,
        body.practiceDate,
        body.startTime ?? "",
        body.location ?? "",
        body.focus ?? "",
        body.notes ?? "",
      ],
    );
    const practiceId = rows[0]?.id;
    if (!practiceId) return json({ error: "Could not create practice." }, 500);
    for (let i = 0; i < body.drills.length; i++) {
      const drill = body.drills[i];
      await sql(
        `insert into drills (practice_id, name, duration_minutes, details, sort_order)
         values ($1, $2, $3, $4, $5)`,
        [
          practiceId,
          drill.name,
          drill.durationMinutes,
          drill.details ?? "",
          i,
        ],
      );
    }
    return json({ practices: await listPractices(team.id) }, 201);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not create practice." }, 500);
  }
}
