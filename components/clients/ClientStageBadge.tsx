import type { ClientStage } from '@/types/client'
import { CLIENT_STAGE_LABELS } from '@/lib/constants/labels'

const stageStyles: Record<ClientStage, string> = {
  lead: 'bg-blue-50 text-blue-800 border-blue-200',
  contacted: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  showing: 'bg-amber-50 text-amber-900 border-amber-200',
  negotiation: 'bg-purple-50 text-purple-900 border-purple-200',
  closed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  lost: 'bg-hairline-soft text-ink-subtle border-hairline',
}

export default function ClientStageBadge({ stage }: { stage: ClientStage }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        stageStyles[stage] ?? stageStyles.lead
      }`}
    >
      {CLIENT_STAGE_LABELS[stage] ?? stage}
    </span>
  )
}
