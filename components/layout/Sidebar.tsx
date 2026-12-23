'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  Building2,
  CalendarCheck2,
  Home,
  KanbanSquare,
  Mail,
  UserRound,
  Users,
} from 'lucide-react'

const mainNavItems = [
  { href: '/dashboard', label: 'Hoy', icon: Home },
  { href: '/clients', label: 'Clientes', icon: Users },
  { href: '/properties', label: 'Propiedades', icon: Building2 },
  { href: '/follow-ups', label: 'Seguimientos', icon: CalendarCheck2 },
]

const secondaryNavItems = [
  { href: '/pipeline', label: 'Proceso de venta', icon: KanbanSquare },
  { href: '/templates', label: 'Mensajes guardados', icon: Mail },
  { href: '/profile', label: 'Mi perfil', icon: UserRound },
]

export default function Sidebar() {
  const pathname = usePathname()

  const renderLink = (item: (typeof mainNavItems)[number]) => {
    const { href, label, icon: Icon } = item
    const active = pathname === href || pathname.startsWith(href + '/')
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex min-h-10 items-center gap-3 rounded-lg py-2 pl-3 pr-3 text-sm transition-colors duration-150',
          active
            ? 'bg-hairline-soft font-medium text-ink'
            : 'text-ink-subtle hover:bg-hairline-soft/70 hover:text-ink'
        )}
      >
        <span
          aria-hidden
          className={cn(
            'absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-ink transition-opacity duration-150',
            active ? 'opacity-100' : 'opacity-0'
          )}
        />
        <Icon
          className={cn(
            'h-4 w-4 shrink-0 transition-colors duration-150',
            active ? 'text-ink' : 'text-ink-muted group-hover:text-ink'
          )}
          strokeWidth={1.75}
        />
        {label}
      </Link>
    )
  }

  return (
    <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-hairline bg-surface py-6 md:flex">
      <div className="px-5 pb-7">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-sm font-mono text-[13px] font-medium uppercase tracking-[0.14em] text-ink"
        >
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ink" />
          Really CRM
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 px-3" aria-label="Navegación principal">
        {mainNavItems.map(renderLink)}

        <div className="my-4 border-t border-hairline-soft pt-4">
          <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            Más opciones
          </p>
          <div className="space-y-0.5">{secondaryNavItems.map(renderLink)}</div>
        </div>
      </nav>
    </aside>
  )
}
