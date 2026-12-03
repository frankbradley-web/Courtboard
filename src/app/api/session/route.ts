import {
  assertSameOrigin,
  clearStaffSession,
  createStaffSession,
  getTeam,
  verifyPin,
} from "@/lib/auth";
import { json, pinSchema, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const team = await getTeam();
    if (!team) return json({ error: "Team is not set up yet." }, 400);
    const body = await readJson(request, pinSchema);
    if (!verifyPin(body.pin, team.pin_salt, team.pin_hash)) {
      return json({ error: "Incorrect PIN." }, 401);
    }
    await createStaffSession(team);
    return json({ ok: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(error);
    return json({ error: "Could not sign in." }, 500);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    await clearStaffSession();
    return json({ ok: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return json({ error: "Could not sign out." }, 500);
  }
}
