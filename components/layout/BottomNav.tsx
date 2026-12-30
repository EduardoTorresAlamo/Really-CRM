'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Building2, CalendarCheck2, Home, Users } from 'lucide-react'

const mobileTabs = [
  { href: '/dashboard', label: 'Hoy', icon: Home },
  { href: '/clients', label: 'Clientes', icon: Users },
  { href: '/properties', label: 'Propiedades', icon: Building2 },
  { href: '/follow-ups', label: 'Seguimientos', icon: CalendarCheck2 },
]

/**
 * Fixed mobile thumb navigation bar with 4 plain-Spanish core destinations.
 * Keeps every touch target comfortably above 44px on 375px screens.
 */
export default function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Navegación rápida"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/95 backdrop-blur-lg supports-[not(backdrop-filter:blur(0))]:bg-surface md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4">
        {mobileTabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/')
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors',
                active ? 'text-ink' : 'text-ink-subtle hover:text-ink'
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                  active ? 'bg-ink text-white' : 'bg-transparent'
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2 : 1.75} />
              </span>
              <span className="truncate">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
