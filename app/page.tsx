import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/supabase/auth'
import { ArrowRight, Building2, CalendarCheck2, Users } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const user = await getCurrentUser()
  if (user) {
    redirect('/dashboard')
  }

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      <header className="border-b border-hairline bg-surface px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.16em] text-ink">
            <span aria-hidden className="h-2 w-2 rounded-full bg-ink" />
            Really CRM
          </span>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"
          >
            Entrar
          </Link>
        </div>
      </header>

      <main className="flex-1 px-5 py-10 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-subtle">
              Hecho para corredoras en Puerto Rico
            </p>
            <h1 className="mt-3 text-3xl font-normal leading-[1.12] tracking-[-0.025em] text-ink sm:text-5xl">
              Todos tus clientes, propiedades y seguimientos en tu teléfono.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-subtle sm:text-lg">
              Guarda compradores o vendedores en segundos, mira a quién llamar hoy y cruza cada
              propiedad nueva con tus clientes interesados.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink px-6 text-base font-medium text-white transition-colors hover:bg-interaction"
              >
                Entrar a mi cuenta
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?mode=signup"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-hairline bg-surface px-6 text-base font-medium text-ink transition-colors hover:bg-hairline-soft"
              >
                Crear cuenta con invitación
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-hairline-soft text-ink">
                <CalendarCheck2 className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-medium text-ink">Agenda clara de hoy</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-subtle">
                Mira al abrir la app qué llamadas tienes hoy o atrasadas, con botón directo a WhatsApp.
              </p>
            </div>

            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-hairline-soft text-ink">
                <Users className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-medium text-ink">Clientes en segundos</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-subtle">
                Anota nombre, teléfono y presupuesto entre citas sin formularios largos ni complicados.
              </p>
            </div>

            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-hairline-soft text-ink">
                <Building2 className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-medium text-ink">Cruce con compradores</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-subtle">
                Pega un mensaje o enlace de una propiedad y descubre al instante qué clientes califican.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
