import {
  assertSameOrigin,
  createPinRecord,
  createStaffSession,
  getTeam,
} from "@/lib/auth";
import { json, readJson, setupSchema } from "@/lib/api";
import { seedSampleTeam } from "@/lib/data";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (await getTeam()) {
      return json({ error: "Team already set up." }, 409);
    }
    const body = await readJson(request, setupSchema);
    const pin = createPinRecord(body.pin);
    const rows = await sql<{ id: string; name: string }>(
      `insert into team (name, pin_salt, pin_hash)
       values ($1, $2, $3)
       returning id, name`,
      [body.teamName, pin.salt, pin.hash],
    );
    const team = rows[0];
    if (!team) return json({ error: "Could not create team." }, 500);
    if (body.seedSample) {
      await seedSampleTeam(team.id);
    }
    await createStaffSession({
      id: team.id,
      name: team.name,
      pin_salt: pin.salt,
      pin_hash: pin.hash,
    });
    return json({ ok: true, teamName: team.name });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Setup failed." }, 500);
  }
}
