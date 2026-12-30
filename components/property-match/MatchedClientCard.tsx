import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import {
  buildPropertyMatchWhatsAppMessage,
  getTelUrl,
  getWhatsAppUrl,
} from '@/lib/contact'
import { cn } from '@/lib/utils'
import { ArrowRight, MessageCircle, Phone } from 'lucide-react'
import type { MatchResult, ParsedProperty } from '@/types/propertyMatch'

const scoreConfig = {
  high: { label: 'Excelente opción', className: 'bg-ink text-white' },
  medium: { label: 'Buena opción', className: 'bg-hairline-soft text-ink' },
  low: {
    label: 'Posible opción',
    className: 'border border-hairline bg-surface text-ink-subtle',
  },
}

interface MatchedClientCardProps {
  match: MatchResult
  rank: number
  property?: ParsedProperty
}

export default function MatchedClientCard({
  match,
  rank,
  property,
}: MatchedClientCardProps) {
  const { label, className } = scoreConfig[match.matchScore]
  const suggestedMsg =
    match.talkingPoint ||
    (property
      ? buildPropertyMatchWhatsAppMessage(match.clientName, property)
      : `¡Hola ${match.clientName.split(' ')[0]}! Tengo una propiedad que te puede interesar.`)

  const waUrl = getWhatsAppUrl(match.clientPhone, suggestedMsg)
  const telUrl = getTelUrl(match.clientPhone)

  return (
    <Card className="ring-hairline transition-shadow duration-200 hover:shadow-hairline">
      <CardContent className="space-y-3 px-4 py-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              data-numeric
              aria-hidden
              className="mt-0.5 w-5 shrink-0 font-mono text-xs text-ink-subtle"
            >
              #{rank}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/clients/${match.clientId}`}
                  className="text-base font-medium text-ink hover:underline"
                >
                  {match.clientName}
                </Link>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                    className
                  )}
                >
                  {label}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                {match.explanation}
              </p>
              {match.talkingPoint && (
                <p className="mt-1.5 rounded-lg bg-canvas px-2.5 py-1.5 text-xs text-ink-subtle">
                  Sugerencia: {match.talkingPoint}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          )}
          {telUrl && (
            <a
              href={telUrl}
              className="inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3.5 text-sm font-medium text-ink hover:bg-hairline-soft"
            >
              <Phone className="h-4 w-4" />
              Llamar
            </a>
          )}
          <Link
            href={`/clients/${match.clientId}`}
            className="inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3.5 text-sm font-medium text-ink hover:bg-hairline-soft"
          >
            Ver cliente
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
