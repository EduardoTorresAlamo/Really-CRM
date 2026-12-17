import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import ClientTypeBadge from '@/components/clients/ClientTypeBadge'
import ClientStageBadge from '@/components/clients/ClientStageBadge'
import { ArrowRight, UserPlus } from 'lucide-react'
import type { Client } from '@/types/client'

export default function RecentClients({ clients }: { clients: Client[] }) {
  return (
    <Card className="ring-hairline">
      <CardHeader className="flex flex-row items-center justify-between border-b border-hairline-soft pb-3">
        <CardTitle className="text-base font-medium text-ink">Clientes recientes</CardTitle>
        <Link
          href="/clients"
          className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-subtle transition-colors hover:text-interaction"
        >
          Ver todos
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>
      <CardContent className="pt-2">
        {clients.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm font-medium text-ink">Todavía no tienes clientes.</p>
            <p className="mt-1 text-xs text-ink-subtle">
              Guarda tu primer comprador o vendedor en menos de 15 segundos.
            </p>
            <Link
              href="/clients/new"
              className="mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-medium text-white hover:bg-interaction"
            >
              <UserPlus className="h-4 w-4" />
              Agregar primer cliente
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-hairline-soft">
            {clients.map((client) => (
              <Link
                key={client.id}
                href={`/clients/${client.id}`}
                className="group -mx-2 flex min-h-14 items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-hairline-soft/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{client.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <ClientTypeBadge type={client.client_type} />
                    <ClientStageBadge stage={client.stage ?? 'lead'} />
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-interaction"
                  strokeWidth={1.75}
                />
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
