import type { ParsedProperty } from '@/types/propertyMatch'
import { PROPERTY_TYPE_LABELS } from '@/lib/constants/labels'

/**
 * Normalizes a phone string into E.164 digits without leading '+'.
 * For 10-digit Puerto Rico / US NANP numbers (e.g. 787-555-0101, 939-555-0101),
 * prepends country code '1'. Returns null if no usable digits remain.
 */
export function normalizePRPhone(phone: string | null | undefined): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return digits
  if (digits.length >= 7 && digits.length <= 15) return digits
  return null
}

/** Builds a WhatsApp deep link (`https://wa.me/...`) with an optional pre-filled Spanish message. */
export function getWhatsAppUrl(
  phone: string | null | undefined,
  message?: string
): string | null {
  const digits = normalizePRPhone(phone)
  if (!digits) return null
  const base = `https://wa.me/${digits}`
  if (!message?.trim()) return base
  return `${base}?text=${encodeURIComponent(message.trim())}`
}

/** Builds a `tel:` link for one-tap mobile calling. */
export function getTelUrl(phone: string | null | undefined): string | null {
  const digits = normalizePRPhone(phone)
  if (!digits) return null
  return `tel:+${digits}`
}

/** Builds a `mailto:` link. */
export function getMailtoUrl(
  email: string | null | undefined,
  subject?: string,
  body?: string
): string | null {
  const trimmed = email?.trim()
  if (!trimmed) return null
  const params = new URLSearchParams()
  if (subject?.trim()) params.set('subject', subject.trim())
  if (body?.trim()) params.set('body', body.trim())
  const query = params.toString()
  return query ? `mailto:${trimmed}?${query}` : `mailto:${trimmed}`
}

/** Formats a price in USD cleanly for Puerto Rico realtors. */
export function formatPriceUSD(price: number | null | undefined): string | null {
  if (price == null || !Number.isFinite(price)) return null
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(price)
}

/** Creates a warm, natural Puerto Rico Spanish WhatsApp message for a matched buyer. */
export function buildPropertyMatchWhatsAppMessage(
  clientName: string,
  property: Pick<ParsedProperty, 'title' | 'location' | 'price' | 'propertyType' | 'bedrooms' | 'bathrooms'>
): string {
  const firstName = clientName.trim().split(/\s+/)[0] || clientName.trim()
  const parts: string[] = []
  const typeLabel = property.propertyType
    ? PROPERTY_TYPE_LABELS[property.propertyType].toLowerCase()
    : 'propiedad'
  parts.push(typeLabel)
  if (property.location) parts.push(`en ${property.location}`)
  if (property.bedrooms != null) parts.push(`de ${property.bedrooms} cuartos`)
  const priceText = formatPriceUSD(property.price)
  if (priceText) parts.push(`en ${priceText}`)

  return `¡Hola ${firstName}! Pensé en ti porque tengo una ${parts.join(' ')} que va con lo que estás buscando. ¿Te gustaría ver los detalles o coordinar una visita?`
}
