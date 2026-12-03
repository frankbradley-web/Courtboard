"use client";

import {
  FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import type {
  Player,
  PlayerStatus,
  Position,
  Practice,
  Rotation,
  TeamBootstrap,
} from "@/lib/types";
import { POSITION_GROUPS, STATUSES } from "@/lib/types";
import { compressFacePhoto } from "@/lib/photo";
import RotationsPanel from "@/components/RotationsPanel";

const emptyBootstrap: TeamBootstrap = {
  configured: false,
  teamName: null,
  isStaff: false,
  isSample: false,
  players: [],
  practices: [],
  rotations: [],
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.error === "string" ? data.error : "Something went wrong.",
    );
  }
  return data as T;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function statusLabel(status: PlayerStatus): string {
  if (status === "injured") return "Injured";
  if (status === "out") return "Out";
  return "Active";
}

export default function CourtboardApp() {
  const [data, setData] = useState<TeamBootstrap>(emptyBootstrap);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [editingPractice, setEditingPractice] = useState<Practice | null>(null);
  const [tab, setTab] = useState<"roster" | "rotations" | "practices">("roster");
  const [pending, startTransition] = useTransition();

  async function refresh() {
    const next = await api<TeamBootstrap>("/api/bootstrap");
    setData(next);
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const next = await api<TeamBootstrap>("/api/bootstrap");
        if (alive) setData(next);
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : "Failed to load.");
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const upcoming = useMemo(
    () =>
      [...data.practices].sort((a, b) =>
        a.practiceDate.localeCompare(b.practiceDate),
      ),
    [data.practices],
  );

  if (loading) {
    return (
      <main className="grid min-h-dvh place-items-center bg-paper text-mist">
        Warming up the gym…
      </main>
    );
  }

  if (!data.configured) {
    return (
      <SetupScreen
        error={error}
        busy={pending}
        onSubmit={(payload) => {
          setError(null);
          startTransition(async () => {
            try {
              await api("/api/setup", {
                method: "POST",
                body: JSON.stringify(payload),
              });
              await refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Setup failed.");
            }
          });
        }}
      />
    );
  }

  return (
    <main className="min-h-dvh bg-paper text-ink">
      <Hero
        teamName={data.teamName ?? "Your Team"}
        isStaff={data.isStaff}
        onStaff={() => setPinOpen(true)}
        onLock={() => {
          startTransition(async () => {
            await api("/api/session", { method: "DELETE" });
            await refresh();
          });
        }}
        onJumpRoster={() => {
          setTab("roster");
          requestAnimationFrame(() =>
            document
              .getElementById("main-tabs")
              ?.scrollIntoView({ behavior: "smooth" }),
          );
        }}
        onJumpPractices={() => {
          setTab("practices");
          requestAnimationFrame(() =>
            document
              .getElementById("main-tabs")
              ?.scrollIntoView({ behavior: "smooth" }),
          );
        }}
      />

      {data.isSample && (
        <p className="mx-auto max-w-5xl px-5 pt-5 text-sm text-mist">
          Sample roster, rotation, and practice loaded so you can poke around —
          edit or delete anything.
        </p>
      )}

      {error && (
        <p className="mx-auto max-w-5xl px-5 pt-4 text-sm text-warn">{error}</p>
      )}

      <div
        id="main-tabs"
        className="sticky top-0 z-20 border-y border-navy/10 bg-paper/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-5xl gap-1 px-3 py-2">
          {(
            [
              ["roster", "Rosters"],
              ["rotations", "Rotations"],
              ["practices", "Practice plans"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 px-3 py-2.5 text-sm font-semibold ${
                tab === id
                  ? "bg-navy text-white"
                  : "bg-white text-navy border border-navy/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "roster" && (
      <section id="roster" className="mx-auto max-w-5xl px-5 py-14">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-mist">Roster</p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-5xl font-extrabold tracking-tight">
              Who&apos;s on the floor
            </h2>
          </div>
          {data.isStaff && (
            <button
              type="button"
              onClick={() => {
                setEditingPlayer(null);
                setPlayerOpen(true);
              }}
              className="shrink-0 bg-lime px-4 py-2.5 text-sm font-semibold text-lime-ink transition hover:brightness-110"
            >
              Add player
            </button>
          )}
        </div>

        {data.players.length === 0 ? (
          <EmptyState
            title="No players yet"
            body="Add your roster so practice plans have faces and numbers behind them."
          />
        ) : (
          <ul className="divide-y divide-navy/10 border-y border-navy/10">
            {data.players.map((player, index) => (
              <li
                key={player.id}
                className="rise flex items-center gap-4 py-4"
                style={{ animationDelay: `${Math.min(index, 8) * 0.04}s` }}
              >
                {player.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={player.photoData}
                    alt=""
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-12 w-12 place-items-center bg-navy font-[family-name:var(--font-display)] text-2xl font-bold text-lime">
                    {player.jerseyNumber ?? "—"}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="truncate text-lg font-semibold">{player.name}</p>
                    <span className="text-sm text-mist">{player.position}</span>
                  </div>
                  <p className="text-sm text-mist">
                    #{player.jerseyNumber ?? "—"} · {statusLabel(player.status)}
                  </p>
                </div>
                {data.isStaff && (
                  <button
                    type="button"
                    className="text-sm text-mist underline-offset-4 hover:text-navy hover:underline"
                    onClick={() => {
                      setEditingPlayer(player);
                      setPlayerOpen(true);
                    }}
                  >
                    Edit
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {tab === "rotations" && (
        <RotationsPanel
          players={data.players}
          rotations={data.rotations}
          isStaff={data.isStaff}
          busy={pending}
          onCreate={(payload) => {
            setError(null);
            startTransition(async () => {
              try {
                const next = await api<{ rotations: Rotation[] }>(
                  "/api/rotations",
                  {
                    method: "POST",
                    body: JSON.stringify(payload),
                  },
                );
                setData((prev) => ({
                  ...prev,
                  rotations: next.rotations,
                  isSample: false,
                }));
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Could not save rotation.",
                );
              }
            });
          }}
          onSave={(payload) => {
            setError(null);
            startTransition(async () => {
              try {
                const { id, ...body } = payload;
                const next = await api<{ rotations: Rotation[] }>(
                  `/api/rotations/${id}`,
                  {
                    method: "PATCH",
                    body: JSON.stringify(body),
                  },
                );
                setData((prev) => ({
                  ...prev,
                  rotations: next.rotations,
                  isSample: false,
                }));
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Could not save rotation.",
                );
              }
            });
          }}
          onDelete={(id) => {
            startTransition(async () => {
              try {
                const next = await api<{ rotations: Rotation[] }>(
                  `/api/rotations/${id}`,
                  { method: "DELETE" },
                );
                setData((prev) => ({
                  ...prev,
                  rotations: next.rotations,
                  isSample: false,
                }));
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Could not delete rotation.",
                );
              }
            });
          }}
        />
      )}

      {tab === "practices" && (
      <section id="practices" className="mx-auto max-w-5xl px-5 py-14 pb-24">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-mist">
              Practice plans
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-5xl tracking-wide">
              What we&apos;re running
            </h2>
          </div>
          {data.isStaff && (
            <button
              type="button"
              onClick={() => {
                setEditingPractice(null);
                setPracticeOpen(true);
              }}
              className="shrink-0 border border-navy px-4 py-2.5 text-sm font-semibold text-navy transition hover:bg-lime hover:text-lime-ink"
            >
              New practice
            </button>
          )}
        </div>

        {upcoming.length === 0 ? (
          <EmptyState
            title="No practices scheduled"
            body="Map the session: date, focus, and the drill list your staff can follow."
          />
        ) : (
          <div className="space-y-6">
            {upcoming.map((practice, index) => (
              <article
                key={practice.id}
                className="rise border border-navy/10 bg-white p-5 shadow-sm sm:p-6"
                style={{ animationDelay: `${0.08 + index * 0.05}s` }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-navy-mid">
                      {formatDate(practice.practiceDate)}
                      {practice.startTime ? ` · ${practice.startTime}` : ""}
                    </p>
                    <h3 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight sm:text-4xl">
                      {practice.title}
                    </h3>
                    <p className="mt-2 max-w-2xl text-mist">
                      {practice.focus || "No focus set yet."}
                    </p>
                    {(practice.location || practice.notes) && (
                      <p className="mt-3 text-sm text-mist">
                        {practice.location}
                        {practice.location && practice.notes ? " · " : ""}
                        {practice.notes}
                      </p>
                    )}
                  </div>
                  {data.isStaff && (
                    <div className="flex gap-3">
                      <button
                        type="button"
                        className="text-sm text-mist underline-offset-4 hover:text-navy hover:underline"
                        onClick={() => {
                          setEditingPractice(practice);
                          setPracticeOpen(true);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="text-sm text-warn underline-offset-4 hover:underline"
                        onClick={() => {
                          startTransition(async () => {
                            try {
                              const next = await api<{ practices: Practice[] }>(
                                `/api/practices/${practice.id}`,
                                { method: "DELETE" },
                              );
                              setData((prev) => ({
                                ...prev,
                                practices: next.practices,
                                isSample: false,
                              }));
                            } catch (err) {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : "Delete failed.",
                              );
                            }
                          });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
                <ol className="mt-6 space-y-3">
                  {practice.drills.map((drill, drillIndex) => (
                    <li
                      key={drill.id}
                      className="grid grid-cols-[2.5rem_1fr_auto] gap-3 border-t border-navy/10 pt-3"
                    >
                      <span className="font-[family-name:var(--font-display)] text-xl text-mist">
                        {String(drillIndex + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="font-semibold">{drill.name}</p>
                        {drill.details && (
                          <p className="text-sm text-mist">{drill.details}</p>
                        )}
                      </div>
                      <span className="text-sm text-mist">
                        {drill.durationMinutes}m
                      </span>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}
      </section>
      )}

      {pinOpen && (
        <PinModal
          busy={pending}
          onClose={() => setPinOpen(false)}
          onSubmit={(pin) => {
            setError(null);
            startTransition(async () => {
              try {
                await api("/api/session", {
                  method: "POST",
                  body: JSON.stringify({ pin }),
                });
                await refresh();
                setPinOpen(false);
              } catch (err) {
                setError(err instanceof Error ? err.message : "PIN failed.");
              }
            });
          }}
        />
      )}

      {playerOpen && data.isStaff && (
        <PlayerModal
          initial={editingPlayer}
          busy={pending}
          onClose={() => setPlayerOpen(false)}
          onDelete={
            editingPlayer
              ? () => {
                  startTransition(async () => {
                    try {
                      const next = await api<{ players: Player[] }>(
                        `/api/roster/${editingPlayer.id}`,
                        { method: "DELETE" },
                      );
                      setData((prev) => ({
                        ...prev,
                        players: next.players,
                        isSample: false,
                      }));
                      setPlayerOpen(false);
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : "Delete failed.",
                      );
                    }
                  });
                }
              : undefined
          }
          onSubmit={(payload) => {
            setError(null);
            startTransition(async () => {
              try {
                const next = editingPlayer
                  ? await api<{ players: Player[] }>(
                      `/api/roster/${editingPlayer.id}`,
                      {
                        method: "PATCH",
                        body: JSON.stringify(payload),
                      },
                    )
                  : await api<{ players: Player[] }>("/api/roster", {
                      method: "POST",
                      body: JSON.stringify(payload),
                    });
                setData((prev) => ({
                  ...prev,
                  players: next.players,
                  isSample: false,
                }));
                setPlayerOpen(false);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Save failed.");
              }
            });
          }}
        />
      )}

      {practiceOpen && data.isStaff && (
        <PracticeModal
          initial={editingPractice}
          busy={pending}
          onClose={() => setPracticeOpen(false)}
          onSubmit={(payload) => {
            setError(null);
            startTransition(async () => {
              try {
                const next = editingPractice
                  ? await api<{ practices: Practice[] }>(
                      `/api/practices/${editingPractice.id}`,
                      {
                        method: "PATCH",
                        body: JSON.stringify(payload),
                      },
                    )
                  : await api<{ practices: Practice[] }>("/api/practices", {
                      method: "POST",
                      body: JSON.stringify(payload),
                    });
                setData((prev) => ({
                  ...prev,
                  practices: next.practices,
                  isSample: false,
                }));
                setPracticeOpen(false);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Save failed.");
              }
            });
          }}
        />
      )}
    </main>
  );
}

function Hero({
  teamName,
  isStaff,
  onStaff,
  onLock,
  onJumpRoster,
  onJumpPractices,
}: {
  teamName: string;
  isStaff: boolean;
  onStaff: () => void;
  onLock: () => void;
  onJumpRoster: () => void;
  onJumpPractices: () => void;
}) {
  return (
    <section className="relative isolate min-h-[100dvh] overflow-hidden bg-navy">
      <div
        className="absolute inset-0 bg-cover"
        style={{
          backgroundImage: "url(/brand/indoor-hero-spike.jpg)",
          backgroundPosition: "center 35%",
        }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,22,51,0.42)_0%,rgba(0,22,51,0.68)_42%,rgba(0,22,51,0.95)_100%)]" />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-5xl flex-col px-5 pb-14 pt-6">
        <header className="flex items-start justify-between gap-3">
          <div className="rounded-md bg-white px-3 py-2 shadow-sm">
            <img
              src="/brand/brusa-logo.png"
              alt="BRUSA Volleyball"
              className="h-12 w-auto sm:h-14"
            />
          </div>
          <button
            type="button"
            onClick={isStaff ? onLock : onStaff}
            className="shrink-0 whitespace-nowrap bg-black px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-navy-mid"
          >
            {isStaff ? "Staff on" : "Staff PIN"}
          </button>
        </header>

        <div className="mt-auto">
          <div className="mb-5 overflow-hidden bg-lime py-2 text-lime-ink">
            <div className="marquee-track gap-8 px-4 text-xs font-semibold uppercase tracking-[0.2em]">
              <span>BRUSA Volleyball — Indoor club · HS Locals · Temecula</span>
              <span>BRUSA Volleyball — Indoor club · HS Locals · Temecula</span>
              <span>BRUSA Volleyball — Indoor club · HS Locals · Temecula</span>
              <span>BRUSA Volleyball — Indoor club · HS Locals · Temecula</span>
            </div>
          </div>
          <div className="rise mb-4 inline-flex rounded-full bg-white/95 p-2 shadow-sm">
            <img
              src="/brand/brusa-hummingbird.png"
              alt=""
              className="h-14 w-auto sm:h-16"
            />
          </div>
          <p className="rise font-[family-name:var(--font-display)] text-5xl font-extrabold leading-[0.95] tracking-tight text-white sm:text-7xl">
            {teamName}
          </p>
          <div className="streak mt-4 h-1.5 w-28 bg-lime" />
          <h1 className="rise rise-delay-1 mt-5 max-w-xl text-xl font-medium leading-snug text-white sm:text-2xl">
            Indoor roster and practice plans for BRUSA HS Locals.
          </h1>
          <p className="rise rise-delay-2 mt-3 max-w-lg text-sm text-white/75 sm:text-base">
            Development, experience, and love of the game — keep the lineup and
            next practice drill list in one place.
          </p>
          <div className="rise rise-delay-3 mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onJumpRoster}
              className="bg-lime px-5 py-3 text-sm font-semibold text-lime-ink transition hover:brightness-105"
            >
              Open roster
            </button>
            <button
              type="button"
              onClick={onJumpPractices}
              className="border border-white/40 px-5 py-3 text-sm font-semibold text-white transition hover:border-lime hover:text-lime"
            >
              See practices
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="border border-dashed border-navy/20 px-5 py-10">
      <p className="font-[family-name:var(--font-display)] text-3xl tracking-wide">
        {title}
      </p>
      <p className="mt-2 max-w-md text-mist">{body}</p>
    </div>
  );
}

function SetupScreen({
  onSubmit,
  busy,
  error,
}: {
  onSubmit: (payload: {
    teamName: string;
    pin: string;
    seedSample: boolean;
  }) => void;
  busy: boolean;
  error: string | null;
}) {
  const [teamName, setTeamName] = useState("Brusa HS Locals");
  const [pin, setPin] = useState("");
  const [seedSample, setSeedSample] = useState(true);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ teamName, pin, seedSample });
  }

  return (
    <main className="relative isolate min-h-dvh overflow-hidden bg-navy">
      <div
        className="absolute inset-0 bg-cover"
        style={{
          backgroundImage: "url(/brand/indoor-hero-spike.jpg)",
          backgroundPosition: "center 35%",
        }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,22,51,0.5),rgba(0,22,51,0.92))]" />
      <div className="relative z-10 mx-auto flex min-h-dvh max-w-lg flex-col justify-end px-5 pb-12 pt-10">
        <div className="self-start rounded-md bg-white px-3 py-2 shadow-sm">
          <img
            src="/brand/brusa-logo.png"
            alt="BRUSA Volleyball"
            className="h-14 w-auto"
          />
        </div>
        <h1 className="rise mt-8 font-[family-name:var(--font-display)] text-5xl font-extrabold leading-none tracking-tight text-white sm:text-6xl">
          Set up HS Locals
        </h1>
        <p className="rise rise-delay-1 mt-4 text-white/75">
          Confirm the team name and pick a staff PIN. Use that PIN anytime you
          edit roster or practices.
        </p>
        <form
          onSubmit={handleSubmit}
          className="rise rise-delay-2 mt-8 space-y-4 border border-white/15 bg-white p-5 text-ink shadow-xl"
        >
          <label className="block space-y-2">
            <span className="text-xs uppercase tracking-[0.18em] text-mist">
              Team name
            </span>
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              className="w-full border border-navy/15 bg-paper px-3 py-3 outline-none ring-lime focus:ring-1"
            />
          </label>
          <label className="block space-y-2">
            <span className="text-xs uppercase tracking-[0.18em] text-mist">
              Staff PIN (4–8 digits)
            </span>
            <input
              required
              inputMode="numeric"
              pattern="\d{4,8}"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="••••"
              className="w-full border border-navy/15 bg-paper px-3 py-3 outline-none ring-lime focus:ring-1"
            />
          </label>
          <label className="flex items-start gap-3 text-sm text-mist">
            <input
              type="checkbox"
              checked={seedSample}
              onChange={(e) => setSeedSample(e.target.checked)}
              className="mt-1"
            />
            Start with a sample roster and one practice plan
          </label>
          {error && <p className="text-sm text-warn">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-black px-4 py-3 font-semibold text-white transition hover:bg-navy disabled:opacity-60"
          >
            {busy ? "Setting up…" : "Open Courtboard"}
          </button>
        </form>
      </div>
    </main>
  );
}

function ModalShell({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/65 p-0 sm:place-items-center sm:p-6">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[92dvh] w-full overflow-y-auto border border-navy/10 bg-white p-5 text-ink sm:max-w-lg sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-mist hover:text-navy"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PinModal({
  onSubmit,
  onClose,
  busy,
}: {
  onSubmit: (pin: string) => void;
  onClose: () => void;
  busy: boolean;
}) {
  const [pin, setPin] = useState("");
  return (
    <ModalShell title="Staff unlock" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(pin);
        }}
      >
        <p className="text-sm text-mist">
          Enter the staff PIN to add or edit roster and practice plans.
        </p>
        <input
          autoFocus
          required
          inputMode="numeric"
          pattern="\d{4,8}"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
          className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          placeholder="PIN"
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full bg-lime px-4 py-3 font-semibold text-lime-ink disabled:opacity-60"
        >
          {busy ? "Checking…" : "Unlock"}
        </button>
      </form>
    </ModalShell>
  );
}

function PlayerModal({
  initial,
  onSubmit,
  onDelete,
  onClose,
  busy,
}: {
  initial: Player | null;
  onSubmit: (payload: {
    name: string;
    jerseyNumber: number | null;
    position: Position;
    status: PlayerStatus;
    notes: string;
    photoData: string;
  }) => void;
  onDelete?: () => void;
  onClose: () => void;
  busy: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [jersey, setJersey] = useState(
    initial?.jerseyNumber != null ? String(initial.jerseyNumber) : "",
  );
  const [position, setPosition] = useState<Position>(initial?.position ?? "OH");
  const [status, setStatus] = useState<PlayerStatus>(initial?.status ?? "active");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [photoData, setPhotoData] = useState(initial?.photoData ?? "");
  const [photoError, setPhotoError] = useState<string | null>(null);

  return (
    <ModalShell title={initial ? "Edit player" : "Add player"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            name,
            jerseyNumber: jersey === "" ? null : Number(jersey),
            position,
            status,
            notes,
            photoData,
          });
        }}
      >
        <Field label="Player photo">
          <div className="flex items-center gap-3">
            {photoData ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoData}
                alt=""
                className="h-16 w-16 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-lime">
                No photo
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <label className="inline-flex cursor-pointer items-center justify-center bg-navy px-3 py-2 text-sm font-semibold text-white">
                {photoData ? "Change photo" : "Add photo"}
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setPhotoError(null);
                      setPhotoData(await compressFacePhoto(file));
                    } catch (err) {
                      setPhotoError(
                        err instanceof Error ? err.message : "Photo failed.",
                      );
                    }
                  }}
                />
              </label>
              {photoData && (
                <button
                  type="button"
                  className="block text-sm text-warn"
                  onClick={() => setPhotoData("")}
                >
                  Remove photo
                </button>
              )}
              <p className="text-xs text-mist">
                This photo shows on Rosters and in rotation circles.
              </p>
            </div>
          </div>
          {photoError && <p className="text-sm text-warn">{photoError}</p>}
        </Field>
        <Field label="Name">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Number">
            <input
              inputMode="numeric"
              value={jersey}
              onChange={(e) =>
                setJersey(e.target.value.replace(/\D/g, "").slice(0, 2))
              }
              className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
            />
          </Field>
          <Field label="Position">
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as Position)}
              className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
            >
              {POSITION_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Status">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as PlayerStatus)}
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Notes">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          />
        </Field>
        <button
          type="submit"
          disabled={busy}
          className="w-full bg-lime px-4 py-3 font-semibold text-lime-ink disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save player"}
        </button>
        {onDelete && (
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            className="w-full text-sm text-warn"
          >
            Remove from roster
          </button>
        )}
      </form>
    </ModalShell>
  );
}

function PracticeModal({
  initial,
  onSubmit,
  onClose,
  busy,
}: {
  initial: Practice | null;
  onSubmit: (payload: {
    title: string;
    practiceDate: string;
    startTime: string;
    location: string;
    focus: string;
    notes: string;
    drills: {
      name: string;
      durationMinutes: number;
      details: string;
    }[];
  }) => void;
  onClose: () => void;
  busy: boolean;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [practiceDate, setPracticeDate] = useState(
    initial?.practiceDate ?? new Date().toISOString().slice(0, 10),
  );
  const [startTime, setStartTime] = useState(initial?.startTime ?? "18:00");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [focus, setFocus] = useState(initial?.focus ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [drills, setDrills] = useState(
    initial?.drills.map((d) => ({
      name: d.name,
      durationMinutes: d.durationMinutes,
      details: d.details,
    })) ?? [{ name: "", durationMinutes: 10, details: "" }],
  );

  return (
    <ModalShell
      title={initial ? "Edit practice" : "New practice"}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            title,
            practiceDate,
            startTime,
            location,
            focus,
            notes,
            drills: drills.filter((d) => d.name.trim()),
          });
        }}
      >
        <Field label="Title">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input
              required
              type="date"
              value={practiceDate}
              onChange={(e) => setPracticeDate(e.target.value)}
              className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
            />
          </Field>
          <Field label="Start">
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
            />
          </Field>
        </div>
        <Field label="Location">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          />
        </Field>
        <Field label="Focus">
          <input
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder="Serve receive under pressure"
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          />
        </Field>
        <Field label="Notes">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full border border-navy/15 bg-transparent px-3 py-3 outline-none ring-lime focus:ring-1"
          />
        </Field>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.18em] text-mist">Drills</p>
            <button
              type="button"
              className="text-sm font-semibold text-navy"
              onClick={() =>
                setDrills((prev) => [
                  ...prev,
                  { name: "", durationMinutes: 10, details: "" },
                ])
              }
            >
              Add drill
            </button>
          </div>
          {drills.map((drill, index) => (
            <div key={index} className="space-y-2 border border-navy/10 p-3">
              <input
                required={index === 0}
                value={drill.name}
                onChange={(e) =>
                  setDrills((prev) =>
                    prev.map((d, i) =>
                      i === index ? { ...d, name: e.target.value } : d,
                    ),
                  )
                }
                placeholder="Drill name"
                className="w-full border border-navy/15 bg-transparent px-3 py-2 outline-none ring-lime focus:ring-1"
              />
              <div className="grid grid-cols-[7rem_1fr] gap-2">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={drill.durationMinutes}
                  onChange={(e) =>
                    setDrills((prev) =>
                      prev.map((d, i) =>
                        i === index
                          ? {
                              ...d,
                              durationMinutes: Number(e.target.value) || 1,
                            }
                          : d,
                      ),
                    )
                  }
                  className="w-full border border-navy/15 bg-transparent px-3 py-2 outline-none ring-lime focus:ring-1"
                />
                <input
                  value={drill.details}
                  onChange={(e) =>
                    setDrills((prev) =>
                      prev.map((d, i) =>
                        i === index ? { ...d, details: e.target.value } : d,
                      ),
                    )
                  }
                  placeholder="Details"
                  className="w-full border border-navy/15 bg-transparent px-3 py-2 outline-none ring-lime focus:ring-1"
                />
              </div>
              {drills.length > 1 && (
                <button
                  type="button"
                  className="text-xs text-mist"
                  onClick={() =>
                    setDrills((prev) => prev.filter((_, i) => i !== index))
                  }
                >
                  Remove drill
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full bg-lime px-4 py-3 font-semibold text-lime-ink disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save practice"}
        </button>
      </form>
    </ModalShell>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-xs uppercase tracking-[0.18em] text-mist">
        {label}
      </span>
      {children}
    </label>
  );
}
