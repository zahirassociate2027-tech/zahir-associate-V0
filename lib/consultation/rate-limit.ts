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

export function hashIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "za"
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 40)
}

export function windowStartIso(): string {
  return new Date(Date.now() - WINDOW_MS).toISOString()
}
