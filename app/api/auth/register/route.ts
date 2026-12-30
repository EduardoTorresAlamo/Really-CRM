import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { registerSchema } from '@/lib/validation/schemas'
import { verifyInviteCode } from '@/lib/security/authUtils'
import { isRateLimited } from '@/lib/rateLimit'
import { toFriendlySpanishError } from '@/lib/errors'

export async function POST(request: NextRequest) {
  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'

  if (isRateLimited(`register:${clientIp}`, 5, 15 * 60_000)) {
    return NextResponse.json(
      { error: 'Hiciste varios intentos seguidos. Espera unos minutos e intenta de nuevo.' },
      { status: 429 }
    )
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })
  }

  const parsed = registerSchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message ?? 'Verifica los datos del formulario.'
    return NextResponse.json({ error: firstMsg }, { status: 400 })
  }

  const { name, email, password, phone, inviteCode } = parsed.data

  if (!process.env.REALTOR_INVITE_CODE?.trim()) {
    return NextResponse.json(
      { error: 'El registro está cerrado temporalmente. Pide acceso al administrador.' },
      { status: 403 }
    )
  }

  if (!verifyInviteCode(inviteCode)) {
    return NextResponse.json(
      { error: 'El código de invitación no es válido. Verifica con quien te invitó.' },
      { status: 403 }
    )
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: 'El servicio no está configurado todavía. Contacta al administrador.' },
      { status: 503 }
    )
  }

  const admin = createAdminClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const normalizedEmail = email.trim().toLowerCase()

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: {
      name: name.trim(),
      phone: phone ?? null,
    },
  })

  if (createError || !created.user) {
    return NextResponse.json(
      {
        error: toFriendlySpanishError(
          createError,
          'No se pudo crear la cuenta. Intenta de nuevo.'
        ),
      },
      { status: 400 }
    )
  }

  const { error: profileError } = await admin.from('profiles').upsert(
    {
      id: created.user.id,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone ?? null,
      daily_reminder_enabled: false,
      onboarding_completed: true,
    },
    { onConflict: 'id' }
  )

  if (profileError) {
    console.error('[register] profile upsert warning:', profileError.message)
  }

  return NextResponse.json({ ok: true })
}
