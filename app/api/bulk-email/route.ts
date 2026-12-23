import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import {
  isEmailServiceConfigured,
  sendClientEmailsBatch,
  type ClientEmailParams,
} from '@/lib/resend/sendClientEmail'
import { applyTemplate, usesPropertyAddressToken } from '@/lib/email/templates'
import { checkPersistentRateLimit } from '@/lib/rateLimit'
import { bulkEmailSchema } from '@/lib/validation/schemas'
import type { Client } from '@/types/client'

export const maxDuration = 60

const DAILY_REALTOR_EMAIL_CAP = 20
const DAILY_GLOBAL_EMAIL_CAP = 70

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json(
      { error: 'Tu sesión expiró. Vuelve a entrar para enviar correos.' },
      { status: 401 }
    )
  }

  if (!isEmailServiceConfigured()) {
    return NextResponse.json(
      {
        error:
          'El servicio de correo aún no está configurado. Contacta al administrador o contacta al cliente por WhatsApp.',
      },
      { status: 503 }
    )
  }

  const limited = await checkPersistentRateLimit(`bulk-email:${user.id}`, 1, 10)
  if (limited) {
    return NextResponse.json(
      { error: 'Espera unos segundos antes de enviar otro correo.' },
      { status: 429 }
    )
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })
  }

  const parsed = bulkEmailSchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstMsg =
      parsed.error.issues[0]?.message ?? 'Verifica el asunto, el mensaje y los destinatarios.'
    return NextResponse.json({ error: firstMsg }, { status: 400 })
  }

  const { clientIds, subject, body: messageBody, propertyAddress } = parsed.data

  if (
    (usesPropertyAddressToken(subject) || usesPropertyAddressToken(messageBody)) &&
    !propertyAddress?.trim()
  ) {
    return NextResponse.json(
      {
        error:
          'Este mensaje menciona una dirección de propiedad. Escríbela antes de enviarlo.',
      },
      { status: 400 }
    )
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, email')
    .eq('id', user.id)
    .single()

  const { data: clients, error: clientsError } = await supabase
    .from('clients')
    .select('id, name, email, email_opt_out')
    .eq('realtor_id', user.id)
    .in('id', clientIds)

  if (clientsError) {
    return NextResponse.json(
      { error: 'No se pudieron cargar los clientes seleccionados.' },
      { status: 500 }
    )
  }

  const realtorName = profile?.name?.trim() || 'Tu corredora'
  const replyToEmail = profile?.email?.trim() || user.email || null

  const eligible: Array<{
    client: Pick<Client, 'id' | 'name' | 'email' | 'email_opt_out'>
    renderedSubject: string
    renderedBody: string
  }> = []

  let skippedNoEmail = 0
  let skippedOptOut = 0

  for (const c of (clients ?? []) as Array<
    Pick<Client, 'id' | 'name' | 'email' | 'email_opt_out'>
  >) {
    if (c.email_opt_out) {
      skippedOptOut++
      continue
    }
    if (!c.email?.trim()) {
      skippedNoEmail++
      continue
    }
    const vars = {
      clientName: c.name,
      propertyAddress: propertyAddress?.trim() || null,
    }
    eligible.push({
      client: c,
      renderedSubject: applyTemplate(subject, vars),
      renderedBody: applyTemplate(messageBody, vars),
    })
  }

  if (eligible.length === 0) {
    return NextResponse.json(
      {
        sent: 0,
        failed: 0,
        skippedNoEmail,
        skippedOptOut,
        error: 'Ninguno de los clientes seleccionados tiene un correo disponible para recibir mensajes.',
      },
      { status: 400 }
    )
  }

  // Enforce Resend free-tier daily budget using email_send_logs.
  // The global count MUST use the service-role client because RLS hides other realtors' rows.
  const utcDayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`
  const { count: realtorTodayCount, error: realtorCountError } = await supabase
    .from('email_send_logs')
    .select('id', { count: 'exact', head: true })
    .eq('realtor_id', user.id)
    .gte('created_at', utcDayStart)

  if (!realtorCountError && (realtorTodayCount ?? 0) + eligible.length > DAILY_REALTOR_EMAIL_CAP) {
    return NextResponse.json(
      {
        error: `Por seguridad, el límite diario es de ${DAILY_REALTOR_EMAIL_CAP} correos por cuenta. Selecciona menos destinatarios o intenta mañana.`,
      },
      { status: 429 }
    )
  }

  const serviceSupabase = createServiceRoleClient()
  if (!serviceSupabase) {
    console.error('[bulk-email] SUPABASE_SERVICE_ROLE_KEY is not configured')
    return NextResponse.json(
      {
        error:
          'El servicio de correo aún no está configurado completamente. Contacta al administrador.',
      },
      { status: 503 }
    )
  }

  const { count: globalTodayCount, error: globalCountError } = await serviceSupabase
    .from('email_send_logs')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', utcDayStart)

  if (globalCountError) {
    if (globalCountError.code !== '42P01' && globalCountError.code !== 'PGRST205') {
      console.error('[bulk-email] global daily cap check failed:', globalCountError.message)
      return NextResponse.json(
        {
          error:
            'No se pudo verificar el límite diario de envíos. Intenta de nuevo en unos minutos.',
        },
        { status: 503 }
      )
    }
  } else if ((globalTodayCount ?? 0) + eligible.length > DAILY_GLOBAL_EMAIL_CAP) {
    return NextResponse.json(
      {
        error: 'Se alcanzó el límite diario de envíos por hoy. Intenta mañana o contacta por WhatsApp.',
      },
      { status: 429 }
    )
  }

  const payloads: ClientEmailParams[] = eligible.map((item) => ({
    to: item.client.email!,
    subject: item.renderedSubject,
    body: item.renderedBody,
    realtorName,
    realtorEmail: replyToEmail,
  }))

  const { succeededIndices, failedIndices } = await sendClientEmailsBatch(payloads)

  if (succeededIndices.length > 0) {
    const historyRows = succeededIndices.map((idx) => {
      const item = eligible[idx]
      return {
        client_id: item.client.id,
        realtor_id: user.id,
        event_type: 'email',
        description: `Correo enviado: ${item.renderedSubject}`,
        metadata: { channel: 'client_email' },
      }
    })
    await supabase.from('client_history').insert(historyRows)

    try {
      const logRows = succeededIndices.map((idx) => {
        const item = eligible[idx]
        return {
          realtor_id: user.id,
          client_id: item.client.id,
          email_type: eligible.length > 1 ? 'bulk' : 'direct',
          recipient_email: item.client.email!,
          subject: item.renderedSubject,
          status: 'sent',
        }
      })
      await supabase.from('email_send_logs').insert(logRows)
    } catch {
      // Non-fatal if audit table not yet migrated
    }
  }

  return NextResponse.json({
    sent: succeededIndices.length,
    failed: failedIndices.length,
    skippedNoEmail,
    skippedOptOut,
  })
}
