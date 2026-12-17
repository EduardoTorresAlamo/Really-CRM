import { Card, CardContent } from '@/components/ui/card'
import { PROPERTY_TYPE_LABELS, SALE_TYPE_LABELS } from '@/lib/constants/labels'
import { formatPriceUSD } from '@/lib/contact'
import { AlertTriangle, Bath, Bed, Home, MapPin } from 'lucide-react'
import type { ParsedProperty } from '@/types/propertyMatch'

export default function ParsedPropertyCard({ property }: { property: ParsedProperty }) {
  const priceText = formatPriceUSD(property.price) ?? 'Precio sin especificar'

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

          {property.saleType && (
            <span className="shrink-0 rounded-full bg-hairline-soft px-3 py-1 text-xs font-medium text-ink">
              {SALE_TYPE_LABELS[property.saleType]}
            </span>
          )}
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

        {property.rawDescription && (
          <p className="border-t border-hairline-soft pt-3 text-xs leading-relaxed text-ink-subtle line-clamp-3">
            {property.rawDescription}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
