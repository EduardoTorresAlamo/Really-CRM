'use client'

import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPE_OPTIONS,
  SALE_TYPE_LABELS,
} from '@/lib/constants/labels'
import { formatPriceUSD } from '@/lib/contact'
import { AlertTriangle, Bath, Bed, Home, MapPin, Pencil, Search } from 'lucide-react'
import type { PropertyType, SaleType } from '@/types/client'
import type { ParsedProperty, PropertyMatchOverrides } from '@/types/propertyMatch'

interface ParsedPropertyCardProps {
  property: ParsedProperty
  onApplyOverrides?: (overrides: PropertyMatchOverrides) => void | Promise<void>
  loading?: boolean
}

function parseOptionalNumber(raw: string): number | null {
  const clean = raw.replace(/[$,\s]/g, '').trim()
  if (!clean) return null
  const num = Number(clean)
  return Number.isFinite(num) && num >= 0 ? num : null
}

export default function ParsedPropertyCard({
  property,
  onApplyOverrides,
  loading = false,
}: ParsedPropertyCardProps) {
  const priceText = formatPriceUSD(property.price) ?? 'Precio sin especificar'
  const hasMissingCoreFields =
    property.price == null ||
    !property.location ||
    property.bedrooms == null ||
    property.bathrooms == null ||
    !property.propertyType

  const [editing, setEditing] = useState(
    Boolean(property.scrapeBlocked || (property.price == null && !property.location))
  )
  const [price, setPrice] = useState(property.price?.toString() ?? '')
  const [location, setLocation] = useState(property.location ?? '')
  const [propertyType, setPropertyType] = useState<PropertyType | ''>(
    property.propertyType ?? ''
  )
  const [bedrooms, setBedrooms] = useState(property.bedrooms?.toString() ?? '')
  const [bathrooms, setBathrooms] = useState(property.bathrooms?.toString() ?? '')
  const [saleType, setSaleType] = useState<SaleType | ''>(property.saleType ?? '')

  const specs = [
    property.bedrooms !== null && {
      icon: Bed,
      label: 'Cuartos',
      value: String(property.bedrooms),
    },
    property.bathrooms !== null && {
      icon: Bath,
      label: 'Baños',
      value: String(property.bathrooms),
    },
    property.propertyType && {
      icon: Home,
      label: 'Tipo',
      value: PROPERTY_TYPE_LABELS[property.propertyType] ?? property.propertyType,
    },
  ].filter(Boolean) as { icon: typeof Bed; label: string; value: string }[]

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!onApplyOverrides) return
    onApplyOverrides({
      price: parseOptionalNumber(price),
      location: location.trim() || null,
      propertyType: propertyType || null,
      bedrooms: parseOptionalNumber(bedrooms),
      bathrooms: parseOptionalNumber(bathrooms),
      saleType: saleType || null,
    })
  }

  return (
    <Card className="ring-hairline">
      <CardContent className="space-y-4 px-5 py-4">
        {property.scrapeBlocked && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {property.scrapeNotice ??
                'Ese portal no dejó leer todos los detalles automáticamente. Ajusta el precio, pueblo o cuartos para buscar compradores.'}
            </span>
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
              Propiedad analizada
            </p>
            <p
              data-numeric
              className="mt-1.5 text-2xl font-normal leading-tight tracking-[-0.02em] text-ink sm:text-[2rem]"
            >
              {priceText}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
              <MapPin className="h-4 w-4 shrink-0 text-ink-subtle" strokeWidth={1.75} />
              <span className="truncate">
                {property.location ?? 'Pueblo o sector sin especificar'}
              </span>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            {property.saleType && (
              <span className="rounded-full bg-hairline-soft px-3 py-1 text-xs font-medium text-ink">
                {SALE_TYPE_LABELS[property.saleType]}
              </span>
            )}
            {onApplyOverrides && !editing && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditing(true)}
                disabled={loading}
              >
                <Pencil className="h-3.5 w-3.5" />
                Ajustar datos
              </Button>
            )}
          </div>
        </div>

        {specs.length > 0 && (
          <dl
            className="grid gap-px overflow-hidden rounded-xl bg-hairline-soft"
            style={{
              gridTemplateColumns: `repeat(${specs.length}, minmax(0, 1fr))`,
            }}
          >
            {specs.map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-surface px-3 py-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                  {label}
                </dt>
                <dd data-numeric className="mt-1 text-sm font-medium text-ink">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {onApplyOverrides && !editing && hasMissingCoreFields && !property.scrapeBlocked && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="w-full rounded-xl border border-dashed border-hairline bg-canvas px-3 py-2.5 text-left text-xs font-medium text-ink-soft transition-colors hover:border-ink/40 hover:text-ink"
          >
            Completar datos faltantes para mejorar coincidencias
          </button>
        )}

        {onApplyOverrides && editing && (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-hairline-soft bg-canvas p-3.5 sm:p-4"
          >
            <p className="text-xs font-medium text-ink">
              Completa o corrige los detalles para volver a buscar compradores
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="override-price" className="text-xs">
                  Precio ($)
                </Label>
                <Input
                  id="override-price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="Ej. 310000"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="override-location" className="text-xs">
                  Pueblo o zona
                </Label>
                <Input
                  id="override-location"
                  placeholder="Ej. Guaynabo"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="override-type" className="text-xs">
                  Tipo de propiedad
                </Label>
                <select
                  id="override-type"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value as PropertyType | '')}
                  disabled={loading}
                  className="min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
                >
                  <option value="">Sin especificar</option>
                  {PROPERTY_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="override-bedrooms" className="text-xs">
                  Cuartos
                </Label>
                <Input
                  id="override-bedrooms"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="3"
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="override-bathrooms" className="text-xs">
                  Baños
                </Label>
                <Input
                  id="override-bathrooms"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  placeholder="2"
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="override-sale-type" className="text-xs">
                Forma de compra
              </Label>
              <select
                id="override-sale-type"
                value={saleType}
                onChange={(e) => setSaleType(e.target.value as SaleType | '')}
                disabled={loading}
                className="min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
              >
                <option value="">Cualquiera (Cash o Préstamo)</option>
                <option value="loan">Préstamo</option>
                <option value="cash">Efectivo (Cash)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {!property.scrapeBlocked && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={loading}
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </Button>
              )}
              <Button type="submit" size="sm" disabled={loading}>
                <Search className="h-3.5 w-3.5" />
                {loading ? 'Buscando…' : 'Actualizar y buscar compradores'}
              </Button>
            </div>
          </form>
        )}

        {property.rawDescription && (
          <p className="border-t border-hairline-soft pt-3 text-xs leading-relaxed text-ink-subtle line-clamp-3">
            {property.rawDescription}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
