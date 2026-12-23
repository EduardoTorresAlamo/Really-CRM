'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createPropertyAction, updatePropertyAction } from '@/app/actions/properties'
import { PROPERTY_STATUS_OPTIONS, PROPERTY_TYPE_OPTIONS } from '@/lib/constants/labels'
import { extractPropertyPasteInput } from '@/lib/propertyPaste'
import { toast } from 'sonner'
import { Sparkles } from 'lucide-react'
import type { Property, PropertyStatus } from '@/types/property'
import type { PropertyType, SaleType } from '@/types/client'
import type { ParsedProperty } from '@/types/propertyMatch'

interface PropertyFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  property?: Property | null
  initialParsed?: ParsedProperty | null
  initialListingUrl?: string | null
  onSaved: () => void
}

export default function PropertyFormModal({
  open,
  onOpenChange,
  property,
  initialParsed,
  initialListingUrl,
  onSaved,
}: PropertyFormModalProps) {
  const [quickPaste, setQuickPaste] = useState('')
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState(
    property?.title ?? initialParsed?.title ?? ''
  )
  const [municipality, setMunicipality] = useState(
    property?.municipality ?? initialParsed?.location ?? ''
  )
  const [address, setAddress] = useState(property?.address ?? '')
  const [price, setPrice] = useState(
    property?.price?.toString() ?? initialParsed?.price?.toString() ?? ''
  )
  const [propertyType, setPropertyType] = useState<PropertyType>(
    property?.property_type ?? initialParsed?.propertyType ?? 'house'
  )
  const [saleType, setSaleType] = useState<SaleType | ''>(
    property?.sale_type ?? initialParsed?.saleType ?? ''
  )
  const [bedrooms, setBedrooms] = useState(
    property?.bedrooms?.toString() ?? initialParsed?.bedrooms?.toString() ?? ''
  )
  const [bathrooms, setBathrooms] = useState(
    property?.bathrooms?.toString() ?? initialParsed?.bathrooms?.toString() ?? ''
  )
  const [status, setStatus] = useState<PropertyStatus>(
    property?.status ?? 'available'
  )
  const [listingUrl, setListingUrl] = useState(property?.listing_url ?? initialListingUrl ?? '')
  const [notes, setNotes] = useState(property?.notes ?? '')
  const [rawDescription, setRawDescription] = useState(
    property?.raw_description ?? initialParsed?.rawDescription ?? ''
  )

  async function handleAutoFill() {
    const trimmed = quickPaste.trim()
    if (!trimmed) return
    setParsing(true)

    try {
      const extracted = extractPropertyPasteInput(quickPaste)
      if (!extracted.url && !extracted.text) return

      const payload = { ...extracted, parseOnly: true }

      const res = await fetch('/api/property-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as {
        property?: ParsedProperty
        error?: string
      }

      if (!res.ok || !data.property) {
        toast.error(data.error ?? 'No pudimos leer esos datos automáticamente.')
        return
      }

      const p = data.property
      if (p.location && !municipality) setMunicipality(p.location)
      if (!title && (p.title || p.location)) {
        setTitle(p.title || `Propiedad en ${p.location}`)
      }
      if (p.price != null) setPrice(String(p.price))
      if (p.propertyType) setPropertyType(p.propertyType)
      if (p.saleType) setSaleType(p.saleType)
      if (p.bedrooms != null) setBedrooms(String(p.bedrooms))
      if (p.bathrooms != null) setBathrooms(String(p.bathrooms))
      if (extracted.url) setListingUrl(extracted.url)
      setRawDescription(p.rawDescription || trimmed)

      if (p.scrapeBlocked) {
        toast.info(
          'Ese enlace bloqueó parte de los datos. Completa precio o cuartos manualmente.'
        )
      } else {
        toast.success('Datos completados. Revisa y guarda.')
      }
    } catch {
      toast.error('No se pudieron extraer los datos. Llénalos abajo.')
    } finally {
      setParsing(false)
    }
  }

  function parseNum(raw: string): number | null {
    const clean = raw.replace(/[$,\s]/g, '').trim()
    if (!clean) return null
    const n = Number(clean)
    return Number.isFinite(n) && n >= 0 ? n : null
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Escribe un nombre o sector para identificar la propiedad.')
      return
    }
    setSaving(true)

    const payload = {
      title: title.trim(),
      address: address.trim() || null,
      municipality: municipality.trim() || null,
      listing_url: listingUrl.trim() || null,
      property_type: propertyType,
      sale_type: (saleType as SaleType) || null,
      price: parseNum(price),
      bedrooms: parseNum(bedrooms),
      bathrooms: parseNum(bathrooms),
      status,
      notes: notes.trim() || null,
      raw_description: rawDescription.trim() || null,
    }

    const res = property
      ? await updatePropertyAction(property.id, payload)
      : await createPropertyAction(payload)

    setSaving(false)

    if (!res.ok) {
      toast.error(res.error)
      return
    }

    toast.success(property ? 'Propiedad actualizada' : 'Propiedad guardada')
    onOpenChange(false)
    onSaved()
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {property ? 'Editar propiedad' : 'Guardar propiedad'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!property && (
            <div className="space-y-2 rounded-xl border border-hairline-soft bg-canvas p-3">
              <Label htmlFor="quick-paste-prop" className="text-xs text-ink-subtle">
                Opcional: pega un mensaje de WhatsApp o enlace para llenar rápido
              </Label>
              <Textarea
                id="quick-paste-prop"
                rows={2}
                placeholder="Ej. Casa en Guaynabo $310,000, 3 cuartos, 2 baños…"
                value={quickPaste}
                onChange={(e) => setQuickPaste(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAutoFill}
                disabled={parsing || !quickPaste.trim()}
              >
                <Sparkles className="h-4 w-4" />
                {parsing ? 'Leyendo…' : 'Llenar automático'}
              </Button>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="prop-title">Nombre o referencia *</Label>
            <Input
              id="prop-title"
              placeholder="Ej. Casa Villa Caparra o Apto Isla Verde"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prop-price">Precio ($)</Label>
              <Input
                id="prop-price"
                type="number"
                inputMode="numeric"
                placeholder="310000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-municipality">Pueblo o zona</Label>
              <Input
                id="prop-municipality"
                placeholder="Ej. Guaynabo"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="prop-type">Tipo</Label>
              <select
                id="prop-type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                className="min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
              >
                {PROPERTY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-beds">Cuartos</Label>
              <Input
                id="prop-beds"
                type="number"
                inputMode="numeric"
                placeholder="3"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-baths">Baños</Label>
              <Input
                id="prop-baths"
                type="number"
                inputMode="decimal"
                step="0.5"
                placeholder="2"
                value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prop-sale-type">Forma de compra aceptada</Label>
              <select
                id="prop-sale-type"
                value={saleType}
                onChange={(e) => setSaleType(e.target.value as SaleType | '')}
                className="min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
              >
                <option value="">Cualquiera (Cash o Préstamo)</option>
                <option value="loan">Préstamo</option>
                <option value="cash">Efectivo (Cash)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prop-status">Estado</Label>
              <select
                id="prop-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PropertyStatus)}
                className="min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
              >
                {PROPERTY_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prop-address">Dirección o urbanización (opcional)</Label>
            <Input
              id="prop-address"
              placeholder="Ej. Urb. Villa Caparra, Calle 4"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prop-url">Enlace del listado (opcional)</Label>
            <Input
              id="prop-url"
              type="url"
              inputMode="url"
              placeholder="https://..."
              value={listingUrl}
              onChange={(e) => setListingUrl(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prop-notes">Notas privadas (opcional)</Label>
            <Textarea
              id="prop-notes"
              rows={2}
              placeholder="Ej. HOA $120/mes, llaves con dueño, co-broke…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? 'Guardando…'
                : property
                  ? 'Guardar cambios'
                  : 'Guardar propiedad'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
