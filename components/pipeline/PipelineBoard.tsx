'use client'

import { useState } from 'react'
import Link from 'next/link'
import { updateClientStageAction } from '@/app/actions/clients'
import { CLIENT_STAGE_OPTIONS } from '@/lib/constants/labels'
import { toast } from 'sonner'
import { UserPlus } from 'lucide-react'
import type { Client, ClientStage } from '@/types/client'

interface PipelineBoardProps {
  initialClients: Client[]
}

export default function PipelineBoard({ initialClients }: PipelineBoardProps) {
  const [clients, setClients] = useState<Client[]>(initialClients)
  const [activeMobileStage, setActiveMobileStage] = useState<ClientStage>('lead')

  async function moveTo(client: Client, stage: ClientStage) {
    if (stage === client.stage) return
    const previous = client.stage
    setClients((prev) => prev.map((c) => (c.id === client.id ? { ...c, stage } : c)))

    const res = await updateClientStageAction(client.id, stage)
    if (!res.ok) {
      setClients((prev) =>
        prev.map((c) => (c.id === client.id ? { ...c, stage: previous } : c))
      )
      toast.error(res.error)
      return
    }
    const label = CLIENT_STAGE_OPTIONS.find((s) => s.value === stage)?.label ?? stage
    toast.success(`${client.name} movido a "${label}"`)
  }

  if (clients.length === 0) {
    return (
      <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
        <p className="text-base font-medium text-ink">Todavía no tienes clientes</p>
        <p className="mt-1 text-sm text-ink-subtle">
          Cuando agregues clientes podrás ver aquí en qué etapa va cada uno.
        </p>
        <Link
          href="/clients/new"
          className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-white hover:bg-interaction"
        >
          <UserPlus className="h-4 w-4" />
          Agregar primer cliente
        </Link>
      </div>
    )
  }

  const mobileStageClients = clients.filter((c) => c.stage === activeMobileStage)

  return (
    <>
      {/* Mobile: clean stage pills + stacked cards (ZERO horizontal Kanban scroll) */}
      <div className="space-y-4 md:hidden">
        <div className="flex flex-wrap gap-1.5">
          {CLIENT_STAGE_OPTIONS.map((stage) => {
            const count = clients.filter((c) => c.stage === stage.value).length
            const active = activeMobileStage === stage.value
            return (
              <button
                key={stage.value}
                type="button"
                onClick={() => setActiveMobileStage(stage.value)}
                className={`min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
                }`}
              >
                {stage.label} ({count})
              </button>
            )
          })}
        </div>

        {mobileStageClients.length === 0 ? (
          <div className="rounded-2xl border border-hairline bg-surface p-6 text-center text-sm text-ink-subtle">
            No hay clientes en esta etapa.
          </div>
        ) : (
          <div className="space-y-3">
            {mobileStageClients.map((client) => (
              <div
                key={client.id}
                className="rounded-2xl border border-hairline bg-surface p-4 space-y-3"
              >
                <Link
                  href={`/clients/${client.id}`}
                  className="block text-base font-medium text-ink hover:text-interaction"
                >
                  {client.name}
                </Link>
                {(client.phone || client.email) && (
                  <p className="text-xs text-ink-subtle">
                    {client.phone || client.email}
                  </p>
                )}
                <div>
                  <label className="sr-only" htmlFor={`mobile-stage-${client.id}`}>
                    Mover etapa
                  </label>
                  <select
                    id={`mobile-stage-${client.id}`}
                    value={client.stage}
                    onChange={(e) => moveTo(client, e.target.value as ClientStage)}
                    className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-base text-ink"
                  >
                    {CLIENT_STAGE_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        Etapa: {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Desktop: 6-column board */}
      <div className="hidden md:flex gap-4 overflow-x-auto pb-4">
        {CLIENT_STAGE_OPTIONS.map((stage, stageIndex) => {
          const columnClients = clients.filter((c) => c.stage === stage.value)
          return (
            <div key={stage.value} className="w-72 shrink-0">
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-xs font-mono uppercase tracking-wider text-ink-subtle">
                  {stage.label}
                </span>
                <span className="text-xs font-mono text-ink-subtle">
                  {columnClients.length}
                </span>
              </div>

              <div className="min-h-28 space-y-2.5 rounded-2xl bg-hairline-soft p-2.5">
                {columnClients.length === 0 && (
                  <p className="py-6 text-center text-xs text-ink-subtle">
                    Sin clientes
                  </p>
                )}
                {columnClients.map((client) => (
                  <div
                    key={client.id}
                    className="rounded-xl border border-hairline bg-surface p-3.5 shadow-xs"
                  >
                    <Link
                      href={`/clients/${client.id}`}
                      className="text-sm font-medium text-ink transition-colors hover:text-interaction"
                    >
                      {client.name}
                    </Link>
                    {(client.phone || client.email) && (
                      <p className="mt-0.5 truncate text-xs text-ink-subtle">
                        {client.phone || client.email}
                      </p>
                    )}

                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Mover a etapa anterior"
                        disabled={stageIndex === 0}
                        onClick={() =>
                          moveTo(client, CLIENT_STAGE_OPTIONS[stageIndex - 1].value)
                        }
                        className="h-9 w-9 rounded-md border border-hairline text-ink-subtle transition-colors hover:bg-hairline-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        ◀
                      </button>
                      <select
                        aria-label="Cambiar etapa"
                        value={client.stage}
                        onChange={(e) => moveTo(client, e.target.value as ClientStage)}
                        className="h-9 flex-1 rounded-md border border-input bg-surface px-2 text-xs text-ink"
                      >
                        {CLIENT_STAGE_OPTIONS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="Mover a siguiente etapa"
                        disabled={stageIndex === CLIENT_STAGE_OPTIONS.length - 1}
                        onClick={() =>
                          moveTo(client, CLIENT_STAGE_OPTIONS[stageIndex + 1].value)
                        }
                        className="h-9 w-9 rounded-md border border-hairline text-ink-subtle transition-colors hover:bg-hairline-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        ▶
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
