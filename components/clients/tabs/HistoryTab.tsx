import { formatDateTimePR } from '@/lib/timezone'
import type { ClientHistory } from '@/types/clientHistory'

interface HistoryTabProps {
  history: ClientHistory[]
}

export default function HistoryTab({ history }: HistoryTabProps) {
  if (history.length === 0) {
    return (
      <div className="rounded-2xl border border-hairline bg-surface py-12 text-center">
        <p className="text-sm text-ink-subtle">
          Todavía no hay actividad registrada para este cliente.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4 sm:p-5">
      {history.map((event, idx) => (
        <div key={event.id} className="flex gap-4 py-3">
          <div className="flex flex-col items-center">
            <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-ink" />
            {idx < history.length - 1 && (
              <div className="mt-1 w-px flex-1 bg-hairline-soft" />
            )}
          </div>
          <div className="min-w-0 pb-2">
            <p className="text-sm font-medium text-ink">{event.description}</p>
            <p className="mt-0.5 text-xs text-ink-subtle">
              {formatDateTimePR(event.created_at)}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
