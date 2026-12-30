import { createHash } from 'crypto'
import type { ParsedProperty, MatchResult } from '@/types/propertyMatch'
import type { Client, PropertyType, SaleType } from '@/types/client'
import { assertUrlAllowed } from '@/lib/security/ssrf'

const PROPERTY_TYPE_KEYWORDS: Record<PropertyType, string[]> = {
  house: ['house', 'casa', 'single family', 'townhouse', 'villa', 'residencia'],
  condo: ['condo', 'condominio', 'condominium'],
  apartment: ['apartment', 'apartamento', 'apto', 'flat', 'walk-up', 'walkup', 'penthouse', 'ph'],
  land: ['land', 'terreno', 'solar', 'lot', 'finca', 'cuerda'],
  commercial: ['commercial', 'comercial', 'office', 'oficina', 'retail', 'local comercial', 'edificio'],
}

export const PR_LOCATIONS = [
  'San Juan',
  'Guaynabo',
  'Bayamón',
  'Bayamon',
  'Carolina',
  'Trujillo Alto',
  'Caguas',
  'Dorado',
  'Ponce',
  'Mayagüez',
  'Mayaguez',
  'Humacao',
  'Río Grande',
  'Rio Grande',
  'Fajardo',
  'Vega Baja',
  'Vega Alta',
  'Manatí',
  'Manati',
  'Arecibo',
  'Aguadilla',
  'Cayey',
  'Cidra',
  'Gurabo',
  'Juncos',
  'San Lorenzo',
  'Toa Alta',
  'Toa Baja',
  'Cataño',
  'Catano',
  'Luquillo',
  'Canóvanas',
  'Canovanas',
  'Cabo Rojo',
  'Rincón',
  'Rincon',
  'Isabela',
  'Palmas del Mar',
  'Hato Rey',
  'Condado',
  'Isla Verde',
  'Santurce',
  'Río Piedras',
  'Rio Piedras',
  'Cupey',
  'Miramar',
  'Viejo San Juan',
  'Culebra',
  'Vieques',
]

/** Parses realistic property prices ($310,000, $310k, USD 285000), ignoring small monthly HOA/mortgage amounts when bigger price exists. */
function extractPrice(text: string): number | null {
  const candidates: number[] = []
  const re = /\$\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([kKmM])?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const raw = m[1].replace(/,/g, '')
    let val = Number.parseFloat(raw)
    if (!Number.isFinite(val) || val <= 0) continue
    const suffix = m[2]?.toLowerCase()
    if (suffix === 'k') val *= 1000
    else if (suffix === 'm') val *= 1_000_000
    // Ignore tiny values (< $5,000) unless it's the only number and has explicit k/m
    if (val >= 5_000 && val <= 999_999_999) {
      candidates.push(Math.round(val))
    }
  }
  if (candidates.length === 0) return null
  return Math.max(...candidates)
}

const BEDROOM_UNITS = [
  'bedrooms?',
  'beds?',
  'bd',
  'br',
  'habitaciones',
  'habitaci[oó]n',
  'habs?',
  'cuartos?',
  'rec[aá]maras?',
  'dormitorios?',
]
const BEDROOM_SHORT_UNITS = ['h']

const BATHROOM_UNITS = [
  'bathrooms?',
  'baths?',
  'ba',
  'ba[nñ]os?',
]
const BATHROOM_SHORT_UNITS = ['b']

function findFirstCount(text: string, units: string[]): number | null {
  const re = new RegExp(`(?<![\\d.,$])(\\d+(?:\\.\\d)?)\\s*(?:${units.join('|')})(?!\\p{L})`, 'giu')
  for (const match of text.matchAll(re)) {
    const value = Number.parseFloat(match[1])
    if (Number.isFinite(value) && value >= 0 && value <= 50) {
      return value
    }
  }
  return null
}

function extractCount(text: string, units: string[], fallbackUnits?: string[]): number | null {
  const primary = findFirstCount(text, units)
  if (primary != null) return primary
  if (fallbackUnits && fallbackUnits.length > 0) {
    return findFirstCount(text, fallbackUnits)
  }
  return null
}

function extractPropertyType(text: string): PropertyType | null {
  const lower = text.toLowerCase()
  for (const [type, keywords] of Object.entries(PROPERTY_TYPE_KEYWORDS) as [PropertyType, string[]][]) {
    if (keywords.some((kw) => lower.includes(kw))) return type
  }
  return null
}

function extractSaleType(text: string): SaleType | null {
  const lower = text.toLowerCase()
  if (/\b(cash|contado|efectivo|solo cash)\b/.test(lower)) return 'cash'
  if (/\b(loan|financ|préstamo|prestamo|mortgage|hipoteca|fha|va loan|cualifica)\b/.test(lower)) return 'loan'
  return null
}

function extractLocation(text: string, url?: string): string | null {
  const lower = text.toLowerCase()
  for (const loc of PR_LOCATIONS) {
    if (lower.includes(loc.toLowerCase())) {
      return loc
    }
  }

  const phrase = text.match(/\b(?:in|en)\s+([A-ZÁÉÍÓÚÑ][\w áéíóúñ.'-]{2,35})/)
  if (phrase) return phrase[1].trim()

  if (url) {
    try {
      const { pathname } = new URL(url)
      const segments = pathname.split('/').filter(Boolean)
      const candidate = [...segments].reverse().find((s) => /[a-zA-Z]/.test(s) && !/^\d+$/.test(s))
      if (candidate) {
        return candidate
          .replace(/[-_]+/g, ' ')
          .replace(/\.[a-z]+$/i, '')
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .trim()
      }
    } catch {
      // ignore invalid URL
    }
  }

  return null
}

function extractJsonLdAndMeta(html: string): string {
  const parts: string[] = []
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (titleMatch?.[1]) parts.push(titleMatch[1])

  const metaRegex = /<meta[^>]+(?:name|property)=["'](?:og:title|og:description|description)["'][^>]+content=["']([^"']+)["']/gi
  let m: RegExpExecArray | null
  while ((m = metaRegex.exec(html)) !== null) {
    parts.push(m[1])
  }

  const jsonLdRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let j: RegExpExecArray | null
  while ((j = jsonLdRegex.exec(html)) !== null) {
    parts.push(j[1].slice(0, 4000))
  }

  return parts.join(' ')
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const MAX_REDIRECT_HOPS = 5
const MAX_HTML_BYTES = 500_000

/**
 * Streams an HTTP response and aborts as soon as `MAX_HTML_BYTES` is reached,
 * preventing unbounded memory allocation from huge responses.
 */
async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) {
    const text = await res.text()
    return text.slice(0, maxBytes)
  }

  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0

  try {
    while (received < maxBytes) {
      const { done, value } = await reader.read()
      if (done || !value) break
      const remaining = maxBytes - received
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining))
        received += remaining
        await reader.cancel()
        break
      }
      chunks.push(value)
      received += value.byteLength
    }
  } finally {
    reader.releaseLock()
  }

  const merged = new Uint8Array(received)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged)
}

async function safeFetchHtml(startUrl: string, signal: AbortSignal): Promise<string | null> {
  let currentUrl = startUrl

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    await assertUrlAllowed(currentUrl)

    const res = await fetch(currentUrl, {
      signal,
      redirect: 'manual',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; ReallyCRM/1.0)' },
    })

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location) return null
      currentUrl = new URL(location, currentUrl).toString()
      continue
    }

    if (!res.ok) return null
    return await readBoundedText(res, MAX_HTML_BYTES)
  }

  return null
}

/** Parses pasted WhatsApp, Facebook, or manual Spanish/English property text. */
export function parsePropertyText(rawText: string, titleHint?: string | null): ParsedProperty {
  const cleanText = rawText.replace(/\s+/g, ' ').trim()
  const price = extractPrice(cleanText)
  const location = extractLocation(cleanText)
  const propertyType = extractPropertyType(cleanText)
  const bedrooms = extractCount(cleanText, BEDROOM_UNITS, BEDROOM_SHORT_UNITS)
  const bathrooms = extractCount(cleanText, BATHROOM_UNITS, BATHROOM_SHORT_UNITS)
  const saleType = extractSaleType(cleanText)

  return {
    title: titleHint?.trim() || (location ? `Propiedad en ${location}` : 'Propiedad evaluada'),
    price,
    location,
    propertyType,
    bedrooms,
    bathrooms,
    saleType,
    rawDescription: cleanText.slice(0, 600),
    scrapeBlocked: false,
    scrapeNotice: null,
  }
}

/**
 * Extracts structured property data from a listing URL using SSRF-safe bounded HTML fetch
 * plus metadata & regex heuristics. Flags `scrapeBlocked` honestly when the external site
 * blocks automated bots so the realtor is prompted to enter specs manually.
 */
export async function parsePropertyListing(url: string): Promise<ParsedProperty> {
  const safeUrl = url.replace(/[\r\n\t]/g, ' ').slice(0, 2048)

  let pageText = ''
  let metaText = ''
  let fetchSucceeded = false

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    try {
      const html = await safeFetchHtml(safeUrl, controller.signal)
      if (html) {
        fetchSucceeded = true
        metaText = extractJsonLdAndMeta(html)
        pageText = htmlToText(html)
      }
    } finally {
      clearTimeout(timeout)
    }
  } catch {
    fetchSucceeded = false
  }

  let decodedUrl = safeUrl
  try {
    decodedUrl = decodeURIComponent(safeUrl)
  } catch {
    // leave as-is
  }

  const haystack = `${metaText} ${pageText} ${decodedUrl.replace(/[-_/]+/g, ' ')}`
  const price = extractPrice(haystack)
  const location = extractLocation(`${metaText} ${pageText}`, safeUrl)
  const propertyType = extractPropertyType(haystack)
  const bedrooms = extractCount(haystack, BEDROOM_UNITS)
  const bathrooms = extractCount(haystack, BATHROOM_UNITS)
  const saleType = extractSaleType(haystack)

  const lackingCoreSpecs = price == null && bedrooms == null && propertyType == null
  const scrapeBlocked = !fetchSucceeded || lackingCoreSpecs

  return {
    title: location ? `Propiedad en ${location}` : 'Propiedad desde enlace',
    price,
    location,
    propertyType,
    bedrooms,
    bathrooms,
    saleType,
    rawDescription: pageText ? pageText.slice(0, 500) : `Enlace: ${safeUrl}`,
    scrapeBlocked,
    scrapeNotice: scrapeBlocked
      ? 'Este portal no permitió leer todos los detalles automáticamente. Completa el precio, pueblo o cuartos abajo para buscar compradores.'
      : null,
  }
}

function locationMatches(propertyLocation: string, preferred: string[]): boolean {
  const p = propertyLocation.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return preferred.some((loc) => {
    const l = loc.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
    return l.length > 0 && (p.includes(l) || l.includes(p))
  })
}

export function buildPropertyHash(property: ParsedProperty): string {
  const payload = JSON.stringify({
    price: property.price,
    location: property.location?.toLowerCase().trim() ?? null,
    propertyType: property.propertyType,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    saleType: property.saleType,
  })
  return createHash('sha256').update(payload).digest('hex')
}

export function buildBuyerPoolHash(clients: Pick<Client, 'id' | 'updated_at'>[]): string {
  const serialized = [...clients]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c) => `${c.id}:${c.updated_at}`)
    .join('|')
  return createHash('sha256').update(serialized).digest('hex')
}

/** Deterministic local buyer scoring in natural Puerto Rico Spanish. */
export async function matchClientsToProperty(
  property: ParsedProperty,
  clients: Client[]
): Promise<MatchResult[]> {
  if (clients.length === 0) return []

  const results: (MatchResult & { score: number })[] = []

  for (const c of clients) {
    let earned = 0
    let possible = 0
    let disqualified = false
    const reasons: string[] = []

    // Budget (weight 3)
    if (property.price != null && (c.budget_min != null || c.budget_max != null)) {
      possible += 3
      const min = c.budget_min ?? 0
      const max = c.budget_max ?? Number.POSITIVE_INFINITY
      if (property.price >= min && property.price <= max) {
        earned += 3
        reasons.push('Dentro de su presupuesto')
      } else if (max !== Number.POSITIVE_INFINITY && property.price <= max * 1.1) {
        earned += 1.5
        reasons.push('Apenas sobre su presupuesto máximo')
      } else if (property.price < min * 0.9 || (max !== Number.POSITIVE_INFINITY && property.price > max * 1.15)) {
        disqualified = true
      }
    }

    // Property type (weight 2)
    if (property.propertyType != null && c.property_types && c.property_types.length > 0) {
      possible += 2
      if (c.property_types.includes(property.propertyType)) {
        earned += 2
        reasons.push('Tipo de propiedad que busca')
      } else {
        disqualified = true
      }
    }

    // Location (weight 2)
    if (property.location != null && c.preferred_locations && c.preferred_locations.length > 0) {
      possible += 2
      if (locationMatches(property.location, c.preferred_locations)) {
        earned += 2
        reasons.push('En su zona preferida')
      }
    }

    // Bedrooms (weight 1)
    if (property.bedrooms != null && (c.bedrooms_min != null || c.bedrooms_max != null)) {
      possible += 1
      const okMin = c.bedrooms_min == null || property.bedrooms >= c.bedrooms_min
      const okMax = c.bedrooms_max == null || property.bedrooms <= c.bedrooms_max
      if (okMin && okMax) {
        earned += 1
        reasons.push('Tiene los cuartos que busca')
      }
    }

    // Bathrooms (weight 1)
    if (property.bathrooms != null && c.bathrooms_min != null) {
      possible += 1
      if (property.bathrooms >= c.bathrooms_min) {
        earned += 1
        reasons.push('Cumple con los baños')
      }
    }

    // Sale type (weight 1)
    if (property.saleType != null && c.sale_type != null) {
      possible += 1
      if (property.saleType === c.sale_type) {
        earned += 1
        reasons.push(property.saleType === 'cash' ? 'Compra en efectivo' : 'Compatible con préstamo')
      }
    }

    if (disqualified || possible === 0) continue

    const score = Math.round((earned / possible) * 100)
    const matchScore: MatchResult['matchScore'] =
      score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low'

    results.push({
      clientId: c.id,
      clientName: c.name,
      clientPhone: c.phone,
      clientEmail: c.email,
      matchScore,
      explanation:
        reasons.length > 0
          ? `${reasons.join('. ')}.`
          : 'Coincidencia parcial con sus preferencias.',
      score,
    })
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, 15)
    .map((item) => ({
      clientId: item.clientId,
      clientName: item.clientName,
      clientPhone: item.clientPhone,
      clientEmail: item.clientEmail,
      matchScore: item.matchScore,
      explanation: item.explanation,
    }))
}

/**
 * Optional guardrailed Claude enrichment over the top 10 deterministic candidates.
 * Sends ZERO client PII (only first name + search preferences), uses Haiku with tight token
 * & timeout caps, and transparently falls back to deterministic explanations on any failure.
 */
export async function enrichMatchesWithClaude(
  property: ParsedProperty,
  candidates: MatchResult[],
  clientsById: Map<string, Client>
): Promise<{ matches: MatchResult[]; source: 'local' | 'hybrid' }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey || candidates.length === 0) {
    return { matches: candidates, source: 'local' }
  }

  const topCandidates = candidates.slice(0, 10)
  const payload = {
    property: {
      price: property.price,
      location: property.location,
      type: property.propertyType,
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      saleType: property.saleType,
    },
    buyers: topCandidates.map((m) => {
      const c = clientsById.get(m.clientId)
      return {
        id: m.clientId,
        firstName: m.clientName.split(/\s+/)[0] || m.clientName,
        budgetMin: c?.budget_min ?? null,
        budgetMax: c?.budget_max ?? null,
        locations: c?.preferred_locations ?? [],
        types: c?.property_types ?? [],
        saleType: c?.sale_type ?? null,
        bedsMin: c?.bedrooms_min ?? null,
        bathsMin: c?.bathrooms_min ?? null,
        baseReasons: m.explanation,
      }
    }),
  }

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12_000)

    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001',
          max_tokens: 900,
          system:
            'Eres asistente de una corredora de bienes raíces en Puerto Rico. Devuelve SOLO un JSON array válido con objetos { "id": string, "explanation": string, "talkingPoint": string } en español natural de PR, máximo 20 palabras por campo, explicando por qué conviene esta propiedad al comprador.',
          messages: [
            {
              role: 'user',
              content: JSON.stringify(payload),
            },
          ],
        }),
      })

      if (!res.ok) return { matches: candidates, source: 'local' }
      const json = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>
      }
      const rawText = json.content?.find((b) => b.type === 'text')?.text?.trim() ?? ''
      const jsonMatch = rawText.match(/\[[\s\S]*\]/)
      if (!jsonMatch) return { matches: candidates, source: 'local' }

      const parsed = JSON.parse(jsonMatch[0]) as Array<{
        id?: string
        explanation?: string
        talkingPoint?: string
      }>

      const byId = new Map(parsed.map((item) => [item.id, item]))
      const enriched = candidates.map((m) => {
        const ai = byId.get(m.clientId)
        if (!ai?.explanation) return m
        return {
          ...m,
          explanation: ai.explanation.trim().slice(0, 220),
          talkingPoint: ai.talkingPoint?.trim().slice(0, 240) ?? null,
        }
      })
      return { matches: enriched, source: 'hybrid' }
    } finally {
      clearTimeout(timeout)
    }
  } catch {
    return { matches: candidates, source: 'local' }
  }
}
