'use client'

import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'next/navigation'
import { createClientAction, updateClientAction } from '@/app/actions/clients'
import {
  CLIENT_STAGE_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  stageToClientStatus,
} from '@/lib/constants/labels'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react'
import type {
  Client,
  ClientStage,
  ClientType,
  PropertyType,
  SaleType,
} from '@/types/client'

const numericField = z
  .string()
  .optional()
  .refine(
    (v) => {
      if (v == null || v.trim() === '') return true
      const num = Number(v.replace(/[$,\s]/g, ''))
      return Number.isFinite(num) && num >= 0
    },
    { message: 'Escribe un número válido (0 o mayor).' }
  )

const integerNumericField = z
  .string()
  .optional()
  .refine(
    (v) => {
      if (v == null || v.trim() === '') return true
      const num = Number(v.trim())
      return Number.isInteger(num) && num >= 0 && num <= 50
    },
    { message: 'Escribe un número entero entre 0 y 50.' }
  )

function toNumberOrNull(v: string | undefined): number | null {
  if (v == null || v.trim() === '') return null
  const n = Number(v.replace(/[$,\s]/g, ''))
  return Number.isFinite(n) ? n : null
}

const formSchema = z
  .object({
    name: z.string().trim().min(1, 'El nombre completo es obligatorio.'),
    email: z
      .string()
      .optional()
      .refine((v) => !v || v.trim() === '' || z.string().email().safeParse(v.trim()).success, {
        message: 'Escribe un correo electrónico válido.',
      }),
    phone: z.string().optional(),
    client_type: z.enum(['buyer', 'seller']),
    stage: z.enum(['lead', 'contacted', 'showing', 'negotiation', 'closed', 'lost']),
    sale_type: z.enum(['cash', 'loan', '']).optional(),
    budget_min: numericField,
    budget_max: numericField,
    bedrooms_min: integerNumericField,
    bedrooms_max: integerNumericField,
    bathrooms_min: numericField,
    bathrooms_max: numericField,
    notes: z.string().optional(),
    email_opt_out: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    const pairs: [keyof typeof v, keyof typeof v, string][] = [
      ['budget_min', 'budget_max', 'El presupuesto mínimo no puede ser mayor que el máximo.'],
      ['bedrooms_min', 'bedrooms_max', 'El mínimo de cuartos no puede ser mayor que el máximo.'],
      ['bathrooms_min', 'bathrooms_max', 'El mínimo de baños no puede ser mayor que el máximo.'],
    ]
    for (const [minKey, maxKey, msg] of pairs) {
      const min = toNumberOrNull(v[minKey] as string | undefined)
      const max = toNumberOrNull(v[maxKey] as string | undefined)
      if (min != null && max != null && min > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: msg,
          path: [maxKey],
        })
      }
    }
  })

type FormValues = z.infer<typeof formSchema>

interface ClientFormProps {
  client?: Client
  userId?: string
  mode: 'create' | 'edit'
}

export default function ClientForm({ client, mode }: ClientFormProps) {
  const router = useRouter()
  const [selectedPropertyTypes, setSelectedPropertyTypes] = useState<PropertyType[]>(
    client?.property_types ?? []
  )
  const [locations, setLocations] = useState<string[]>(client?.preferred_locations ?? [])
  const [locationInput, setLocationInput] = useState('')

  const hasInitialDetails = Boolean(
    client &&
      (client.budget_min != null ||
        client.budget_max != null ||
        (client.preferred_locations?.length ?? 0) > 0 ||
        (client.property_types?.length ?? 0) > 0 ||
        client.sale_type != null ||
        client.bedrooms_min != null ||
        client.bedrooms_max != null ||
        client.bathrooms_min != null ||
        client.bathrooms_max != null ||
        client.notes ||
        client.email_opt_out)
  )

  const [showOptional, setShowOptional] = useState(mode === 'edit' && hasInitialDetails)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: client?.name ?? '',
      email: client?.email ?? '',
      phone: client?.phone ?? '',
      client_type: client?.client_type ?? 'buyer',
      stage: client?.stage ?? 'lead',
      sale_type: client?.sale_type ?? '',
      budget_min: client?.budget_min?.toString() ?? '',
      budget_max: client?.budget_max?.toString() ?? '',
      bedrooms_min: client?.bedrooms_min?.toString() ?? '',
      bedrooms_max: client?.bedrooms_max?.toString() ?? '',
      bathrooms_min: client?.bathrooms_min?.toString() ?? '',
      bathrooms_max: client?.bathrooms_max?.toString() ?? '',
      notes: client?.notes ?? '',
      email_opt_out: client?.email_opt_out ?? false,
    },
  })

  const clientType = useWatch({ control, name: 'client_type' })
  const saleType = useWatch({ control, name: 'sale_type' }) ?? ''
  const emailOptOut = useWatch({ control, name: 'email_opt_out' }) ?? false

  function togglePropertyType(pt: PropertyType) {
    setSelectedPropertyTypes((prev) =>
      prev.includes(pt) ? prev.filter((t) => t !== pt) : [...prev, pt]
    )
  }

  function commitLocationInput() {
    const val = locationInput.trim()
    if (val && !locations.some((l) => l.toLowerCase() === val.toLowerCase())) {
      setLocations((prev) => [...prev, val])
    }
    setLocationInput('')
  }

  function handleLocationKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitLocationInput()
    }
  }

  function removeLocation(loc: string) {
    setLocations((prev) => prev.filter((l) => l !== loc))
  }

  async function onSubmit(values: FormValues) {
    // Auto-commit any location the realtor typed without tapping "Agregar" or Enter
    const pendingLoc = locationInput.trim()
    const finalLocations =
      pendingLoc && !locations.some((l) => l.toLowerCase() === pendingLoc.toLowerCase())
        ? [...locations, pendingLoc]
        : locations

    const stage = values.stage as ClientStage
    const payload = {
      name: values.name.trim(),
      email: values.email?.trim() || null,
      phone: values.phone?.trim() || null,
      client_type: values.client_type as ClientType,
      stage,
      status: stageToClientStatus(stage),
      sale_type: (values.sale_type as SaleType) || null,
      budget_min: toNumberOrNull(values.budget_min),
      budget_max: toNumberOrNull(values.budget_max),
      bedrooms_min: toNumberOrNull(values.bedrooms_min),
      bedrooms_max: toNumberOrNull(values.bedrooms_max),
      bathrooms_min: toNumberOrNull(values.bathrooms_min),
      bathrooms_max: toNumberOrNull(values.bathrooms_max),
      notes: values.notes?.trim() || null,
      property_types: selectedPropertyTypes.length > 0 ? selectedPropertyTypes : null,
      preferred_locations: finalLocations.length > 0 ? finalLocations : null,
      email_opt_out: values.email_opt_out ?? false,
    }

    if (mode === 'create') {
      const result = await createClientAction(payload)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success('Cliente guardado')
      router.push(`/clients/${result.id}`)
    } else if (client) {
      const result = await updateClientAction(client.id, payload)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success('Cambios guardados')
      router.push(`/clients/${client.id}`)
    }
  }

  const hasOptionalErrors = Boolean(
    errors.budget_min ||
      errors.budget_max ||
      errors.bedrooms_min ||
      errors.bedrooms_max ||
      errors.bathrooms_min ||
      errors.bathrooms_max
  )

  return (
    <form
      onSubmit={handleSubmit(onSubmit, () => {
        if (hasOptionalErrors) setShowOptional(true)
        toast.error('Revisa los campos marcados en rojo.')
      })}
      className="max-w-2xl space-y-5"
    >
      {/* Essential fast-capture card */}
      <Card className="ring-hairline">
        <CardHeader>
          <CardTitle className="text-base font-medium text-ink">Datos básicos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Nombre completo *</Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Ej. Carlos Rivera"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>¿Es comprador o vendedor? *</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['buyer', 'seller'] as ClientType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setValue('client_type', t)}
                  className={`min-h-11 rounded-xl border text-sm font-medium transition-colors ${
                    clientType === t
                      ? 'border-ink bg-ink text-white'
                      : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
                  }`}
                >
                  {t === 'buyer' ? 'Comprador' : 'Vendedor'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Teléfono (para llamadas y WhatsApp)</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="787-555-0101"
                {...register('phone')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Correo electrónico (opcional)</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="carlos@ejemplo.com"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="stage">Etapa actual</Label>
            <select
              id="stage"
              {...register('stage')}
              className="min-h-11 md:min-h-9 w-full rounded-lg border border-input bg-surface px-3 text-base md:text-sm"
            >
              {CLIENT_STAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Collapsible optional details */}
      <div className="rounded-2xl border border-hairline bg-surface">
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          aria-expanded={showOptional || hasOptionalErrors}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-5 py-3 text-left"
        >
          <div>
            <p className="text-sm font-medium text-ink">
              {clientType === 'buyer'
                ? 'Preferencias de búsqueda y notas (opcional)'
                : 'Forma de venta y notas (opcional)'}
            </p>
            <p className="text-xs text-ink-subtle">
              Presupuesto, pueblos, cuartos, baños o notas privadas
            </p>
          </div>
          {showOptional || hasOptionalErrors ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-ink-subtle" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-ink-subtle" />
          )}
        </button>

        {(showOptional || hasOptionalErrors) && (
          <div className="space-y-5 border-t border-hairline-soft p-5">
            <div className="space-y-2">
              <Label>Forma de pago / venta</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { value: '', label: 'Sin definir' },
                  { value: 'cash', label: 'Efectivo (Cash)' },
                  { value: 'loan', label: 'Préstamo' },
                ].map(({ value, label }) => (
                  <button
                    key={value || 'none'}
                    type="button"
                    onClick={() => setValue('sale_type', value as SaleType | '')}
                    className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors ${
                      saleType === value
                        ? 'border-ink bg-ink text-white'
                        : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {clientType === 'buyer' && (
              <>
                <Separator />

                <div className="space-y-2">
                  <Label>Presupuesto ($)</Label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Input
                        type="number"
                        inputMode="numeric"
                        placeholder="Mínimo (ej. 180000)"
                        {...register('budget_min')}
                      />
                      {errors.budget_min && (
                        <p className="text-xs text-destructive">
                          {errors.budget_min.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Input
                        type="number"
                        inputMode="numeric"
                        placeholder="Máximo (ej. 320000)"
                        {...register('budget_max')}
                      />
                      {errors.budget_max && (
                        <p className="text-xs text-destructive">
                          {errors.budget_max.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label>Tipos de propiedad que busca</Label>
                  <div className="flex flex-wrap gap-2">
                    {PROPERTY_TYPE_OPTIONS.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => togglePropertyType(value)}
                        className={`min-h-11 rounded-xl border px-3.5 text-sm font-medium transition-colors ${
                          selectedPropertyTypes.includes(value)
                            ? 'border-ink bg-ink text-white'
                            : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="location-input">Pueblos o sectores preferidos</Label>
                  <div className="flex gap-2">
                    <Input
                      id="location-input"
                      placeholder="Ej. Guaynabo, San Juan, Caguas…"
                      value={locationInput}
                      onChange={(e) => setLocationInput(e.target.value)}
                      onKeyDown={handleLocationKeyDown}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={commitLocationInput}
                      disabled={!locationInput.trim()}
                    >
                      <Plus className="h-4 w-4" />
                      Agregar
                    </Button>
                  </div>
                  {locations.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {locations.map((loc) => (
                        <Badge
                          key={loc}
                          variant="secondary"
                          className="min-h-9 gap-1.5 px-3 text-sm"
                        >
                          {loc}
                          <button
                            type="button"
                            aria-label={`Quitar ${loc}`}
                            onClick={() => removeLocation(loc)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/10"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <Separator />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Cuartos</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        inputMode="numeric"
                        placeholder="Mín."
                        {...register('bedrooms_min')}
                      />
                      <span className="text-sm text-ink-subtle">a</span>
                      <Input
                        type="number"
                        inputMode="numeric"
                        placeholder="Máx."
                        {...register('bedrooms_max')}
                      />
                    </div>
                    {(errors.bedrooms_min || errors.bedrooms_max) && (
                      <p className="text-xs text-destructive">
                        {errors.bedrooms_min?.message || errors.bedrooms_max?.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label>Baños</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        placeholder="Mín."
                        {...register('bathrooms_min')}
                      />
                      <span className="text-sm text-ink-subtle">a</span>
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        placeholder="Máx."
                        {...register('bathrooms_max')}
                      />
                    </div>
                    {(errors.bathrooms_min || errors.bathrooms_max) && (
                      <p className="text-xs text-destructive">
                        {errors.bathrooms_min?.message || errors.bathrooms_max?.message}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}

            <Separator />

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notas privadas</Label>
              <Textarea
                id="notes"
                rows={3}
                placeholder="Detalles importantes, horarios disponibles, banco o precualificación…"
                {...register('notes')}
              />
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-hairline-soft bg-canvas px-3.5 py-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={emailOptOut}
                onChange={(e) => setValue('email_opt_out', e.target.checked)}
                className="h-5 w-5 rounded border-hairline accent-interaction"
              />
              <span>Este cliente prefiere no recibir correos grupales</span>
            </label>
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="outline" size="lg" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting
            ? 'Guardando…'
            : mode === 'create'
              ? 'Guardar cliente'
              : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  )
}
