import { getTeam, isStaffSession } from "@/lib/auth";
import { listPlayers, listPractices } from "@/lib/data";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const team = await getTeam();
  if (!team) {
    return json({
      configured: false,
      teamName: null,
      isStaff: false,
      isSample: false,
      players: [],
      practices: [],
    });
  }
  const [players, practices, isStaff] = await Promise.all([
    listPlayers(team.id),
    listPractices(team.id),
    isStaffSession(),
  ]);
  const isSample = practices.some((p) =>
    p.notes.toLowerCase().includes("sample plan"),
  );
  return json({
    configured: true,
    teamName: team.name,
    isStaff,
    isSample,
    players,
    practices,
  });
}
