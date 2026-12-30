'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { followUpInputSchema, uuidSchema } from '@/lib/validation/schemas'
import { z } from 'zod'

export type FollowUpActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string }

function revalidateFollowUpPaths(clientId?: string) {
  revalidatePath('/dashboard')
  revalidatePath('/follow-ups')
  if (clientId) revalidatePath(`/clients/${clientId}`)
}

export async function createFollowUpAction(input: {
  client_id: string
  scheduled_date: string
  notes?: string | null
}): Promise<FollowUpActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const parsed = followUpInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos del seguimiento.',
    }
  }

  const { client_id, scheduled_date, notes } = parsed.data

  // Verify the parent client belongs to this realtor before inserting
  const { data: ownClient } = await supabase
    .from('clients')
    .select('id')
    .eq('id', client_id)
    .eq('realtor_id', user.id)
    .single()

  if (!ownClient) {
    return { ok: false, error: 'No tienes permiso para agendar en este cliente.' }
  }

  const { data, error } = await supabase
    .from('follow_ups')
    .insert({
      client_id,
      realtor_id: user.id,
      scheduled_date,
      notes,
      completed: false,
      email_sent: false,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo guardar el seguimiento.' }
  }

  await supabase.from('client_history').insert({
    client_id,
    realtor_id: user.id,
    event_type: 'followup_scheduled',
    description: `Seguimiento agendado para ${scheduled_date}`,
  })

  revalidateFollowUpPaths(client_id)
  return { ok: true, id: data.id }
}

export async function toggleFollowUpAction(
  id: string,
  completed: boolean,
  clientId?: string
): Promise<FollowUpActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Seguimiento inválido.' }

  const { data, error } = await supabase
    .from('follow_ups')
    .update({
      completed,
      completed_at: completed ? new Date().toISOString() : null,
    })
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id, client_id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo actualizar el seguimiento.' }
  }

  revalidateFollowUpPaths(clientId ?? data.client_id)
  return { ok: true, id: data.id }
}

export async function rescheduleFollowUpAction(
  id: string,
  scheduledDate: string,
  clientId?: string
): Promise<FollowUpActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  const dateCheck = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(scheduledDate)
  if (!idCheck.success || !dateCheck.success) {
    return { ok: false, error: 'Fecha inválida.' }
  }

  const { data, error } = await supabase
    .from('follow_ups')
    .update({ scheduled_date: dateCheck.data, email_sent: false })
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id, client_id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo reprogramar el seguimiento.' }
  }

  revalidateFollowUpPaths(clientId ?? data.client_id)
  return { ok: true, id: data.id }
}

export async function deleteFollowUpAction(
  id: string,
  clientId?: string
): Promise<FollowUpActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Seguimiento inválido.' }

  const { data, error } = await supabase
    .from('follow_ups')
    .delete()
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id, client_id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo eliminar el seguimiento.' }
  }

  revalidateFollowUpPaths(clientId ?? data.client_id)
  return { ok: true }
}
