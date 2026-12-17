import type { DocStatus } from '@/types/document'
import { DOC_STATUS_LABELS } from '@/lib/constants/labels'

const config: Record<DocStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-200',
  received: 'bg-blue-100 text-blue-900 border-blue-200',
  verified: 'bg-emerald-100 text-emerald-900 border-emerald-200',
}

export default function DocumentStatusBadge({ status }: { status: DocStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        config[status] ?? config.pending
      }`}
    >
      {DOC_STATUS_LABELS[status] ?? status}
    </span>
  )
}
