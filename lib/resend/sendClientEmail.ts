import { Resend } from 'resend'

let cachedResend: Resend | null = null

export function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured')
  }
  if (!cachedResend) {
    cachedResend = new Resend(apiKey)
  }
  return cachedResend
}

export function getResendFromEmail(): string {
  const from = process.env.RESEND_FROM_EMAIL?.trim()
  if (!from) {
    throw new Error('RESEND_FROM_EMAIL is not configured')
  }
  return from
}

export function isEmailServiceConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim())
}

/** Escapes HTML markup in user-provided text before inserting into email templates. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Strips CR/LF characters to prevent header injection in subject, sender display name, or reply-to. */
export function sanitizeEmailHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim()
}

export interface ClientEmailParams {
  to: string
  subject: string
  body: string
  realtorName: string
  realtorEmail?: string | null
}

function buildClientEmailHtml(body: string, realtorName: string): string {
  const safeBody = escapeHtml(body).replace(/\n/g, '<br />')
  const safeRealtorName = escapeHtml(realtorName)
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #111827; line-height: 1.55;">
      <p style="margin: 0 0 16px;">${safeBody}</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
      <p style="font-size: 12px; color: #6b7280; margin: 0;">Enviado por ${safeRealtorName} · Really CRM</p>
    </div>
  `
}

function formatFromHeader(realtorName: string, baseFromEmail: string): string {
  const cleanName = sanitizeEmailHeader(realtorName).replace(/[<>"]/g, '')
  if (!cleanName) return baseFromEmail
  // If baseFromEmail already contains Display <email>, extract the raw email
  const bracketMatch = baseFromEmail.match(/<([^>]+)>/)
  const addr = bracketMatch ? bracketMatch[1] : baseFromEmail
  return `${cleanName} vía Really CRM <${addr}>`
}

/** Sends a single email to a client with proper replyTo and sanitized headers. */
export async function sendClientEmail({
  to,
  subject,
  body,
  realtorName,
  realtorEmail,
}: ClientEmailParams) {
  const resend = getResendClient()
  const baseFrom = getResendFromEmail()
  const replyTo = realtorEmail ? sanitizeEmailHeader(realtorEmail) : undefined

  const { error } = await resend.emails.send({
    from: formatFromHeader(realtorName, baseFrom),
    to: sanitizeEmailHeader(to),
    ...(replyTo ? { replyTo } : {}),
    subject: sanitizeEmailHeader(subject),
    html: buildClientEmailHtml(body, realtorName),
  })

  if (error) throw new Error(error.message)
}

export interface BatchSendResult {
  succeededIndices: number[]
  failedIndices: number[]
}

/**
 * Sends up to 100 client emails per chunk via `resend.batch.send()`, avoiding Vercel timeouts
 * and Resend per-second throttling.
 */
export async function sendClientEmailsBatch(
  items: ClientEmailParams[]
): Promise<BatchSendResult> {
  if (items.length === 0) return { succeededIndices: [], failedIndices: [] }
  const resend = getResendClient()
  const baseFrom = getResendFromEmail()

  const succeededIndices: number[] = []
  const failedIndices: number[] = []

  for (let offset = 0; offset < items.length; offset += 100) {
    const chunk = items.slice(offset, offset + 100)
    const payloads = chunk.map((item) => {
      const replyTo = item.realtorEmail ? sanitizeEmailHeader(item.realtorEmail) : undefined
      return {
        from: formatFromHeader(item.realtorName, baseFrom),
        to: sanitizeEmailHeader(item.to),
        ...(replyTo ? { replyTo } : {}),
        subject: sanitizeEmailHeader(item.subject),
        html: buildClientEmailHtml(item.body, item.realtorName),
      }
    })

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
