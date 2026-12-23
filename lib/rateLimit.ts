import type { SupabaseClient } from '@supabase/supabase-js'
import { createServiceRoleClient } from '@/lib/supabase/service'

// In-memory rate limiter with expired-entry cleanup (used as fallback or for unauthenticated routes).
const store = new Map<string, { count: number; resetAt: number }>()

/** Clears the in-memory fallback store (for isolated unit tests). */
export function resetRateLimitStore(): void {
  store.clear()
}

function pruneExpired(now: number) {
  if (store.size < 250) return
  for (const [k, v] of store.entries()) {
    if (v.resetAt <= now) store.delete(k)
  }
}

/** Returns true when `key` has exceeded `limit` requests within `windowMs`. */
export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  pruneExpired(now)
  const entry = store.get(key)
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return false
  }
  if (entry.count >= limit) return true
  entry.count++
  return false
}

/**
 * Persistent cross-Lambda rate limiter backed by the `service_role`-only Postgres RPC
 * `check_rate_limit`. Falls back transparently to the in-memory limiter if the service-role
 * client or RPC is unavailable (e.g. unit tests or before the SQL migration is applied).
 */
export async function checkPersistentRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  serviceClient?: SupabaseClient | null
): Promise<boolean> {
  const client = serviceClient !== undefined ? serviceClient : createServiceRoleClient()
  if (client) {
    try {
      const { data, error } = await client.rpc('check_rate_limit', {
        p_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      })
      if (!error && typeof data === 'boolean') {
        return !data // RPC returns true when allowed; we return true when limited
      }
    } catch {
      // Fall back to in-memory limiter when RPC is unavailable
    }
  }
  return isRateLimited(key, limit, windowSeconds * 1000)
}
