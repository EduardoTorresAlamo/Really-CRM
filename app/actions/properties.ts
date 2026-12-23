'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { propertyInputSchema, uuidSchema } from '@/lib/validation/schemas'
import type { PropertyType, SaleType } from '@/types/client'
import type { PropertyStatus } from '@/types/property'

export interface PropertyInput {
  title: string
  address: string | null
  municipality: string | null
  listing_url: string | null
  property_type: PropertyType
  sale_type: SaleType | null
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  status?: PropertyStatus
  seller_client_id?: string | null
  notes: string | null
  raw_description?: string | null
}

export type PropertyActionResult =
  | { ok: true; id: string }
  | { ok: false; error: string }

export async function createPropertyAction(
  input: PropertyInput
): Promise<PropertyActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const parsed = propertyInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos de la propiedad.',
    }
  }

  const v = parsed.data
  const { data, error } = await supabase
    .from('properties')
    .insert({
      realtor_id: user.id,
      title: v.title,
      address: v.address,
      municipality: v.municipality,
      listing_url: v.listing_url,
      property_type: v.property_type,
      sale_type: v.sale_type,
      price: v.price,
      bedrooms: v.bedrooms,
      bathrooms: v.bathrooms,
      status: v.status,
      seller_client_id: v.seller_client_id,
      notes: v.notes,
      raw_description: v.raw_description,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo guardar la propiedad. Intenta de nuevo.' }
  }

  revalidatePath('/properties')
  revalidatePath('/dashboard')
  return { ok: true, id: data.id }
}

export async function updatePropertyAction(
  id: string,
  input: PropertyInput
): Promise<PropertyActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Propiedad inválida.' }

  const parsed = propertyInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos de la propiedad.',
    }
  }

  const v = parsed.data
  const { data, error } = await supabase
    .from('properties')
    .update({
      title: v.title,
      address: v.address,
      municipality: v.municipality,
      listing_url: v.listing_url,
      property_type: v.property_type,
      sale_type: v.sale_type,
      price: v.price,
      bedrooms: v.bedrooms,
      bathrooms: v.bathrooms,
      status: v.status,
      seller_client_id: v.seller_client_id,
      notes: v.notes,
      raw_description: v.raw_description,
    })
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo actualizar la propiedad.' }
  }

  revalidatePath('/properties')
  revalidatePath('/dashboard')
  return { ok: true, id: idCheck.data }
}

export async function deletePropertyAction(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Propiedad inválida.' }

  const { data, error } = await supabase
    .from('properties')
    .delete()
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo eliminar la propiedad.' }
  }

  revalidatePath('/properties')
  revalidatePath('/dashboard')
  return { ok: true }
}
