'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { profileUpdateSchema } from '@/lib/validation/schemas'

export type ProfileActionResult = { ok: true } | { ok: false; error: string }

/**
 * Updates the realtor's profile fields. NEVER updates `email` directly so
 * profiles.email stays strictly in sync with auth.users.email.
 */
export async function updateProfileAction(input: {
  name: string
  phone?: string | null
  license_number?: string | null
  bio?: string | null
  daily_reminder_enabled?: boolean
}): Promise<ProfileActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const parsed = profileUpdateSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Verifica los datos de tu perfil.',
    }
  }

  const v = parsed.data
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle()

  if (existing) {
    const { error } = await supabase
      .from('profiles')
      .update({
        name: v.name,
        phone: v.phone,
        license_number: v.license_number,
        bio: v.bio,
        daily_reminder_enabled: v.daily_reminder_enabled,
        onboarding_completed: true,
      })
      .eq('id', user.id)

    if (error) {
      return { ok: false, error: 'No se pudo guardar tu perfil.' }
    }
  } else {
    const { error } = await supabase.from('profiles').insert({
      id: user.id,
      email: user.email ?? '',
      name: v.name,
      phone: v.phone,
      license_number: v.license_number,
      bio: v.bio,
      daily_reminder_enabled: v.daily_reminder_enabled,
      onboarding_completed: true,
    })

    if (error) {
      return { ok: false, error: 'No se pudo crear tu perfil.' }
    }
  }

  revalidatePath('/profile')
  revalidatePath('/dashboard')
  return { ok: true }
}

/** Persists a newly uploaded avatar URL immediately so users don't lose photos if they navigate away. */
export async function updateAvatarUrlAction(
  photoUrl: string
): Promise<ProfileActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const trimmed = photoUrl.trim()
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
    return { ok: false, error: 'Enlace de foto inválido.' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ photo_url: trimmed })
    .eq('id', user.id)

  if (error) {
    return { ok: false, error: 'No se pudo guardar la foto en tu perfil.' }
  }

  revalidatePath('/profile')
  revalidatePath('/dashboard')
  return { ok: true }
}
