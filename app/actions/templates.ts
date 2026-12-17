'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { templateInputSchema, uuidSchema } from '@/lib/validation/schemas'

export type TemplateActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string }

export async function createTemplateAction(input: {
  name: string
  subject: string
  body: string
}): Promise<TemplateActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const parsed = templateInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos del mensaje.',
    }
  }

  const { data, error } = await supabase
    .from('email_templates')
    .insert({
      realtor_id: user.id,
      name: parsed.data.name,
      subject: parsed.data.subject,
      body: parsed.data.body,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo guardar el mensaje.' }
  }

  revalidatePath('/templates')
  return { ok: true, id: data.id }
}

export async function updateTemplateAction(
  id: string,
  input: { name: string; subject: string; body: string }
): Promise<TemplateActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Mensaje inválido.' }

  const parsed = templateInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Revisa los datos del mensaje.',
    }
  }

  const { data, error } = await supabase
    .from('email_templates')
    .update({
      name: parsed.data.name,
      subject: parsed.data.subject,
      body: parsed.data.body,
    })
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo actualizar el mensaje.' }
  }

  revalidatePath('/templates')
  return { ok: true, id: idCheck.data }
}

export async function deleteTemplateAction(
  id: string
): Promise<TemplateActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) return { ok: false, error: 'Mensaje inválido.' }

  const { data, error } = await supabase
    .from('email_templates')
    .delete()
    .eq('id', idCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo eliminar el mensaje.' }
  }

  revalidatePath('/templates')
  return { ok: true }
}
