'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { docStatusEnum, uuidSchema } from '@/lib/validation/schemas'
import type { DocStatus } from '@/types/document'

export type DocumentActionResult = { ok: true } | { ok: false; error: string }

/** Deletes a document row AND removes its binary object from the private Storage bucket. */
export async function deleteDocumentAction(
  id: string,
  clientId: string
): Promise<DocumentActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  const clientCheck = uuidSchema.safeParse(clientId)
  if (!idCheck.success || !clientCheck.success) {
    return { ok: false, error: 'Documento inválido.' }
  }

  const { data: deleted, error } = await supabase
    .from('documents')
    .delete()
    .eq('id', idCheck.data)
    .eq('client_id', clientCheck.data)
    .eq('realtor_id', user.id)
    .select('id, file_url')
    .single()

  if (error || !deleted) {
    return { ok: false, error: 'No se pudo eliminar el documento.' }
  }

  if (deleted.file_url) {
    await supabase.storage.from('documents').remove([deleted.file_url])
  }

  revalidatePath(`/clients/${clientCheck.data}`)
  return { ok: true }
}

/** Updates a document's verification status for a document owned by the current realtor. */
export async function updateDocumentStatusAction(
  id: string,
  clientId: string,
  status: DocStatus
): Promise<DocumentActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Vuelve a entrar.' }

  const idCheck = uuidSchema.safeParse(id)
  const clientCheck = uuidSchema.safeParse(clientId)
  const statusCheck = docStatusEnum.safeParse(status)
  if (!idCheck.success || !clientCheck.success || !statusCheck.success) {
    return { ok: false, error: 'Estado o documento inválido.' }
  }

  const { data, error } = await supabase
    .from('documents')
    .update({ doc_status: statusCheck.data })
    .eq('id', idCheck.data)
    .eq('client_id', clientCheck.data)
    .eq('realtor_id', user.id)
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, error: 'No se pudo actualizar el estado del documento.' }
  }

  revalidatePath(`/clients/${clientCheck.data}`)
  return { ok: true }
}
