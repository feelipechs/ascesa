// Simple in-memory sliding-window rate limiter for public routes.
// Zero dependencies. Each server instance keeps its own counters, so behind
// N serverless instances the effective limit multiplies — acceptable for our
// scale (single VPS / hobby deploy). If that changes, swap the Map for
// Redis/Upstash keeping the same `checkRateLimit` interface.

type Bucket = number[]

const hits = new Map<string, Bucket>()

// Drop expired windows every 10 min so the map doesn't grow forever.
setInterval(
  () => {
    const now = Date.now()
    for (const [key, stamps] of hits) {
      const fresh = stamps.filter((t) => now - t < MAX_WINDOW_MS)
      if (fresh.length === 0) hits.delete(key)
      else hits.set(key, fresh)
    }
  },
  10 * 60 * 1000,
).unref?.()

const MAX_WINDOW_MS = 60 * 1000

export const PUBLIC_LIMITS = {
  registrations: { limit: 5, windowMs: MAX_WINDOW_MS },
  fiscalNotes: { limit: 10, windowMs: MAX_WINDOW_MS },
  contact: { limit: 10, windowMs: MAX_WINDOW_MS },
} as const

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]!.trim()
  return req.headers.get('x-real-ip') ?? 'unknown'
}

export function checkRateLimit(opts: { key: string; limit: number; windowMs: number }): boolean {
  const now = Date.now()
  const stamps = (hits.get(opts.key) ?? []).filter((t) => now - t < opts.windowMs)
  if (stamps.length >= opts.limit) {
    hits.set(opts.key, stamps)
    return false
  }
  stamps.push(now)
  hits.set(opts.key, stamps)
  return true
}
