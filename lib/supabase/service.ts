import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Server-only Supabase client authenticated with `SUPABASE_SERVICE_ROLE_KEY`.
 * Bypasses RLS — use strictly for vetted server-side system operations
 * (persistent rate limiting, global daily email cap counting, cron digests, invite registration).
 * Returns `null` when env vars are absent so callers can fail closed or degrade safely.
 */
export function createServiceRoleClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!supabaseUrl || !serviceKey) return null

  return createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
