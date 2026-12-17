import { describe, expect, it } from 'vitest'
import fs from 'fs'
import path from 'path'

const schemaSql = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/schema.sql'),
  'utf8'
)
const migrationSql = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/20261217_realtor_mvp_hardening.sql'),
  'utf8'
)

describe('Database schema & multi-realtor RLS isolation', () => {
  it('enables RLS on every application table', () => {
    const tables = [
      'profiles',
      'clients',
      'properties',
      'email_templates',
      'documents',
      'follow_ups',
      'client_history',
      'property_match_cache',
      'api_rate_limits',
      'email_send_logs',
    ]
    for (const table of tables) {
      expect(schemaSql.toLowerCase()).toContain(`alter table ${table}`)
      expect(schemaSql.toLowerCase()).toContain('enable row level security')
    }
  })

  it('enforces composite (client_id, realtor_id) foreign keys to block cross-tenant FK injection', () => {
    expect(schemaSql).toContain('uq_clients_id_realtor')
    expect(schemaSql).toContain('fk_documents_client_realtor')
    expect(schemaSql).toContain('fk_follow_ups_client_realtor')
    expect(schemaSql).toContain('fk_client_history_client_realtor')

    expect(migrationSql).toContain('uq_clients_id_realtor')
    expect(migrationSql).toContain('fk_documents_client_realtor')
    expect(migrationSql).toContain('fk_follow_ups_client_realtor')
    expect(migrationSql).toContain('fk_client_history_client_realtor')
  })

  it('enforces parent client ownership inside RLS WITH CHECK on child tables', () => {
    const lowerMig = migrationSql.toLowerCase()
    expect(lowerMig).toContain('create policy "own documents insert"')
    expect(lowerMig).toContain('create policy "own followups insert"')
    expect(lowerMig).toContain('create policy "own history insert"')
    expect(schemaSql.toLowerCase()).toContain('exists (select 1 from public.clients c where c.id = client_id and c.realtor_id = auth.uid())')
  })

  it('prevents profile self-deletion and protects email from direct browser edits', () => {
    expect(schemaSql).not.toMatch(/create policy "own profile" on profiles for all/i)
    expect(schemaSql).not.toMatch(/on profiles for delete/i)
    expect(migrationSql).toContain('fn_protect_profile_email')
    expect(migrationSql).toContain('daily_reminder_enabled boolean NOT NULL DEFAULT false')
  })

  it('pins search_path on SECURITY DEFINER functions', () => {
    for (const fnName of ['fn_audit_client_changes', 'check_rate_limit', 'handle_new_user', 'handle_user_email_updated']) {
      expect(schemaSql).toContain(fnName)
    }
    const definerBlocks = migrationSql.split(/SECURITY DEFINER/i).slice(1)
    expect(definerBlocks.length).toBeGreaterThanOrEqual(3)
    for (const block of definerBlocks) {
      expect(block.slice(0, 120)).toContain("SET search_path = ''")
    }
  })

  it('restricts avatars listing policy so anon cannot enumerate user folders', () => {
    expect(schemaSql).not.toContain('create policy "Public avatar read"')
    expect(migrationSql.toLowerCase()).toContain('drop policy if exists "public avatar read"')
  })
})
