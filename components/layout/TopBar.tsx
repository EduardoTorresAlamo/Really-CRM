'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Profile } from '@/types/profile'
import {
  Building2,
  CalendarPlus,
  ChevronDown,
  LogOut,
  Mail,
  Menu,
  Plus,
  UserPlus,
  UserRound,
} from 'lucide-react'
import MobileNav from './MobileNav'

interface TopBarProps {
  profile: Profile | null
}

function getMobileSectionTitle(pathname: string): string {
  if (pathname.startsWith('/clients/new')) return 'Nuevo cliente'
  if (pathname.startsWith('/clients')) return 'Clientes'
  if (pathname.startsWith('/properties')) return 'Propiedades'
  if (pathname.startsWith('/follow-ups')) return 'Seguimientos'
  if (pathname.startsWith('/pipeline')) return 'Proceso de venta'
  if (pathname.startsWith('/templates')) return 'Mensajes guardados'
  if (pathname.startsWith('/profile')) return 'Mi perfil'
  return 'Hoy'
}

export default function TopBar({ profile }: TopBarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [mobileOpen, setMobileOpen] = useState(false)

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  const initials = profile?.name
    ? profile.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'YO'

  const sectionTitle = getMobileSectionTitle(pathname)

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-hairline bg-surface/90 px-3 backdrop-blur-xl backdrop-saturate-150 supports-[not(backdrop-filter:blur(0))]:bg-surface md:px-8">
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            aria-label="Abrir menú completo"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-hairline-soft hover:text-ink"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <span className="truncate text-base font-medium text-ink">{sectionTitle}</span>
        </div>

        <div className="hidden md:block flex-1" />

        <div className="flex items-center gap-1.5">
          {/* Quick "+" menu accessible from anywhere */}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Agregar rápido"
              className="flex h-11 w-11 md:h-9 md:w-auto md:px-3 items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span className="hidden md:inline">Nuevo</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem render={<Link href="/clients/new" />}>
                <UserPlus className="h-4 w-4" />
                Nuevo cliente
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/properties?new=1" />}>
                <Building2 className="h-4 w-4" />
                Nueva propiedad
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/follow-ups?new=1" />}>
                <CalendarPlus className="h-4 w-4" />
                Nuevo seguimiento
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Menú de cuenta"
              className="group flex min-h-11 md:min-h-9 items-center gap-2 rounded-lg px-2 py-1 outline-none transition-colors duration-150 hover:bg-hairline-soft"
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={profile?.photo_url ?? undefined} alt="" />
                <AvatarFallback className="bg-hairline-soft text-xs font-medium text-ink">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-[12rem] truncate text-sm font-medium text-ink sm:block">
                {profile?.name ?? 'Mi cuenta'}
              </span>
              <ChevronDown
                className="hidden h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ease-fluid group-aria-expanded:rotate-180 sm:block"
                strokeWidth={2}
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2.5 py-2">
                <p className="truncate text-sm font-medium text-ink">
                  {profile?.name ?? 'Mi cuenta'}
                </p>
                {profile?.email && (
                  <p className="truncate text-xs text-ink-subtle">{profile.email}</p>
                )}
              </div>
              <div className="my-1 h-px bg-hairline-soft" />
              <DropdownMenuItem render={<Link href="/profile" />}>
                <UserRound className="h-4 w-4" strokeWidth={1.75} />
                Mi perfil y ajustes
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/templates" />}>
                <Mail className="h-4 w-4" strokeWidth={1.75} />
                Mensajes guardados
              </DropdownMenuItem>
              <div className="my-1 h-px bg-hairline-soft" />
              <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Cerrar sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  )
}
