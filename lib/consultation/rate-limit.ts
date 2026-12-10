import "server-only"
import { createHash } from "crypto"

const WINDOW_MS = 10 * 60 * 1000
export const MAX_PER_WINDOW = 5
const hits = new Map<string, number[]>()

/** Best-effort per-instance limiter (first line of defence, also blocks bursts before touching the DB). */
export function memoryRateLimited(key: string): boolean {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k)
  }
  return recent.length > MAX_PER_WINDOW
}

export class MissingRateLimitSaltError extends Error {
  constructor() {
    super("RATE_LIMIT_SALT is not configured (min 32 characters).")
  }
}

/** Dedicated salt only. Never falls back to any Supabase key; fails closed when unset or too short. */
export function hashIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT
  if (!salt || salt.length < 32) throw new MissingRateLimitSaltError()
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 40)
}

export function windowStartIso(): string {
  return new Date(Date.now() - WINDOW_MS).toISOString()
}
