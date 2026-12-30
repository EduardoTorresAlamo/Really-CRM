'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatRelativeTimeES } from '@/lib/timezone'
import { getTelUrl, getWhatsAppUrl } from '@/lib/contact'
import { ArrowRight, Mail, MessageCircle, Phone, UserPlus } from 'lucide-react'
import ClientStageBadge from './ClientStageBadge'
import ClientTypeBadge from './ClientTypeBadge'
import BulkEmailModal, { type EmailRecipient } from './BulkEmailModal'
import type { Client } from '@/types/client'

interface SelectableClientListProps {
  clients: Client[]
  hasActiveFilters?: boolean
}

function formatBudget(min: number | null, max: number | null): string {
  if (!min && !max) return '—'
  const fmt = (n: number) =>
    n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : `$${(n / 1_000).toFixed(0)}K`
  if (min && max) return `${fmt(min)} – ${fmt(max)}`
  if (min) return `Desde ${fmt(min)}`
  return `Hasta ${fmt(max!)}`
}

export default function SelectableClientList({
  clients,
  hasActiveFilters = false,
}: SelectableClientListProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [modalOpen, setModalOpen] = useState(false)

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    setSelected((prev) =>
      prev.size === clients.length ? new Set() : new Set(clients.map((c) => c.id))
    )
  }

  if (clients.length === 0) {
    return (
      <div className="rounded-2xl border border-hairline bg-surface px-5 py-12 text-center">
        <p className="text-base font-medium text-ink">
          {hasActiveFilters
            ? 'No encontramos clientes con esos filtros'
            : 'Todavía no tienes clientes guardados'}
        </p>
        <p className="mt-1.5 text-sm text-ink-subtle">
          {hasActiveFilters
            ? 'Prueba borrar la búsqueda o cambiar el tipo de cliente.'
            : 'Guarda tu primer comprador o vendedor en segundos.'}
        </p>
        <div className="mt-5 flex justify-center">
          {hasActiveFilters ? (
            <Link
              href="/clients"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-hairline bg-surface px-5 text-sm font-medium text-ink hover:bg-hairline-soft"
            >
              Limpiar filtros
            </Link>
          ) : (
            <Link
              href="/clients/new"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-white hover:bg-interaction"
            >
              <UserPlus className="h-4 w-4" />
              Agregar primer cliente
            </Link>
          )}
        </div>
      </div>
    )
  }

  const selectedClients: EmailRecipient[] = clients
    .filter((c) => selected.has(c.id))
    .map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      email_opt_out: c.email_opt_out,
    }))

  return (
    <div className="space-y-3">
      {selected.size >= 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-interaction/30 bg-interaction/5 px-4 py-2.5">
          <span className="text-sm font-medium text-interaction">
            {selected.size} seleccionado{selected.size === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Quitar selección
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Mail className="h-4 w-4" />
              Enviar correo ({selected.size})
            </Button>
          </div>
        </div>
      )}

      {/* Mobile card list (zero horizontal scroll) */}
      <div className="space-y-3 md:hidden">
        {clients.map((client) => {
          const waUrl = getWhatsAppUrl(client.phone)
          const telUrl = getTelUrl(client.phone)
          const budgetText = formatBudget(client.budget_min, client.budget_max)

          return (
            <div
              key={client.id}
              className="rounded-2xl border border-hairline bg-surface p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <Link href={`/clients/${client.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-base font-medium text-ink">{client.name}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <ClientTypeBadge type={client.client_type} />
                    <ClientStageBadge stage={client.stage ?? 'lead'} />
                  </div>
                </Link>

                <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-hairline-soft">
                  <input
                    type="checkbox"
                    aria-label={`Seleccionar a ${client.name}`}
                    checked={selected.has(client.id)}
                    onChange={() => toggle(client.id)}
                    className="h-5 w-5 rounded border-hairline accent-interaction"
                  />
                </label>
              </div>

              {(budgetText !== '—' || (client.preferred_locations?.length ?? 0) > 0) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-subtle">
                  {budgetText !== '—' && <span>Presupuesto: {budgetText}</span>}
                  {(client.preferred_locations?.length ?? 0) > 0 && (
                    <span className="truncate">
                      Zonas: {client.preferred_locations!.slice(0, 3).join(', ')}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-medium text-emerald-900"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                )}
                {telUrl && (
                  <a
                    href={telUrl}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-sm font-medium text-ink"
                  >
                    <Phone className="h-4 w-4" />
                    Llamar
                  </a>
                )}
                <Link
                  href={`/clients/${client.id}`}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-ink px-2.5 text-sm font-medium text-white"
                >
                  Abrir
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              </div>
            </div>
          )
        })}
      </div>

      {/* Desktop scannable table */}
      <div className="hidden md:block rounded-2xl border border-hairline bg-surface overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-hairline-soft hover:bg-transparent">
              <TableHead className="w-12 h-11">
                <input
                  type="checkbox"
                  aria-label="Seleccionar todos los clientes"
                  checked={selected.size === clients.length}
                  onChange={toggleAll}
                  className="h-4 w-4 rounded border-hairline accent-interaction cursor-pointer"
                />
              </TableHead>
              <TableHead className="text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Nombre
              </TableHead>
              <TableHead className="text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Tipo
              </TableHead>
              <TableHead className="text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Etapa
              </TableHead>
              <TableHead className="text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Presupuesto
              </TableHead>
              <TableHead className="hidden lg:table-cell text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Zonas
              </TableHead>
              <TableHead className="text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Agregado
              </TableHead>
              <TableHead className="text-right text-xs font-mono uppercase tracking-wider text-ink-subtle h-11">
                Contacto
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.map((client) => {
              const waUrl = getWhatsAppUrl(client.phone)
              const telUrl = getTelUrl(client.phone)

              return (
                <TableRow
                  key={client.id}
                  data-selected={selected.has(client.id)}
                  className="border-b border-hairline-soft hover:bg-canvas data-[selected=true]:bg-interaction/5 transition-colors"
                >
                  <TableCell>
                    <input
                      type="checkbox"
                      aria-label={`Seleccionar a ${client.name}`}
                      checked={selected.has(client.id)}
                      onChange={() => toggle(client.id)}
                      className="h-4 w-4 rounded border-hairline accent-interaction cursor-pointer"
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link
                      href={`/clients/${client.id}`}
                      className="font-medium text-ink hover:text-interaction transition-colors"
                    >
                      {client.name}
                    </Link>
                    {(client.phone || client.email) && (
                      <p className="text-xs text-ink-subtle mt-0.5">
                        {client.phone || client.email}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <ClientTypeBadge type={client.client_type} />
                  </TableCell>
                  <TableCell>
                    <ClientStageBadge stage={client.stage ?? 'lead'} />
                  </TableCell>
                  <TableCell className="text-sm text-ink-subtle">
                    {formatBudget(client.budget_min, client.budget_max)}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {client.preferred_locations?.slice(0, 2).map((loc) => (
                        <span
                          key={loc}
                          className="rounded-full bg-hairline-soft px-2.5 py-0.5 text-xs text-ink-soft"
                        >
                          {loc}
                        </span>
                      ))}
                      {(client.preferred_locations?.length ?? 0) > 2 && (
                        <span className="text-xs text-ink-subtle">
                          +{client.preferred_locations!.length - 2} más
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-ink-subtle">
                    {formatRelativeTimeES(client.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp a ${client.name}`}
                          className={cn(
                            buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
                            'text-emerald-700 hover:bg-emerald-50'
                          )}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      )}
                      {telUrl && (
                        <a
                          href={telUrl}
                          aria-label={`Llamar a ${client.name}`}
                          className={cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }))}
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                      )}
                      <Link
                        href={`/clients/${client.id}`}
                        className={cn(
                          buttonVariants({ variant: 'ghost', size: 'sm' }),
                          'hover:text-interaction'
                        )}
                      >
                        Abrir
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <BulkEmailModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        selected={selectedClients}
        onSent={() => setSelected(new Set())}
      />
    </div>
  )
}
