'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { updateProfileAction } from '@/app/actions/profile'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import AvatarUpload from './AvatarUpload'
import { toast } from 'sonner'
import { ArrowRight, Bell, KanbanSquare, Mail } from 'lucide-react'
import type { Profile } from '@/types/profile'

const schema = z.object({
  name: z.string().trim().min(1, 'Tu nombre es obligatorio.'),
  phone: z.string().optional(),
  license_number: z.string().optional(),
  bio: z.string().optional(),
  daily_reminder_enabled: z.boolean(),
})

type FormValues = z.infer<typeof schema>

interface ProfileFormProps {
  profile: Profile | null
  userId: string
  authEmail: string
}

export default function ProfileForm({ profile, userId, authEmail }: ProfileFormProps) {
  const router = useRouter()
  const [photoUrl, setPhotoUrl] = useState(profile?.photo_url ?? null)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: profile?.name ?? '',
      phone: profile?.phone ?? '',
      license_number: profile?.license_number ?? '',
      bio: profile?.bio ?? '',
      daily_reminder_enabled: profile?.daily_reminder_enabled ?? false,
    },
  })

  const dailyReminderEnabled =
    useWatch({ control, name: 'daily_reminder_enabled' }) ?? false

  async function onSubmit(values: FormValues) {
    const res = await updateProfileAction({
      name: values.name,
      phone: values.phone || null,
      license_number: values.license_number || null,
      bio: values.bio || null,
      daily_reminder_enabled: values.daily_reminder_enabled,
    })

    if (!res.ok) {
      toast.error(res.error)
      return
    }
    toast.success('Perfil guardado')
    router.refresh()
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <Card className="ring-hairline">
          <CardHeader>
            <CardTitle className="text-base font-medium text-ink">Tu foto</CardTitle>
          </CardHeader>
          <CardContent>
            <AvatarUpload
              userId={userId}
              currentUrl={photoUrl}
              name={profile?.name ?? ''}
              onUpload={(url) => {
                setPhotoUrl(url)
                router.refresh()
              }}
            />
          </CardContent>
        </Card>

        <Card className="ring-hairline">
          <CardHeader>
            <CardTitle className="text-base font-medium text-ink">Datos personales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Nombre completo *</Label>
                <Input
                  id="name"
                  autoComplete="name"
                  placeholder="Ej. María González"
                  {...register('name')}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-email">Correo de acceso</Label>
                <Input
                  id="auth-email"
                  type="email"
                  value={authEmail}
                  readOnly
                  disabled
                  className="bg-muted/60 text-ink-subtle"
                />
                <p className="text-xs text-ink-subtle">
                  Vinculado a tu cuenta de entrada (no editable).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="phone">Teléfono</Label>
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
                <Label htmlFor="license_number">Número de licencia (opcional)</Label>
                <Input
                  id="license_number"
                  placeholder="Ej. C-12345"
                  {...register('license_number')}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <Label htmlFor="bio">Sobre ti (opcional)</Label>
              <Textarea
                id="bio"
                rows={3}
                placeholder="Ej. Especialista en área metro, Guaynabo y San Juan…"
                {...register('bio')}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="ring-hairline">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-medium text-ink">
              <Bell className="h-4 w-4 text-ink-subtle" />
              Recordatorios por correo
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-hairline-soft bg-canvas p-3.5">
              <input
                type="checkbox"
                checked={dailyReminderEnabled}
                onChange={(e) => setValue('daily_reminder_enabled', e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-hairline accent-interaction"
              />
              <div>
                <p className="text-sm font-medium text-ink">
                  Recibir resumen diario a las 9:00 AM en mi correo
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-subtle">
                  Si lo activas, te enviamos un solo correo por la mañana a{' '}
                  <strong>{authEmail}</strong> con tus seguimientos pendientes de hoy. Nunca se
                  envían correos automáticos a tus clientes.
                </p>
              </div>
            </label>
          </CardContent>
        </Card>

        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </form>

      {/* Secondary tools */}
      <Card className="ring-hairline">
        <CardHeader>
          <CardTitle className="text-base font-medium text-ink">
            Herramientas adicionales
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-hairline-soft pt-0">
          <Link
            href="/templates"
            className="flex min-h-14 items-center justify-between gap-3 py-3 text-sm font-medium text-ink hover:text-interaction"
          >
            <span className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-ink-subtle" />
              Mensajes guardados para correos
            </span>
            <ArrowRight className="h-4 w-4 text-ink-muted" />
          </Link>
          <Link
            href="/pipeline"
            className="flex min-h-14 items-center justify-between gap-3 py-3 text-sm font-medium text-ink hover:text-interaction"
          >
            <span className="flex items-center gap-2.5">
              <KanbanSquare className="h-4 w-4 text-ink-subtle" />
              Ver tablero de proceso de venta
            </span>
            <ArrowRight className="h-4 w-4 text-ink-muted" />
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
