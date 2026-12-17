'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  Building2,
  CalendarCheck2,
  Home,
  KanbanSquare,
  Mail,
  UserRound,
  Users,
} from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Hoy', icon: Home },
  { href: '/clients', label: 'Clientes', icon: Users },
  { href: '/properties', label: 'Propiedades', icon: Building2 },
  { href: '/follow-ups', label: 'Seguimientos', icon: CalendarCheck2 },
  { href: '/pipeline', label: 'Proceso de venta', icon: KanbanSquare },
  { href: '/templates', label: 'Mensajes guardados', icon: Mail },
  { href: '/profile', label: 'Mi perfil y ajustes', icon: UserRound },
]

interface MobileNavProps {
  open: boolean
  onClose: () => void
}

export default function MobileNav({ open, onClose }: MobileNavProps) {
  const pathname = usePathname()

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="left" className="w-72 bg-surface p-0">
        <SheetHeader className="border-b border-hairline-soft px-5 py-5">
          <SheetTitle className="text-left font-mono text-[13px] font-medium uppercase tracking-[0.14em] text-ink">
            Really CRM
          </SheetTitle>
        </SheetHeader>
        <nav className="space-y-1 px-3 py-4" aria-label="Menú completo">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/')
            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-150',
                  active
                    ? 'bg-hairline-soft font-medium text-ink'
                    : 'text-ink-subtle active:bg-hairline-soft/70'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    active ? 'text-ink' : 'text-ink-muted'
                  )}
                  strokeWidth={1.75}
                />
                {label}
              </Link>
            )
          })}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
