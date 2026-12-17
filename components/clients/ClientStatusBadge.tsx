import type { ClientStatus } from '@/types/client'
import { CLIENT_STATUS_LABELS } from '@/lib/constants/labels'

const config: Record<ClientStatus, string> = {
  active: 'bg-ink text-white',
  inactive: 'bg-hairline-soft text-ink-subtle',
  closed: 'border border-hairline bg-surface text-ink-subtle',
}

export default function ClientStatusBadge({ status }: { status: ClientStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        config[status] ?? config.active
      }`}
    >
      {CLIENT_STATUS_LABELS[status] ?? status}
    </span>
  )
}
