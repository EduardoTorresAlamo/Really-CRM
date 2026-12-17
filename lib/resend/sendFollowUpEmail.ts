import {
  escapeHtml,
  getResendClient,
  getResendFromEmail,
  sanitizeEmailHeader,
} from '@/lib/resend/sendClientEmail'

export interface FollowUpEmailParams {
  to: string
  realtorName: string
  clientName: string
  followUpDate: string
  notes: string | null
  clientUrl: string
}

/** Sends a single follow-up reminder email to the realtor (never to the client). */
export async function sendFollowUpEmail({
  to,
  realtorName,
  clientName,
  followUpDate,
  notes,
  clientUrl,
}: FollowUpEmailParams) {
  const resend = getResendClient()
  const from = getResendFromEmail()

  const safeRealtorName = escapeHtml(realtorName)
  const safeClientName = escapeHtml(clientName)
  const safeDate = escapeHtml(followUpDate)
  const safeNotes = notes ? escapeHtml(notes).replace(/\n/g, '<br />') : null
  const safeClientUrl = escapeHtml(clientUrl)

  const { error } = await resend.emails.send({
    from,
    to: sanitizeEmailHeader(to),
    subject: sanitizeEmailHeader(`Recordatorio de seguimiento: ${clientName}`),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #111827; line-height: 1.55;">
        <h2 style="margin: 0 0 12px; color: #111827;">Recordatorio de seguimiento</h2>
        <p style="margin: 0 0 12px;">Hola ${safeRealtorName},</p>
        <p style="margin: 0 0 12px;">Tienes un seguimiento pendiente con <strong>${safeClientName}</strong> para el <strong>${safeDate}</strong>.</p>
        ${safeNotes ? `<p style="margin: 0 0 16px;"><strong>Nota:</strong> ${safeNotes}</p>` : ''}
        <p style="margin: 20px 0;">
          <a href="${safeClientUrl}" style="display: inline-block; background: #111827; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 500;">
            Ver cliente
          </a>
        </p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
        <p style="font-size: 12px; color: #6b7280; margin: 0;">Really CRM · Este recordatorio se envía solo a tu correo.</p>
      </div>
    `,
  })

  if (error) throw new Error(error.message)
}

export interface DigestFollowUpItem {
  clientName: string
  scheduledDateLabel: string
  isOverdue: boolean
  notes: string | null
  clientUrl: string
}

export interface DailyDigestParams {
  to: string
  realtorName: string
  todayLabel: string
  items: DigestFollowUpItem[]
  appUrl: string
}

export function buildDailyDigestPayload(params: DailyDigestParams) {
  const from = getResendFromEmail()
  const safeRealtorName = escapeHtml(params.realtorName)
  const safeToday = escapeHtml(params.todayLabel)
  const safeFollowUpsUrl = escapeHtml(`${params.appUrl}/follow-ups`)

  const rowsHtml = params.items
    .map((item) => {
      const badge = item.isOverdue
        ? '<span style="display:inline-block;background:#fee2e2;color:#991b1b;font-size:11px;padding:2px 8px;border-radius:999px;font-weight:600;">Atrasado</span>'
        : '<span style="display:inline-block;background:#dbeafe;color:#1e40af;font-size:11px;padding:2px 8px;border-radius:999px;font-weight:600;">Hoy</span>'
      const safeName = escapeHtml(item.clientName)
      const safeDate = escapeHtml(item.scheduledDateLabel)
      const safeNote = item.notes ? escapeHtml(item.notes).replace(/\n/g, '<br />') : ''
      const safeLink = escapeHtml(item.clientUrl)

      return `
        <div style="border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px; margin-bottom: 10px;">
          <div style="margin-bottom: 6px;">
            ${badge}
            <strong style="margin-left: 8px; color: #111827;">${safeName}</strong>
            <span style="color: #6b7280; font-size: 13px;"> · ${safeDate}</span>
          </div>
          ${safeNote ? `<p style="margin: 6px 0 10px; color: #374151; font-size: 14px;">${safeNote}</p>` : ''}
          <a href="${safeLink}" style="color: #1863dc; font-size: 13px; text-decoration: none; font-weight: 500;">Abrir cliente &rarr;</a>
        </div>
      `
    })
    .join('')

  return {
    from,
    to: sanitizeEmailHeader(params.to),
    subject: sanitizeEmailHeader(
      `Tus seguimientos de hoy (${params.items.length}) — ${params.todayLabel}`
    ),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #111827; line-height: 1.5;">
        <h2 style="margin: 0 0 6px; color: #111827;">Buenos días, ${safeRealtorName}</h2>
        <p style="margin: 0 0 20px; color: #4b5563; font-size: 14px;">
          Resumen de tus ${params.items.length} seguimiento${params.items.length === 1 ? '' : 's'} pendiente${params.items.length === 1 ? '' : 's'} al ${safeToday}:
        </p>
        ${rowsHtml}
        <p style="margin: 22px 0;">
          <a href="${safeFollowUpsUrl}" style="display: inline-block; background: #111827; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 500;">
            Ver todos mis seguimientos
          </a>
        </p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
        <p style="font-size: 12px; color: #6b7280; margin: 0;">
          Really CRM · Puedes desactivar este resumen diario en cualquier momento desde Mi Perfil.
        </p>
      </div>
    `,
  }
}

/** Sends grouped daily digest emails in batches via Resend. */
export async function sendDailyDigestsBatch(digests: DailyDigestParams[]) {
  if (digests.length === 0) return { succeededIndices: [] as number[], failedIndices: [] as number[] }
  const resend = getResendClient()
  const succeededIndices: number[] = []
  const failedIndices: number[] = []

  for (let offset = 0; offset < digests.length; offset += 100) {
    const chunk = digests.slice(offset, offset + 100)
    const payloads = chunk.map(buildDailyDigestPayload)
    try {
      const { data, error } = await resend.batch.send(payloads)
      if (error || !data) {
        chunk.forEach((_, idx) => failedIndices.push(offset + idx))
      } else {
        chunk.forEach((_, idx) => succeededIndices.push(offset + idx))
      }
    } catch {
      chunk.forEach((_, idx) => failedIndices.push(offset + idx))
    }
  }

  return { succeededIndices, failedIndices }
}
