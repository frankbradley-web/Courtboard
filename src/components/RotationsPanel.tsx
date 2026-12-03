"use client";

import { useEffect, useMemo, useState } from "react";
import type { Player, Rotation, RotationSystem } from "@/lib/types";
import {
  COURT_LABELS,
  ROTATION_SYSTEM_INFO,
  ROTATION_SYSTEMS,
  positionLabel,
} from "@/lib/types";
import {
  pointsForPhase,
  zoneAfterRotations,
} from "@/lib/court-layout";

function emptySlots(): { courtPosition: number; playerId: string | null }[] {
  return [1, 2, 3, 4, 5, 6].map((courtPosition) => ({
    courtPosition,
    playerId: null,
  }));
}

type Phase = "service" | "serveReceive";

export default function RotationsPanel({
  players,
  rotations,
  isStaff,
  busy,
  onSave,
  onCreate,
  onDelete,
}: {
  players: Player[];
  rotations: Rotation[];
  isStaff: boolean;
  busy: boolean;
  onSave: (rotation: {
    id: string;
    name: string;
    system: RotationSystem;
    notes: string;
    slots: { courtPosition: number; playerId: string | null }[];
  }) => void;
  onCreate: (rotation: {
    name: string;
    system: RotationSystem;
    notes: string;
    slots: { courtPosition: number; playerId: string | null }[];
  }) => void;
  onDelete: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | "new">(
    rotations[0]?.id ?? "new",
  );
  const selected = rotations.find((r) => r.id === selectedId) ?? null;
  const [name, setName] = useState(selected?.name ?? "Starting lineup");
  const [system, setSystem] = useState<RotationSystem>(
    selected?.system ?? "5-1",
  );
  const [notes, setNotes] = useState(selected?.notes ?? "");
  const [slots, setSlots] = useState(selected?.slots ?? emptySlots());
  const [activeSpot, setActiveSpot] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("service");
  const [rotationStep, setRotationStep] = useState(0);
  const [animating, setAnimating] = useState(false);

  function loadRotation(rotation: Rotation | null) {
    if (!rotation) {
      setSelectedId("new");
      setName("Starting lineup");
      setSystem("5-1");
      setNotes("");
      setSlots(emptySlots());
      setActiveSpot(null);
      setRotationStep(0);
      setPhase("service");
      return;
    }
    setSelectedId(rotation.id);
    setName(rotation.name);
    setSystem(rotation.system);
    setNotes(rotation.notes);
    setSlots(rotation.slots);
    setActiveSpot(null);
    setRotationStep(0);
    setPhase("service");
  }

  // Keep selection in sync when parent list updates after save.
  useEffect(() => {
    if (selectedId === "new") return;
    const next = rotations.find((r) => r.id === selectedId);
    if (next) {
      setSlots(next.slots);
      setName(next.name);
      setSystem(next.system);
      setNotes(next.notes);
    }
  }, [rotations, selectedId]);

  const assignedIds = useMemo(
    () => new Set(slots.map((s) => s.playerId).filter(Boolean) as string[]),
    [slots],
  );

  const bench = players.filter(
    (p) => p.status !== "out" && !assignedIds.has(p.id),
  );

  const info = ROTATION_SYSTEM_INFO[system];
  const layout = pointsForPhase(phase);

  const tokens = useMemo(() => {
    return slots
      .filter((slot) => slot.playerId)
      .map((slot) => {
        const player = players.find((p) => p.id === slot.playerId) ?? null;
        const zone = zoneAfterRotations(slot.courtPosition, rotationStep);
        const point = layout[zone];
        return {
          startZone: slot.courtPosition,
          zone,
          player,
          playerId: slot.playerId as string,
          x: point.x,
          y: point.y,
        };
      });
  }, [slots, players, rotationStep, layout]);

  const setterCount = tokens.filter((t) => t.player?.position === "S").length;

  function assignToSpot(playerId: string | null) {
    if (activeSpot == null) return;
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.courtPosition === activeSpot) {
          return { ...slot, playerId };
        }
        if (playerId && slot.playerId === playerId) {
          return { ...slot, playerId: null };
        }
        return slot;
      }),
    );
  }

  function runRotate() {
    if (animating) return;
    setAnimating(true);
    setActiveSpot(null);
    setRotationStep((step) => (step + 1) % 6);
    window.setTimeout(() => setAnimating(false), 700);
  }

  function resetDemo() {
    setRotationStep(0);
    setPhase("service");
    setActiveSpot(null);
  }

  return (
    <section id="rotations" className="mx-auto max-w-5xl px-5 py-10">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.22em] text-mist">Rotations</p>
        <h2 className="mt-2 font-[family-name:var(--font-display)] text-5xl font-extrabold tracking-tight">
          Court lineup
        </h2>
        <p className="mt-2 max-w-2xl text-mist">
          Circles are court spots. Put a face in each circle, then watch the
          lineup move for service, serve receive, and a side-out rotate.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {rotations.map((rotation) => (
          <button
            key={rotation.id}
            type="button"
            onClick={() => loadRotation(rotation)}
            className={`px-3 py-2 text-sm font-semibold ${
              selectedId === rotation.id
                ? "bg-navy text-white"
                : "border border-navy/15 bg-white text-navy"
            }`}
          >
            {rotation.name} · {rotation.system}
          </button>
        ))}
        {isStaff && (
          <button
            type="button"
            onClick={() => loadRotation(null)}
            className={`px-3 py-2 text-sm font-semibold ${
              selectedId === "new"
                ? "bg-lime text-lime-ink"
                : "border border-dashed border-navy/30 text-navy"
            }`}
          >
            + New rotation
          </button>
        )}
      </div>

      <div className="mb-4 border border-navy/10 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {ROTATION_SYSTEMS.map((value) => (
            <button
              key={value}
              type="button"
              disabled={!isStaff}
              onClick={() => setSystem(value)}
              className={`px-3 py-2 text-sm font-semibold ${
                system === value
                  ? "bg-lime text-lime-ink"
                  : "border border-navy/15 text-navy"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-mist">{info.blurb}</p>
        <p className="mt-2 text-sm text-navy">
          Setters on court: {setterCount} (this system wants {info.setters}).
        </p>
      </div>

      {isStaff && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <label className="block space-y-2">
            <span className="text-xs uppercase tracking-[0.18em] text-mist">
              Rotation name
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-navy/15 bg-white px-3 py-3 outline-none ring-lime focus:ring-1"
            />
          </label>
          <label className="block space-y-2">
            <span className="text-xs uppercase tracking-[0.18em] text-mist">
              Notes
            </span>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-navy/15 bg-white px-3 py-3 outline-none ring-lime focus:ring-1"
              placeholder="Serve-receive focus, libero swap, etc."
            />
          </label>
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPhase("service")}
          className={`px-3 py-2 text-sm font-semibold ${
            phase === "service"
              ? "bg-navy text-white"
              : "border border-navy/15 bg-white text-navy"
          }`}
        >
          Service
        </button>
        <button
          type="button"
          onClick={() => setPhase("serveReceive")}
          className={`px-3 py-2 text-sm font-semibold ${
            phase === "serveReceive"
              ? "bg-navy text-white"
              : "border border-navy/15 bg-white text-navy"
          }`}
        >
          Serve receive
        </button>
        <button
          type="button"
          onClick={runRotate}
          disabled={animating}
          className="bg-lime px-3 py-2 text-sm font-semibold text-lime-ink disabled:opacity-60"
        >
          {animating ? "Rotating…" : "Side-out rotate →"}
        </button>
        <button
          type="button"
          onClick={resetDemo}
          className="border border-navy/15 px-3 py-2 text-sm font-semibold text-navy"
        >
          Reset demo
        </button>
      </div>
      <p className="mb-3 text-sm text-mist">
        Showing rotation step {rotationStep + 1} of 6 ·{" "}
        {phase === "service"
          ? "Service: base zones, server at P1."
          : "Serve receive: passers step in; still the same rotation order."}
      </p>

      <div className="relative mx-auto mb-6 aspect-[3/4] w-full max-w-md overflow-hidden rounded-xl border-2 border-navy bg-[linear-gradient(180deg,#1e3a5f_0%,#0a1628_100%)] shadow-lg sm:aspect-[4/5]">
        {/* Court markings */}
        <div className="pointer-events-none absolute inset-x-4 top-3 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-lime">
          Net
        </div>
        <div className="pointer-events-none absolute inset-x-6 top-[12%] h-0.5 bg-lime/80" />
        <div className="pointer-events-none absolute inset-x-6 top-[48%] border-t border-dashed border-white/35" />
        <div className="pointer-events-none absolute inset-y-[12%] left-6 w-0.5 bg-white/25" />
        <div className="pointer-events-none absolute inset-y-[12%] right-6 w-0.5 bg-white/25" />
        <div className="pointer-events-none absolute inset-x-6 bottom-[8%] h-0.5 bg-white/40" />

        {/* Empty zone guides (starting spots only while demo is at step 1) */}
        {rotationStep === 0 &&
          [1, 2, 3, 4, 5, 6].map((zone) => {
            const point = layout[zone];
            const filled = tokens.some((t) => t.zone === zone);
            if (filled) return null;
            return (
              <button
                key={`guide-${zone}`}
                type="button"
                disabled={!isStaff || animating}
                onClick={() =>
                  setActiveSpot((prev) => (prev === zone ? null : zone))
                }
                className={`absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed transition-all duration-500 ease-out ${
                  activeSpot === zone
                    ? "border-lime bg-lime/20"
                    : "border-white/35 bg-white/5"
                }`}
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                aria-label={`Court spot P${zone}`}
              >
                <span className="text-xs font-bold text-white/80">P{zone}</span>
              </button>
            );
          })}

        {/* Player face circles */}
        {tokens.map((token) => (
          <button
            key={token.playerId}
            type="button"
            disabled={!isStaff || animating || rotationStep !== 0}
            onClick={() => {
              if (rotationStep !== 0) return;
              setActiveSpot((prev) =>
                prev === token.startZone ? null : token.startZone,
              );
            }}
            className={`court-token absolute flex h-[4.5rem] w-[4.5rem] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 shadow-lg transition-all duration-500 ease-out ${
              activeSpot === token.startZone
                ? "border-lime scale-105"
                : "border-white"
            } ${animating ? "z-20" : "z-10"}`}
            style={{
              left: `${token.x}%`,
              top: `${token.y}%`,
              background: token.player?.photoData
                ? `center / cover no-repeat url(${token.player.photoData})`
                : "#001633",
            }}
            aria-label={`${token.player?.name ?? "Player"} in P${token.zone}`}
          >
            {!token.player?.photoData && (
              <span className="font-[family-name:var(--font-display)] text-xl font-bold text-lime">
                {token.player?.jerseyNumber ?? "—"}
              </span>
            )}
            <span className="absolute -bottom-5 whitespace-nowrap rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              P{token.zone} · {token.player?.position ?? ""}
            </span>
          </button>
        ))}
      </div>

      {isStaff && activeSpot != null && rotationStep === 0 && (
        <div className="mb-6 border border-navy/10 bg-white p-4">
          <p className="text-sm font-semibold text-navy">
            Assign face to P{activeSpot} ({COURT_LABELS[activeSpot]})
          </p>
          <p className="mt-1 text-xs text-mist">
            Faces sit in the circles. Use Service / Serve receive and Side-out
            rotate to animate the lineup.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => assignToSpot(null)}
              className="border border-warn px-3 py-2 text-sm text-warn"
            >
              Clear spot
            </button>
            {bench.map((player) => (
              <button
                key={player.id}
                type="button"
                onClick={() => assignToSpot(player.id)}
                className="inline-flex items-center gap-2 border border-navy/15 px-3 py-2 text-sm"
              >
                {player.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={player.photoData}
                    alt=""
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-navy text-xs text-lime">
                    {player.jerseyNumber ?? "—"}
                  </span>
                )}
                {player.name} · {player.position}
              </button>
            ))}
            {bench.length === 0 && (
              <p className="text-sm text-mist">
                Everyone available is already on the court.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mb-6">
        <p className="mb-2 text-xs uppercase tracking-[0.18em] text-mist">
          Bench / not in this six
        </p>
        {bench.length === 0 ? (
          <p className="text-sm text-mist">No players left on the bench.</p>
        ) : (
          <ul className="divide-y divide-navy/10 border-y border-navy/10">
            {bench.map((player) => (
              <li key={player.id} className="flex items-center gap-3 py-3">
                {player.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={player.photoData}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-10 w-10 place-items-center bg-navy font-bold text-lime">
                    {player.jerseyNumber ?? "—"}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{player.name}</p>
                  <p className="text-sm text-mist">
                    {positionLabel(player.position)}
                  </p>
                </div>
                {isStaff && activeSpot != null && rotationStep === 0 && (
                  <button
                    type="button"
                    className="text-sm font-semibold text-navy"
                    onClick={() => assignToSpot(player.id)}
                  >
                    Put in P{activeSpot}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {isStaff && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={() => {
              const payload = {
                name: name.trim(),
                system,
                notes,
                slots,
              };
              if (selectedId === "new") onCreate(payload);
              else onSave({ id: selectedId, ...payload });
            }}
            className="bg-lime px-5 py-3 text-sm font-semibold text-lime-ink disabled:opacity-60"
          >
            {busy
              ? "Saving…"
              : selectedId === "new"
                ? "Save new rotation"
                : "Save rotation"}
          </button>
          {selectedId !== "new" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(selectedId)}
              className="text-sm text-warn"
            >
              Delete rotation
            </button>
          )}
        </div>
      )}
    </section>
  );
}
