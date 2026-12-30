'use client'

export const dynamic = 'force-dynamic'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toFriendlySpanishError } from '@/lib/errors'
import { toast } from 'sonner'
import { ArrowRight, Eye, EyeOff, MailCheck, AlertCircle } from 'lucide-react'

function LoginFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login'
  const authErrorParam = searchParams.get('error')

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showMagicOption, setShowMagicOption] = useState(false)
  const [magicSent, setMagicSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const supabase = createClient()

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) return
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) {
      setLoading(false)
      toast.error(toFriendlySpanishError(error))
      return
    }

    router.replace('/dashboard')
    router.refresh()
  }

  async function handleMagicLink() {
    if (!email.trim()) {
      toast.error('Escribe tu correo electrónico primero.')
      return
    }
    setLoading(true)

    const redirectOrigin =
      typeof window !== 'undefined'
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL ?? ''

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${redirectOrigin}/auth/callback`,
      },
    })

    setLoading(false)
    if (error) {
      toast.error(toFriendlySpanishError(error))
      return
    }
    setMagicSent(true)
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !password || !inviteCode.trim()) return
    setLoading(true)

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
          email: email.trim().toLowerCase(),
          password,
          inviteCode: inviteCode.trim(),
        }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        setLoading(false)
        toast.error(data.error ?? 'No se pudo crear la cuenta.')
        return
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })

      if (signInError) {
        setLoading(false)
        toast.success('Cuenta creada. Ya puedes entrar con tu correo y contraseña.')
        setMode('login')
        return
      }

      router.replace('/dashboard?welcome=1')
      router.refresh()
    } catch {
      setLoading(false)
      toast.error('Error de conexión. Intenta otra vez.')
    }
  }

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-[1.05fr_1fr]">
      <aside
        className="relative hidden lg:flex flex-col justify-between p-12 xl:p-16 overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, #1a0533 0%, #2d1b69 42%, #17171c 100%)',
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -left-24 h-[32rem] w-[32rem] rounded-full opacity-40 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(155,96,170,0.55) 0%, transparent 68%)',
          }}
        />

        <span className="relative font-mono text-[11px] uppercase tracking-[0.22em] text-white/60">
          Really CRM
        </span>

        <div className="relative max-w-md">
          <h2 className="text-4xl xl:text-5xl font-normal text-white leading-[1.08] tracking-[-0.03em]">
            Cada cliente y cada seguimiento en un solo lugar.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-white/70">
            Organiza tus compradores y vendedores, cruza propiedades disponibles y atiende tus
            pendientes del día sin complicarte.
          </p>
        </div>

        <div className="relative flex items-center gap-6 font-mono text-[11px] uppercase tracking-[0.16em] text-white/55">
          <span>Clientes</span>
          <span aria-hidden className="h-px w-6 bg-white/20" />
          <span>Propiedades</span>
          <span aria-hidden className="h-px w-6 bg-white/20" />
          <span>Seguimientos</span>
        </div>
      </aside>

      <main className="flex flex-col items-center justify-center bg-surface px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <span className="lg:hidden font-mono text-[11px] uppercase tracking-[0.22em] text-ink-subtle">
            Really CRM
          </span>

          {authErrorParam && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>
                Tu enlace de acceso expiró o se abrió en otro navegador. Entra con tu correo y
                contraseña o pide un enlace nuevo.
              </span>
            </div>
          )}

          {/* Mode switch */}
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setMagicSent(false)
              }}
              className={`min-h-11 rounded-lg text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-subtle hover:text-ink'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup')
                setMagicSent(false)
              }}
              className={`min-h-11 rounded-lg text-sm font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-subtle hover:text-ink'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {magicSent ? (
            <div role="status" aria-live="polite" className="mt-7">
              <span
                aria-hidden
                className="flex h-11 w-11 items-center justify-center rounded-full bg-hairline-soft text-ink"
              >
                <MailCheck className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <h1 className="mt-5 text-2xl font-normal text-ink tracking-[-0.02em]">
                Revisa tu correo
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-subtle">
                Enviamos un enlace de acceso a{' '}
                <span className="font-medium text-ink">{email}</span>. Ábrelo desde este mismo
                teléfono para entrar.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={handleMagicLink}
                >
                  Reenviar enlace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setMagicSent(false)}
                >
                  Volver a entrar con contraseña
                </Button>
              </div>
            </div>
          ) : mode === 'login' ? (
            <>
              <div className="mt-6">
                <h1 className="text-2xl font-normal text-ink tracking-[-0.02em] sm:text-3xl">
                  ¡Qué bueno verte!
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-subtle">
                  Entra con tu correo y contraseña para ver tus clientes de hoy.
                </p>
              </div>

              <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Correo electrónico</Label>
                  <Input
                    id="login-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="maria@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Contraseña</Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Tu contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading}
                      className="pr-12"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-0 top-0 flex h-11 w-11 md:h-9 items-center justify-center text-ink-subtle hover:text-ink"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={loading || !email.trim() || !password}
                  className="w-full bg-ink text-white hover:bg-interaction"
                >
                  {loading ? 'Entrando…' : 'Entrar a mi cuenta'}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>

              <div className="mt-5 border-t border-hairline-soft pt-4">
                {!showMagicOption ? (
                  <button
                    type="button"
                    onClick={() => setShowMagicOption(true)}
                    className="min-h-11 w-full text-center text-sm text-ink-subtle underline underline-offset-4 hover:text-interaction"
                  >
                    ¿Olvidaste la contraseña? Entra con enlace por correo
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs leading-relaxed text-ink-subtle">
                      Escribe tu correo arriba y te enviaremos un enlace directo para entrar sin
                      contraseña.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={loading || !email.trim()}
                      onClick={handleMagicLink}
                    >
                      Enviar enlace a mi correo
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="mt-6">
                <h1 className="text-2xl font-normal text-ink tracking-[-0.02em] sm:text-3xl">
                  Crea tu cuenta
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-subtle">
                  Usa el código de invitación que te compartió tu equipo.
                </p>
              </div>

              <form onSubmit={handleSignup} className="mt-6 space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-name">Tu nombre completo *</Label>
                  <Input
                    id="signup-name"
                    autoComplete="name"
                    placeholder="Ej. María González"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-phone">Teléfono (opcional)</Label>
                  <Input
                    id="signup-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="787-555-0101"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-email">Correo electrónico *</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="maria@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">Crea una contraseña (mín. 8 caracteres) *</Label>
                  <div className="relative">
                    <Input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      required
                      disabled={loading}
                      className="pr-12"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-0 top-0 flex h-11 w-11 md:h-9 items-center justify-center text-ink-subtle hover:text-ink"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-invite">Código de invitación *</Label>
                  <Input
                    id="signup-invite"
                    placeholder="Escribe el código que recibiste"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={loading || !name.trim() || !email.trim() || password.length < 8 || !inviteCode.trim()}
                  className="mt-1 w-full bg-ink text-white hover:bg-interaction"
                >
                  {loading ? 'Creando cuenta…' : 'Crear mi cuenta'}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-surface text-sm text-ink-subtle">
          Cargando…
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  )
}
