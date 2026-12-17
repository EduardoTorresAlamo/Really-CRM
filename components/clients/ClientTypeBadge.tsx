import type { ClientType } from '@/types/client'
import { CLIENT_TYPE_LABELS } from '@/lib/constants/labels'

export default function ClientTypeBadge({ type }: { type: ClientType }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        type === 'buyer'
          ? 'bg-hairline-soft text-ink'
          : 'border border-hairline bg-surface text-ink-subtle'
      }`}
    >
      {CLIENT_TYPE_LABELS[type] ?? type}
    </span>
  )
}
