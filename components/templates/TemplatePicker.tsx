'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PREDEFINED_TEMPLATES } from '@/lib/email/templates'
import type { EmailTemplate, PickableTemplate } from '@/types/emailTemplate'

interface TemplatePickerProps {
  onSelect: (template: PickableTemplate) => void
  className?: string
}

export default function TemplatePicker({ onSelect, className }: TemplatePickerProps) {
  const [custom, setCustom] = useState<PickableTemplate[]>([])
  const [value, setValue] = useState('')

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('email_templates')
      .select('*')
      .order('name', { ascending: true })
      .then(({ data }) => {
        if (!data) return
        setCustom(
          (data as EmailTemplate[]).map((t) => ({
            id: t.id,
            name: t.name,
            subject: t.subject,
            body: t.body,
            predefined: false,
          }))
        )
      })
  }, [])

  const all: PickableTemplate[] = [...PREDEFINED_TEMPLATES, ...custom]

  function handleChange(id: string) {
    setValue(id)
    const template = all.find((t) => t.id === id)
    if (template) onSelect(template)
  }

  return (
    <select
      aria-label="Elegir un mensaje guardado"
      value={value}
      onChange={(e) => handleChange(e.target.value)}
      className={
        className ??
        'min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ring/30'
      }
    >
      <option value="">Elegir un mensaje guardado…</option>
      <optgroup label="Listos para usar">
        {PREDEFINED_TEMPLATES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </optgroup>
      {custom.length > 0 && (
        <optgroup label="Mis mensajes">
          {custom.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  )
}
