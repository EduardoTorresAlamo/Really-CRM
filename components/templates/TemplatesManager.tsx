'use client'

import { useState } from 'react'
import {
  createTemplateAction,
  deleteTemplateAction,
  updateTemplateAction,
} from '@/app/actions/templates'
import { PREDEFINED_TEMPLATES } from '@/lib/email/templates'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { EmailTemplate } from '@/types/emailTemplate'

interface TemplatesManagerProps {
  initialTemplates: EmailTemplate[]
  realtorId?: string
}

interface Draft {
  id: string | null
  name: string
  subject: string
  body: string
}

const EMPTY_DRAFT: Draft = { id: null, name: '', subject: '', body: '' }

export default function TemplatesManager({
  initialTemplates,
}: TemplatesManagerProps) {
  const [templates, setTemplates] = useState<EmailTemplate[]>(initialTemplates)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<EmailTemplate | null>(null)
  const [deleting, setDeleting] = useState(false)

  function appendPlaceholder(token: string) {
    if (!draft) return
    const spacer = draft.body && !draft.body.endsWith(' ') && !draft.body.endsWith('\n') ? ' ' : ''
    setDraft({ ...draft, body: `${draft.body}${spacer}${token}` })
  }

  async function handleSave() {
    if (!draft) return
    if (!draft.name.trim() || !draft.subject.trim() || !draft.body.trim()) {
      toast.error('Completa el nombre, el asunto y el texto del mensaje.')
      return
    }
    setSaving(true)

    if (draft.id) {
      const res = await updateTemplateAction(draft.id, {
        name: draft.name,
        subject: draft.subject,
        body: draft.body,
      })
      setSaving(false)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === draft.id
            ? {
                ...t,
                name: draft.name.trim(),
                subject: draft.subject.trim(),
                body: draft.body.trim(),
              }
            : t
        )
      )
    } else {
      const res = await createTemplateAction({
        name: draft.name,
        subject: draft.subject,
        body: draft.body,
      })
      setSaving(false)
      if (!res.ok || !res.id) {
        toast.error(res.ok ? 'No se pudo crear el mensaje.' : res.error)
        return
      }
      setTemplates((prev) => [
        ...prev,
        {
          id: res.id!,
          realtor_id: '',
          name: draft.name.trim(),
          subject: draft.subject.trim(),
          body: draft.body.trim(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ])
    }

    toast.success('Mensaje guardado')
    setDraft(null)
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    const res = await deleteTemplateAction(deleteTarget.id)
    setDeleting(false)
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setTemplates((prev) => prev.filter((t) => t.id !== deleteTarget.id))
    setDeleteTarget(null)
    toast.success('Mensaje eliminado')
  }

  return (
    <div className="space-y-8">
      {draft ? (
        <div className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
          <h2 className="text-base font-medium text-ink">
            {draft.id ? 'Editar mensaje guardado' : 'Crear mensaje guardado'}
          </h2>

          <div className="space-y-1.5">
            <Label htmlFor="tpl-name">Nombre corto *</Label>
            <Input
              id="tpl-name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Ej. Invitación a casa abierta"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tpl-subject">Asunto del correo *</Label>
            <Input
              id="tpl-subject"
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              placeholder="Ej. Nueva propiedad disponible para ti"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tpl-body">Texto del mensaje *</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => appendPlaceholder('{{clientName}}')}
              >
                + Insertar nombre del cliente
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => appendPlaceholder('{{propertyAddress}}')}
              >
                + Insertar dirección de propiedad
              </Button>
            </div>
            <Textarea
              id="tpl-body"
              rows={7}
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              placeholder="Escribe el saludo y el cuerpo del mensaje…"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(null)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar mensaje'}
            </Button>
          </div>
        </div>
      ) : (
        <Button size="lg" onClick={() => setDraft(EMPTY_DRAFT)}>
          <Plus className="h-4 w-4" />
          Nuevo mensaje guardado
        </Button>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">
          Mis mensajes ({templates.length})
        </h2>
        {templates.length === 0 ? (
          <p className="text-sm text-ink-subtle">
            Aún no has creado mensajes propios. Puedes usar los predefinidos de abajo o crear uno nuevo.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {templates.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-hairline bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{t.name}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-subtle">
                      {t.subject}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Editar ${t.name}`}
                      onClick={() =>
                        setDraft({
                          id: t.id,
                          name: t.name,
                          subject: t.subject,
                          body: t.body,
                        })
                      }
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Eliminar ${t.name}`}
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(t)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-line text-xs text-ink-subtle">
                  {t.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">
          Mensajes incluidos listos para usar
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {PREDEFINED_TEMPLATES.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-hairline bg-canvas p-4"
            >
              <p className="text-sm font-medium text-ink">{t.name}</p>
              <p className="mt-0.5 truncate text-xs text-ink-subtle">{t.subject}</p>
              <p className="mt-2 line-clamp-3 whitespace-pre-line text-xs text-ink-subtle">
                {t.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`¿Eliminar "${deleteTarget?.name}"?`}
        description="Este mensaje guardado se borrará de tu lista."
        confirmLabel="Sí, eliminar"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
