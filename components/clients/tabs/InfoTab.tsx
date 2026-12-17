import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import ClientStageBadge from '../ClientStageBadge'
import ClientTypeBadge from '../ClientTypeBadge'
import { PROPERTY_TYPE_LABELS, SALE_TYPE_LABELS } from '@/lib/constants/labels'
import { getMailtoUrl, getTelUrl } from '@/lib/contact'
import type { Client } from '@/types/client'

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
      <span className="w-40 shrink-0 text-sm font-medium text-ink-subtle">
        {label}
      </span>
      <span className="text-sm text-ink">{value ?? '—'}</span>
    </div>
  )
}

function formatBudget(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(n)
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
  if (min != null) return `Desde ${fmt(min)}`
  return `Hasta ${fmt(max!)}`
}

export default function InfoTab({ client }: { client: Client }) {
  const telHref = getTelUrl(client.phone)
  const mailHref = getMailtoUrl(client.email)

  const propertyTypeLabels = client.property_types?.length
    ? client.property_types.map((pt) => PROPERTY_TYPE_LABELS[pt] ?? pt).join(', ')
    : null

  return (
    <div className="space-y-4">
      <Card className="ring-hairline">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-medium text-ink">Datos del cliente</CardTitle>
          <Link
            href={`/clients/${client.id}/edit`}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Editar
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          <Row label="Tipo" value={<ClientTypeBadge type={client.client_type} />} />
          <Row label="Etapa" value={<ClientStageBadge stage={client.stage ?? 'lead'} />} />
          <Separator />
          <Row
            label="Teléfono"
            value={
              telHref ? (
                <a href={telHref} className="text-interaction underline underline-offset-4">
                  {client.phone}
                </a>
              ) : null
            }
          />
          <Row
            label="Correo electrónico"
            value={
              mailHref ? (
                <a href={mailHref} className="text-interaction underline underline-offset-4">
                  {client.email}
                </a>
              ) : null
            }
          />
          <Separator />
          <Row
            label="Forma de pago"
            value={client.sale_type ? SALE_TYPE_LABELS[client.sale_type] : null}
          />
          {client.client_type === 'buyer' && (
            <>
              <Row
                label="Presupuesto"
                value={formatBudget(client.budget_min, client.budget_max)}
              />
              <Row label="Tipos de propiedad" value={propertyTypeLabels} />
              <Row
                label="Pueblos / zonas"
                value={client.preferred_locations?.join(', ') ?? null}
              />
              <Row
                label="Cuartos"
                value={
                  client.bedrooms_min != null || client.bedrooms_max != null
                    ? `${client.bedrooms_min ?? 'Cualquiera'} – ${client.bedrooms_max ?? 'Cualquiera'}`
                    : null
                }
              />
              <Row
                label="Baños"
                value={
                  client.bathrooms_min != null || client.bathrooms_max != null
                    ? `${client.bathrooms_min ?? 'Cualquiera'} – ${client.bathrooms_max ?? 'Cualquiera'}`
                    : null
                }
              />
            </>
          )}
        </CardContent>
      </Card>

      {client.notes && (
        <Card className="ring-hairline">
          <CardHeader>
            <CardTitle className="text-base font-medium text-ink">Notas privadas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
              {client.notes}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
