import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isEmailServiceConfigured } from '@/lib/resend/sendClientEmail'
import { sendFollowUpEmail } from '@/lib/resend/sendFollowUpEmail'
import { checkPersistentRateLimit } from '@/lib/rateLimit'
import { formatDatePR } from '@/lib/timezone'
import { uuidSchema } from '@/lib/validation/schemas'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Tu sesión expiró. Vuelve a entrar.' }, { status: 401 })
  }

  if (!isEmailServiceConfigured()) {
    return NextResponse.json(
      { error: 'El envío de recordatorios por correo aún no está configurado.' },
      { status: 503 }
    )
  }

  const limited = await checkPersistentRateLimit(
    supabase,
    `followup-reminder:${user.id}`,
    10,
    3600
  )
  if (limited) {
    return NextResponse.json(
      { error: 'Ya enviaste varios recordatorios esta hora. Espera un poco antes de enviar otro.' },
      { status: 429 }
    )
  }

  let body: { followUpId?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })
  }

  const idCheck = uuidSchema.safeParse(body.followUpId)
  if (!idCheck.success) {
    return NextResponse.json({ error: 'Seguimiento inválido.' }, { status: 400 })
  }
  const followUpId = idCheck.data

  const { data: followUp, error: fuError } = await supabase
    .from('follow_ups')
    .select('*, clients(id, name), profiles(name, email)')
    .eq('id', followUpId)
    .eq('realtor_id', user.id)
    .single()

  if (fuError || !followUp) {
    return NextResponse.json(
      { error: 'No se encontró ese seguimiento.' },
      { status: 404 }
    )
  }

  const client = followUp.clients as { id: string; name: string } | null
  const profile = followUp.profiles as { name?: string | null; email?: string | null } | null

  const targetEmail = profile?.email?.trim() || user.email?.trim()
  if (!client || !targetEmail) {
    return NextResponse.json(
      { error: 'Completa tu correo en Mi Perfil antes de enviar recordatorios.' },
      { status: 400 }
    )
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '') ||
    request.nextUrl.origin

  try {
    await sendFollowUpEmail({
      to: targetEmail,
      realtorName: profile?.name?.trim() || 'Corredora',
      clientName: client.name,
      followUpDate: formatDatePR(followUp.scheduled_date, 'full'),
      notes: followUp.notes,
      clientUrl: `${appUrl}/clients/${client.id}?tab=followups`,
    })

    const { error: updateErr } = await supabase
      .from('follow_ups')
      .update({ email_sent: true })
      .eq('id', followUpId)
      .eq('realtor_id', user.id)

    if (updateErr) {
      console.error('[send-followup-email] update failed:', updateErr.message)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[send-followup-email] send error:', err)
    return NextResponse.json(
      { error: 'No se pudo enviar el recordatorio por correo.' },
      { status: 500 }
    )
  }
}
