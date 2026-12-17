import { describe, expect, it } from 'vitest'
import { addDaysToDateString, formatDateTimePR, getTodayInPR } from '@/lib/timezone'
import { applyTemplate, usesPropertyAddressToken } from '@/lib/email/templates'
import { escapeHtml, sanitizeEmailHeader } from '@/lib/resend/sendClientEmail'
import { normalizePRPhone, getWhatsAppUrl, getTelUrl } from '@/lib/contact'
import { clientInputSchema } from '@/lib/validation/schemas'

describe('Puerto Rico timezone, email safety, phone links & validation', () => {
  it('keeps calendar date in America/Puerto_Rico even late at night when UTC is tomorrow', () => {
    // 2026-12-18T03:30:00Z = 2026-12-17 11:30 PM AST in Puerto Rico
    const lateEveningPR = new Date('2026-12-18T03:30:00.000Z')
    expect(getTodayInPR(lateEveningPR)).toBe('2026-12-17')
    expect(addDaysToDateString('2026-12-17', 1)).toBe('2026-12-18')
    expect(formatDateTimePR('2026-12-18T03:30:00.000Z')).toContain('17')
  })

  it('never replaces unresolved {{propertyAddress}} with silent placeholder text', () => {
    const raw = 'Hola {{clientName}}, te invito a {{propertyAddress}}.'
    expect(usesPropertyAddressToken(raw)).toBe(true)

    const unresolved = applyTemplate(raw, { clientName: 'Carlos', propertyAddress: null })
    expect(unresolved).toContain('{{propertyAddress}}')
    expect(unresolved).not.toContain('the property')

    const resolved = applyTemplate(raw, {
      clientName: 'Carlos',
      propertyAddress: 'Urb. Villa Caparra, Guaynabo',
    })
    expect(resolved).toBe('Hola Carlos, te invito a Urb. Villa Caparra, Guaynabo.')
  })

  it('escapes HTML and strips CRLF header injection', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    )
    expect(sanitizeEmailHeader("Asunto\r\nBcc: evil@attacker.com")).toBe(
      'Asunto Bcc: evil@attacker.com'
    )
  })

  it('normalizes 10-digit PR numbers (787/939) for WhatsApp and Tel links', () => {
    expect(normalizePRPhone('(787) 555-0101')).toBe('17875550101')
    expect(normalizePRPhone('939-555-0202')).toBe('19395550202')
    expect(getTelUrl('787-555-0101')).toBe('tel:+17875550101')
    expect(getWhatsAppUrl('787-555-0101', 'Hola!')).toBe(
      'https://wa.me/17875550101?text=Hola!'
    )
  })

  it('validates client ranges in Spanish and leaves whitespace as null instead of 0', () => {
    const whitespaceRes = clientInputSchema.safeParse({
      name: 'Carlos Rivera',
      client_type: 'buyer',
      budget_min: '   ',
      budget_max: '',
      bedrooms_min: ' ',
    })
    expect(whitespaceRes.success).toBe(true)
    if (whitespaceRes.success) {
      expect(whitespaceRes.data.budget_min).toBeNull()
      expect(whitespaceRes.data.bedrooms_min).toBeNull()
    }

    const invertedRes = clientInputSchema.safeParse({
      name: 'Carlos Rivera',
      client_type: 'buyer',
      budget_min: '400000',
      budget_max: '200000',
    })
    expect(invertedRes.success).toBe(false)
    if (!invertedRes.success) {
      expect(invertedRes.error.issues[0].message).toContain('no puede ser mayor')
    }
  })
})
