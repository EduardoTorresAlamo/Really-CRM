import { createHash, timingSafeEqual } from 'crypto'

/**
 * Verifies a user-supplied invitation code against REALTOR_INVITE_CODE (comma-separated allowed codes)
 * using constant-time SHA-256 digest comparison so timing cannot leak code length or contents.
 */
export function verifyInviteCode(
  inputCode: string,
  configuredCodesRaw: string | undefined = process.env.REALTOR_INVITE_CODE
): boolean {
  const normalizedInput = inputCode.trim().toLowerCase()
  if (!normalizedInput || !configuredCodesRaw) return false

  const candidates = configuredCodesRaw
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean)

  if (candidates.length === 0) return false

  const inputDigest = createHash('sha256').update(normalizedInput).digest()
  let matched = false

  for (const candidate of candidates) {
    const candidateDigest = createHash('sha256').update(candidate).digest()
    if (timingSafeEqual(inputDigest, candidateDigest)) {
      matched = true
    }
  }

  return matched
}

/**
 * Sanitizes an auth redirect `next` path so it stays strictly same-origin relative.
 * Rejects protocol-relative URLs (//evil.com), backslash tricks (/\evil.com), and control chars.
 */
export function sanitizeRedirectNext(rawNext: string | null | undefined, origin: string): string {
  if (!rawNext || typeof rawNext !== 'string') return '/dashboard'
  const trimmed = rawNext.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/dashboard'
  }
  if (/[\r\n\t\0\\]/.test(trimmed)) {
    return '/dashboard'
  }
  try {
    const resolved = new URL(trimmed, origin)
    if (resolved.origin !== new URL(origin).origin) {
      return '/dashboard'
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return '/dashboard'
  }
}
