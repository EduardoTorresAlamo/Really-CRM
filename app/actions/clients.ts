'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { stageToClientStatus } from '@/lib/constants/labels'
import { clientInputSchema, clientStageEnum, uuidSchema } from '@/lib/validation/schemas'
import type {
  ClientStage,
  ClientStatus,
  ClientType,
  PropertyType,
  SaleType,
} from '@/types/client'

export interface ClientInput {
  name: string
  email: string | null
  phone: string | null
  client_type: ClientType
  status?: ClientStatus
  stage?: ClientStage
  sale_type: SaleType | null
  budget_min: number | null
  budget_max: number | null
  bedrooms_min: number | null
  bedrooms_max: number | null
  bathrooms_min: number | null
  bathrooms_max: number | null
  notes: string | null
  property_types: PropertyType[] | null
  preferred_locations: string[] | null
  email_opt_out?: boolean
}

export type ClientActionResult =
  | { ok: true; id: string }
  | { ok: false; error: string }

function revalidateClientPaths(clientId?: string) {
  revalidatePath('/dashboard')
  revalidatePath('/clients')
  revalidatePath('/pipeline')
  revalidatePath('/follow-ups')
  if (clientId) revalidatePath(`/clients/${clientId}`)
}

export async function createClientAction(input: ClientInput): Promise<ClientActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const parsed = clientInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos del cliente.',
    }
  }

  const v = parsed.data
  const stage = v.stage ?? 'lead'
  const status = stageToClientStatus(stage)

  const { data, error } = await supabase
    .from('clients')
    .insert({
      realtor_id: user.id,
      name: v.name,
      email: v.email,
      phone: v.phone,
      client_type: v.client_type,
      stage,
      status,
      sale_type: v.sale_type,
      budget_min: v.budget_min,
      budget_max: v.budget_max,
      bedrooms_min: v.bedrooms_min,
      bedrooms_max: v.bedrooms_max,
      bathrooms_min: v.bathrooms_min,
      bathrooms_max: v.bathrooms_max,
      notes: v.notes,
      property_types: v.property_types,
      preferred_locations: v.preferred_locations,
      email_opt_out: v.email_opt_out ?? false,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo guardar el cliente. Intenta de nuevo.' }
  }

  revalidateClientPaths(data.id)
  return { ok: true, id: data.id }
}

export async function updateClientAction(
  id: string,
  input: ClientInput
): Promise<ClientActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Cliente inválido.' }

  const parsed = clientInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos del cliente.',
    }
  }

  const v = parsed.data
  const stage = v.stage ?? 'lead'
  const status = stageToClientStatus(stage)

  const { data, error } = await supabase
    .from('clients')
    .update({
      name: v.name,
      email: v.email,
      phone: v.phone,
      client_type: v.client_type,
      stage,
      status,
      sale_type: v.sale_type,
      budget_min: v.budget_min,
      budget_max: v.budget_max,
      bedrooms_min: v.bedrooms_min,
      bedrooms_max: v.bedrooms_max,
      bathrooms_min: v.bathrooms_min,
      bathrooms_max: v.bathrooms_max,
      notes: v.notes,
      property_types: v.property_types,
      preferred_locations: v.preferred_locations,
      email_opt_out: v.email_opt_out ?? false,
    })
    .eq('id', id)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo actualizar este cliente.' }
  }

  await supabase.from('client_history').insert({
    client_id: id,
    realtor_id: user.id,
    event_type: 'edited',
    description: 'Perfil del cliente actualizado',
  })

  revalidateClientPaths(id)
  return { ok: true, id }
}

export async function updateClientStageAction(
  id: string,
  stage: ClientStage
): Promise<ClientActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  const stageCheck = clientStageEnum.safeParse(stage)
  if (!idCheck.success || !stageCheck.success) {
    return { ok: false, error: 'Datos inválidos.' }
  }

  const nextStatus = stageToClientStatus(stageCheck.data)
  const { data, error } = await supabase
    .from('clients')
    .update({ stage: stageCheck.data, status: nextStatus })
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo actualizar la etapa del cliente.' }
  }

  revalidateClientPaths(idCheck.data)
  return { ok: true, id: idCheck.data }
}

export async function deleteClientAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Cliente inválido.' }

  // Clean up any storage documents belonging to this client before deleting DB row
  const { data: docs } = await supabase
    .from('documents')
    .select('file_url')
    .eq('client_id', idCheck.data)
    .eq('realtor_id', user.id)

  const filePaths = (docs ?? [])
    .map((d) => d.file_url)
    .filter((p): p is string => Boolean(p))

  const { data: deleted, error } = await supabase
    .from('clients')
    .delete()
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !deleted) {
    return { ok: false, error: 'No se pudo eliminar el cliente.' }
  }

  if (filePaths.length > 0) {
    await supabase.storage.from('documents').remove(filePaths)
  }

  revalidateClientPaths()
  return { ok: true }
}
