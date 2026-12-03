import { z } from "zod";
import { POSITIONS, ROTATION_SYSTEMS, STATUSES } from "./types";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw json({ error: "Invalid JSON body." }, 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      400,
    );
  }
  return parsed.data;
}

export const setupSchema = z.object({
  teamName: z.string().trim().min(2).max(60),
  pin: z.string().regex(/^\d{4,8}$/, "PIN must be 4–8 digits."),
  seedSample: z.boolean().optional().default(true),
});

export const pinSchema = z.object({
  pin: z.string().regex(/^\d{4,8}$/, "PIN must be 4–8 digits."),
});

const photoSchema = z
  .string()
  .max(450_000, "Photo is too large. Use a smaller face photo.")
  .refine(
    (value) =>
      value === "" ||
      /^data:image\/(jpeg|jpg|png|webp);base64,/.test(value),
    "Photo must be a JPEG, PNG, or WebP image.",
  );

export const playerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  jerseyNumber: z.number().int().min(0).max(99).nullable().optional(),
  position: z.enum(POSITIONS),
  status: z.enum(STATUSES).optional().default("active"),
  notes: z.string().max(280).optional().default(""),
  photoData: photoSchema.optional().default(""),
});

export const drillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  durationMinutes: z.number().int().min(1).max(180),
  details: z.string().max(400).optional().default(""),
});

export const practiceSchema = z.object({
  title: z.string().trim().min(1).max(100),
  practiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().max(20).optional().default(""),
  location: z.string().max(100).optional().default(""),
  focus: z.string().max(160).optional().default(""),
  notes: z.string().max(500).optional().default(""),
  drills: z.array(drillSchema).max(20).optional().default([]),
});

export const rotationSlotSchema = z.object({
  courtPosition: z.number().int().min(1).max(6),
  playerId: z.string().uuid().nullable(),
});

export const rotationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  system: z.enum(ROTATION_SYSTEMS),
  notes: z.string().max(500).optional().default(""),
  slots: z.array(rotationSlotSchema).length(6),
});
