import { describe, expect, it } from 'vitest'
import { sanitizeRedirectNext, verifyInviteCode } from '@/lib/security/authUtils'

describe('Invitation code & auth redirect security', () => {
  it('verifies invitation codes case-insensitively and fails closed when unconfigured', () => {
    expect(verifyInviteCode('PR-MAMA-2026', 'pr-mama-2026, pr-equipo-2026')).toBe(true)
    expect(verifyInviteCode(' pr-equipo-2026 ', 'pr-mama-2026, pr-equipo-2026')).toBe(true)
    expect(verifyInviteCode('wrong-code', 'pr-mama-2026')).toBe(false)
    expect(verifyInviteCode('anything', '')).toBe(false)
    expect(verifyInviteCode('', 'pr-mama-2026')).toBe(false)
  })

  it('prevents open redirects on auth callback next parameter', () => {
    const origin = 'https://really-crm.vercel.app'
    expect(sanitizeRedirectNext('/dashboard', origin)).toBe('/dashboard')
    expect(sanitizeRedirectNext('/clients/123?tab=followups', origin)).toBe('/clients/123?tab=followups')
    expect(sanitizeRedirectNext('//evil.com', origin)).toBe('/dashboard')
    expect(sanitizeRedirectNext('/\\evil.com', origin)).toBe('/dashboard')
    expect(sanitizeRedirectNext('https://evil.com/phish', origin)).toBe('/dashboard')
    expect(sanitizeRedirectNext('/dashboard\r\nLocation: evil', origin)).toBe('/dashboard')
  })
})
