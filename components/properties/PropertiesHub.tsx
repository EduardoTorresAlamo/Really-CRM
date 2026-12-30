'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { deletePropertyAction } from '@/app/actions/properties'
import {
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  SALE_TYPE_LABELS,
} from '@/lib/constants/labels'
import { formatPriceUSD } from '@/lib/contact'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import PropertyFormModal from './PropertyFormModal'
import MatchForm from '@/components/property-match/MatchForm'
import ParsedPropertyCard from '@/components/property-match/ParsedPropertyCard'
import MatchedClientCard from '@/components/property-match/MatchedClientCard'
import { toast } from 'sonner'
import {
  BookmarkPlus,
  Building2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import type { Property } from '@/types/property'
import type { PropertyMatchOverrides, PropertyMatchResponse } from '@/types/propertyMatch'

interface PropertiesHubProps {
  initialProperties: Property[]
  activeBuyersCount: number
  initialMode?: 'saved' | 'quick'
  openNewOnMount?: boolean
}

const statusColors: Record<Property['status'], string> = {
  available: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-50 text-amber-900 border-amber-200',
  sold: 'bg-hairline-soft text-ink-subtle border-hairline',
  archived: 'bg-hairline-soft text-ink-subtle border-hairline',
}

export default function PropertiesHub({
  initialProperties,
  activeBuyersCount,
  initialMode = 'saved',
  openNewOnMount = false,
}: PropertiesHubProps) {
  const router = useRouter()
  const [properties, setProperties] = useState<Property[]>(initialProperties)
  const [mode, setMode] = useState<'saved' | 'quick'>(initialMode)
  const [formOpen, setFormOpen] = useState(openNewOnMount)
  const [editingProperty, setEditingProperty] = useState<Property | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [matchLoading, setMatchLoading] = useState(false)
  const [matchingPropertyTitle, setMatchingPropertyTitle] = useState<string | null>(null)
  const [matchResult, setMatchResult] = useState<PropertyMatchResponse | null>(null)
  const [lastMatchRequest, setLastMatchRequest] = useState<{
    propertyId?: string
    url?: string
    text?: string
  } | null>(null)
  const [matchVersion, setMatchVersion] = useState(0)
  const [saveParsedOpen, setSaveParsedOpen] = useState(false)

  async function runMatch(
    payload: {
      propertyId?: string
      url?: string
      text?: string
      overrides?: PropertyMatchOverrides
    },
    label?: string,
    options?: { preserveRequest?: boolean }
  ) {
    setMatchLoading(true)
    setMatchingPropertyTitle(label ?? null)
    if (!options?.preserveRequest) {
      setLastMatchRequest({
        propertyId: payload.propertyId,
        url: payload.url,
        text: payload.text,
      })
    }
    try {
      const res = await fetch('/api/property-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as PropertyMatchResponse & { error?: string }
      if (!res.ok) {
        toast.error(data.error ?? 'No se pudo buscar compradores.')
        return
      }
      setMatchResult((prev) => ({
        ...data,
        property: {
          ...data.property,
          rawDescription:
            data.property.rawDescription || prev?.property.rawDescription || '',
        },
      }))
      setMatchVersion((v) => v + 1)
      if (data.matches.length === 0) {
        toast.info('Ningún comprador activo encaja todavía con esos datos.')
      } else {
        toast.success(
          `Encontramos ${data.matches.length} comprador${data.matches.length === 1 ? '' : 'es'} compatible${data.matches.length === 1 ? '' : 's'}`
        )
      }
    } catch {
      toast.error('Error de conexión al buscar compradores.')
    } finally {
      setMatchLoading(false)
    }
  }

  function handleApplyOverrides(overrides: PropertyMatchOverrides) {
    const basePayload = lastMatchRequest?.propertyId
      ? { propertyId: lastMatchRequest.propertyId }
      : lastMatchRequest?.text
        ? { text: lastMatchRequest.text }
        : {}

    runMatch(
      { ...basePayload, overrides },
      matchingPropertyTitle ?? 'Cruce rápido',
      { preserveRequest: true }
    )
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    const res = await deletePropertyAction(deleteTarget.id)
    setDeleting(false)
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setProperties((prev) => prev.filter((p) => p.id !== deleteTarget.id))
    setDeleteTarget(null)
    toast.success('Propiedad eliminada')
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Propiedades</h1>
          <p className="mt-1 text-sm text-ink-subtle">
            Guarda tus propiedades o cruza una al instante contra tus {activeBuyersCount} comprador
            {activeBuyersCount === 1 ? '' : 'es'} activo{activeBuyersCount === 1 ? '' : 's'}.
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          onClick={() => {
            setEditingProperty(null)
            setFormOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          Nueva propiedad
        </Button>
      </div>

      {/* Mode toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:inline-grid sm:w-auto sm:min-w-[360px]">
        <button
          type="button"
          onClick={() => setMode('saved')}
          className={`min-h-11 rounded-lg px-4 text-sm font-medium transition-colors ${
            mode === 'saved'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-subtle hover:text-ink'
          }`}
        >
          Guardadas ({properties.length})
        </button>
        <button
          type="button"
          onClick={() => setMode('quick')}
          className={`min-h-11 rounded-lg px-4 text-sm font-medium transition-colors ${
            mode === 'quick'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-subtle hover:text-ink'
          }`}
        >
          Cruce rápido
        </button>
      </div>

      {activeBuyersCount === 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">Todavía no tienes compradores activos guardados.</p>
            <p className="text-xs text-amber-900/80">
              Agrega al menos un comprador con presupuesto o pueblo para poder cruzar propiedades.
            </p>
          </div>
          <Link
            href="/clients/new"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-white"
          >
            + Nuevo comprador
          </Link>
        </div>
      )}

      {mode === 'quick' ? (
        <Card className="ring-hairline">
          <CardContent className="p-5">
            <MatchForm
              loading={matchLoading}
              onSubmit={(payload) => runMatch(payload, 'Cruce rápido')}
            />
          </CardContent>
        </Card>
      ) : properties.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <Building2 className="mx-auto h-8 w-8 text-ink-subtle" />
          <h2 className="mt-3 text-base font-medium text-ink">
            Guarda tu primera propiedad en 15 segundos
          </h2>
          <p className="mt-1 text-sm text-ink-subtle">
            Puedes pegar un mensaje de WhatsApp o llenar precio y pueblo para cruzarla con tus compradores cuando quieras.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              onClick={() => {
                setEditingProperty(null)
                setFormOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Guardar primera propiedad
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMode('quick')}
            >
              <Sparkles className="h-4 w-4" />
              Hacer cruce rápido sin guardar
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {properties.map((prop) => {
            const priceText = formatPriceUSD(prop.price)
            return (
              <Card key={prop.id} className="ring-hairline">
                <CardContent className="space-y-3 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            statusColors[prop.status]
                          }`}
                        >
                          {PROPERTY_STATUS_LABELS[prop.status]}
                        </span>
                        <span className="text-xs text-ink-subtle">
                          {PROPERTY_TYPE_LABELS[prop.property_type]}
                        </span>
                      </div>
                      <h2 className="mt-2 truncate text-lg font-medium text-ink">
                        {prop.title}
                      </h2>
                      {priceText && (
                        <p data-numeric className="mt-0.5 text-xl font-normal text-ink">
                          {priceText}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Editar ${prop.title}`}
                        onClick={() => {
                          setEditingProperty(prop)
                          setFormOpen(true)
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Eliminar ${prop.title}`}
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(prop)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-subtle">
                    {(prop.municipality || prop.address) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {prop.municipality || prop.address}
                      </span>
                    )}
                    {prop.bedrooms != null && <span>{prop.bedrooms} cuartos</span>}
                    {prop.bathrooms != null && <span>{prop.bathrooms} baños</span>}
                    {prop.sale_type && <span>{SALE_TYPE_LABELS[prop.sale_type]}</span>}
                  </div>

                  {prop.notes && (
                    <p className="line-clamp-2 text-xs text-ink-subtle">{prop.notes}</p>
                  )}

                  <Button
                    type="button"
                    className="w-full"
                    disabled={matchLoading}
                    onClick={() => runMatch({ propertyId: prop.id }, prop.title)}
                  >
                    <Search className="h-4 w-4" />
                    {matchLoading && matchingPropertyTitle === prop.title
                      ? 'Buscando compradores…'
                      : 'Buscar compradores compatibles'}
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Match Results Panel */}
      {matchResult && (
        <section className="space-y-4 border-t border-hairline pt-6" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-medium text-ink">
                {matchingPropertyTitle
                  ? `Resultados para: ${matchingPropertyTitle}`
                  : 'Compradores compatibles'}
              </h2>
              <p className="text-xs text-ink-subtle">
                {matchResult.cached
                  ? 'Resultado instantáneo guardado · '
                  : ''}
                {matchResult.matches.length === 0
                  ? '0 coincidencias encontradas'
                  : `${matchResult.matches.length} comprador${
                      matchResult.matches.length === 1 ? '' : 'es'
                    } encontrado${matchResult.matches.length === 1 ? '' : 's'}`}
              </p>
            </div>

            {mode === 'quick' && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSaveParsedOpen(true)}
              >
                <BookmarkPlus className="h-4 w-4" />
                Guardar esta propiedad
              </Button>
            )}
          </div>

          <ParsedPropertyCard
            key={matchVersion}
            property={matchResult.property}
            loading={matchLoading}
            onApplyOverrides={handleApplyOverrides}
          />

          {matchResult.matches.length === 0 ? (
            <div className="rounded-2xl border border-hairline bg-surface p-6 text-center">
              <Users className="mx-auto h-7 w-7 text-ink-subtle" />
              <p className="mt-2 text-sm font-medium text-ink">
                Ningún comprador activo encajó con estos criterios
              </p>
              <p className="mt-1 text-xs text-ink-subtle">
                Revisa si tus compradores tienen presupuesto o pueblo guardado, o agrega uno nuevo.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  href="/clients?type=buyer"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-hairline px-4 text-sm font-medium text-ink"
                >
                  Ver compradores
                </Link>
                <Link
                  href="/clients/new"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-white"
                >
                  + Nuevo comprador
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {matchResult.matches.map((match, idx) => (
                <MatchedClientCard
                  key={match.clientId}
                  match={match}
                  rank={idx + 1}
                  property={matchResult.property}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Create / Edit Property Modal */}
      <PropertyFormModal
        key={editingProperty?.id ?? (formOpen ? 'create-open' : 'create-closed')}
        open={formOpen}
        onOpenChange={setFormOpen}
        property={editingProperty}
        onSaved={() => router.refresh()}
      />

      {/* Save from Quick Match Modal */}
      <PropertyFormModal
        key={saveParsedOpen ? `save-parsed-open-${matchVersion}` : 'save-parsed-closed'}
        open={saveParsedOpen}
        onOpenChange={setSaveParsedOpen}
        initialParsed={matchResult?.property ?? null}
        initialListingUrl={lastMatchRequest?.url ?? null}
        onSaved={() => {
          setMode('saved')
          router.refresh()
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`¿Eliminar "${deleteTarget?.title}"?`}
        description="Esta propiedad se borrará de tu lista. Tus clientes no se verán afectados."
        confirmLabel="Sí, eliminar"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
