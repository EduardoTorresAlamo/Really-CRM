import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@supabase/supabase-js'
import { isEmailServiceConfigured } from '@/lib/resend/sendClientEmail'
import {
  sendDailyDigestsBatch,
  type DailyDigestParams,
} from '@/lib/resend/sendFollowUpEmail'
import { formatDatePR, getTodayInPR } from '@/lib/timezone'

export const maxDuration = 60

interface CronFollowUpRow {
  id: string
  realtor_id: string
  scheduled_date: string
  notes: string | null
  clients: { id: string; name: string } | null
  profiles: {
    name: string
    email: string
    daily_reminder_enabled?: boolean | null
  } | null
}

/**
 * GET /api/cron/send-daily-followups — Vercel Cron (0 13 * * * = 9:00 AM AST in PR).
 *
 * 1. Keeps the Supabase free-tier database active via a real query.
 * 2. Sends at most ONE morning digest email per realtor — and ONLY to realtors who
 *    explicitly opted in (`profiles.daily_reminder_enabled === true`).
 * 3. NEVER emails clients automatically.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim()
  if (!cronSecret) {
    console.error('[cron] CRON_SECRET is not configured')
    return NextResponse.json({ error: 'Service misconfigured' }, { status: 500 })
  }

  const authHeader = request.headers.get('authorization')
  const expected = `Bearer ${cronSecret}`
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const authBuf = Buffer.from(authHeader, 'utf8')
  const expectedBuf = Buffer.from(expected, 'utf8')
  if (authBuf.length !== expectedBuf.length || !timingSafeEqual(authBuf, expectedBuf)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '')

  if (!supabaseUrl || !serviceKey || !appUrl) {
    console.error('[cron] Missing SUPABASE_URL, SERVICE_ROLE_KEY, or NEXT_PUBLIC_APP_URL')
    return NextResponse.json({ error: 'Service misconfigured' }, { status: 500 })
  }

  const supabase = createServerClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const todayPR = getTodayInPR()

  const { data: followUps, error: queryError } = await supabase
    .from('follow_ups')
    .select(
      'id, realtor_id, scheduled_date, notes, clients(id, name), profiles(name, email, daily_reminder_enabled)'
    )
    .eq('completed', false)
    .eq('email_sent', false)
    .lte('scheduled_date', todayPR)
    .order('scheduled_date', { ascending: true })

  if (queryError) {
    console.error('[cron] follow_ups query error:', queryError.message)
    return NextResponse.json({ error: 'Database query failed' }, { status: 500 })
  }

  const rows = (followUps ?? []) as unknown as CronFollowUpRow[]
  if (rows.length === 0) {
    return NextResponse.json({ sentDigests: 0, followUpsMarked: 0, skippedOptOut: 0 })
  }

  // Group due/overdue follow-ups by realtor; strictly require explicit opt-in (`daily_reminder_enabled === true`)
  const byRealtor = new Map<
    string,
    {
      digest: DailyDigestParams
      followUpIds: string[]
    }
  >()

  let skippedOptOut = 0
  const todayLabel = formatDatePR(todayPR, 'full')

  for (const fu of rows) {
    if (!fu.clients || !fu.profiles?.email) continue
    if (fu.profiles.daily_reminder_enabled !== true) {
      skippedOptOut++
      continue
    }

    let entry = byRealtor.get(fu.realtor_id)
    if (!entry) {
      entry = {
        digest: {
          to: fu.profiles.email,
          realtorName: fu.profiles.name || 'Corredora',
          todayLabel,
          items: [],
          appUrl,
        },
        followUpIds: [],
      }
      byRealtor.set(fu.realtor_id, entry)
    }

    entry.digest.items.push({
      clientName: fu.clients.name,
      scheduledDateLabel: formatDatePR(fu.scheduled_date, 'short'),
      isOverdue: fu.scheduled_date < todayPR,
      notes: fu.notes,
      clientUrl: `${appUrl}/clients/${fu.clients.id}?tab=followups`,
    })
    entry.followUpIds.push(fu.id)
  }

  if (byRealtor.size === 0) {
    return NextResponse.json({ sentDigests: 0, followUpsMarked: 0, skippedOptOut })
  }

  if (!isEmailServiceConfigured()) {
    console.warn('[cron] Email service not configured; skipping digest send')
    return NextResponse.json({
      sentDigests: 0,
      followUpsMarked: 0,
      skippedOptOut,
      emailConfigured: false,
    })
  }

  const realtorEntries = Array.from(byRealtor.values())
  const { succeededIndices } = await sendDailyDigestsBatch(
    realtorEntries.map((e) => e.digest)
  )

  const sentFollowUpIds = succeededIndices.flatMap((idx) => realtorEntries[idx].followUpIds)
  if (sentFollowUpIds.length > 0) {
    const { error: updateErr } = await supabase
      .from('follow_ups')
      .update({ email_sent: true })
      .in('id', sentFollowUpIds)

    if (updateErr) {
      console.error('[cron] Failed to mark follow-ups sent:', updateErr.message)
    }
  }

  return NextResponse.json({
    sentDigests: succeededIndices.length,
    followUpsMarked: sentFollowUpIds.length,
    skippedOptOut,
  })
}
