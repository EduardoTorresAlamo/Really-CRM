'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Search } from 'lucide-react'

interface MatchFormProps {
  onSubmit: (payload: { url?: string; text?: string }) => void
  loading: boolean
}

export default function MatchForm({ onSubmit, loading }: MatchFormProps) {
  const [input, setInput] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed) return
    if (/^https?:\/\//i.test(trimmed)) {
      onSubmit({ url: trimmed })
    } else {
      onSubmit({ text: trimmed })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="property-quick-input">
          Pega el mensaje de WhatsApp o el enlace de la propiedad
        </Label>
        <Textarea
          id="property-quick-input"
          rows={3}
          aria-describedby="property-quick-hint"
          placeholder="Ej. Casa en Guaynabo $310,000, 3 cuartos, 2 baños, préstamo FHA — o pega un enlace https://..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p id="property-quick-hint" className="text-xs text-ink-subtle">
          Funciona con texto copiado de WhatsApp, Facebook, ClasificadosOnline o enlaces web.
        </p>
        <Button type="submit" size="lg" disabled={loading || !input.trim()}>
          <Search className="h-4 w-4" />
          {loading ? 'Buscando…' : 'Buscar compradores'}
        </Button>
      </div>
    </form>
  )
}
