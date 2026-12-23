import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Bell, Building2, Home, Users } from 'lucide-react'

interface StatsCardsProps {
  totalClients: number
  activeBuyers: number
  totalProperties: number
  overdueFollowUps: number
}

export default function StatsCards({
  totalClients,
  activeBuyers,
  totalProperties,
  overdueFollowUps,
}: StatsCardsProps) {
  const stats = [
    {
      href: '/follow-ups',
      label: 'Atrasados',
      value: overdueFollowUps,
      icon: Bell,
      alert: overdueFollowUps > 0,
      hint: overdueFollowUps > 0 ? 'Requiere atención hoy' : 'Al día',
    },
    {
      href: '/clients',
      label: 'Clientes',
      value: totalClients,
      icon: Users,
      alert: false,
      hint: 'Ver cartera',
    },
    {
      href: '/clients?type=buyer',
      label: 'Compradores',
      value: activeBuyers,
      icon: Home,
      alert: false,
      hint: 'Activos buscando',
    },
    {
      href: '/properties',
      label: 'Propiedades',
      value: totalProperties,
      icon: Building2,
      alert: false,
      hint: 'Disponibles',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {stats.map(({ href, label, value, icon: Icon, alert, hint }) => (
        <Link key={label} href={href} className="block rounded-xl focus-visible:outline-none">
          <Card
            className={`ring-hairline transition-shadow duration-200 hover:shadow-hairline ${
              alert ? 'border-red-300 bg-red-50/60' : ''
            }`}
          >
            <CardContent className="px-4 py-3 sm:px-5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-mono text-[11px] uppercase leading-tight tracking-[0.12em] text-ink-subtle">
                  {label}
                </p>
                <Icon
                  className={
                    alert ? 'h-4 w-4 shrink-0 text-red-700' : 'h-4 w-4 shrink-0 text-ink-muted'
                  }
                  strokeWidth={1.75}
                  aria-hidden
                />
              </div>
              <p
                data-numeric
                className="mt-2.5 text-3xl font-normal leading-none tracking-[-0.02em] text-ink"
              >
                {value}
              </p>
              <p className={`mt-1.5 text-xs ${alert ? 'font-medium text-red-800' : 'text-ink-subtle'}`}>
                {hint}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  )
}
