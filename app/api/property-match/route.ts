import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  buildBuyerPoolHash,
  buildPropertyHash,
  enrichMatchesWithClaude,
  matchClientsToProperty,
  parsePropertyListing,
  parsePropertyText,
} from '@/lib/claude/propertyMatch'
import { checkPersistentRateLimit } from '@/lib/rateLimit'
import { assertUrlAllowed, SsrfError } from '@/lib/security/ssrf'
import { getTodayInPR } from '@/lib/timezone'
import { uuidSchema } from '@/lib/validation/schemas'
import type { Client, PropertyType, SaleType } from '@/types/client'
import type { Property } from '@/types/property'
import type { MatchResult, ParsedProperty } from '@/types/propertyMatch'

export const maxDuration = 60

interface RequestPayload {
  propertyId?: unknown
  url?: unknown
  text?: unknown
  parseOnly?: unknown
  overrides?: {
    title?: unknown
    price?: unknown
    location?: unknown
    propertyType?: unknown
    bedrooms?: unknown
    bathrooms?: unknown
    saleType?: unknown
  }
}

const VALID_PROPERTY_TYPES = new Set<PropertyType>([
  'house',
  'condo',
  'apartment',
  'land',
  'commercial',
])
const VALID_SALE_TYPES = new Set<SaleType>(['cash', 'loan'])

function parseOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = typeof val === 'number' ? val : Number(String(val).replace(/[$,\s]/g, ''))
  return Number.isFinite(num) && num >= 0 ? num : null
}

function applyOverrides(
  base: ParsedProperty,
  overrides?: RequestPayload['overrides']
): ParsedProperty {
  if (!overrides || typeof overrides !== 'object') return base

  const price =
    overrides.price !== undefined ? parseOptionalNumber(overrides.price) : base.price
  const bedrooms =
    overrides.bedrooms !== undefined
      ? parseOptionalNumber(overrides.bedrooms)
      : base.bedrooms
  const bathrooms =
    overrides.bathrooms !== undefined
      ? parseOptionalNumber(overrides.bathrooms)
      : base.bathrooms
  const location =
    typeof overrides.location === 'string'
      ? overrides.location.trim() || null
      : base.location
  const title =
    typeof overrides.title === 'string'
      ? overrides.title.trim() || base.title
      : location && !base.location
        ? `Propiedad en ${location}`
        : base.title
  const propertyType =
    overrides.propertyType === null || overrides.propertyType === ''
      ? null
      : typeof overrides.propertyType === 'string' &&
          VALID_PROPERTY_TYPES.has(overrides.propertyType as PropertyType)
        ? (overrides.propertyType as PropertyType)
        : base.propertyType
  const saleType =
    overrides.saleType === null || overrides.saleType === ''
      ? null
      : typeof overrides.saleType === 'string' &&
          VALID_SALE_TYPES.has(overrides.saleType as SaleType)
        ? (overrides.saleType as SaleType)
        : base.saleType

  const hasEnoughSpecs = price != null || bedrooms != null || propertyType != null || location != null

  return {
    ...base,
    title,
    price,
    location,
    propertyType,
    bedrooms,
    bathrooms,
    saleType,
    scrapeBlocked: hasEnoughSpecs ? false : base.scrapeBlocked,
    scrapeNotice: hasEnoughSpecs ? null : base.scrapeNotice,
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json(
      { error: 'Tu sesión expiró. Vuelve a entrar.' },
      { status: 401 }
    )
  }

  const limited = await checkPersistentRateLimit(`property-match:${user.id}`, 10, 60)
  if (limited) {
    return NextResponse.json(
      { error: 'Estás buscando muy rápido. Espera un momento e intenta otra vez.' },
      { status: 429 }
    )
  }

  let body: RequestPayload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })
  }

  const parseOnly = body.parseOnly === true
  const rawUrl = typeof body.url === 'string' ? body.url.trim() : ''
  const rawText = typeof body.text === 'string' ? body.text.trim() : ''
  const rawPropertyId = typeof body.propertyId === 'string' ? body.propertyId.trim() : ''

  let parsedProperty: ParsedProperty

  try {
    if (rawPropertyId) {
      const idCheck = uuidSchema.safeParse(rawPropertyId)
      if (!idCheck.success) {
        return NextResponse.json({ error: 'Propiedad inválida.' }, { status: 400 })
      }
      const { data: savedProp, error: propError } = await supabase
        .from('properties')
        .select('*')
        .eq('id', rawPropertyId)
        .eq('realtor_id', user.id)
        .single()

      if (propError || !savedProp) {
        return NextResponse.json(
          { error: 'No se encontró esa propiedad en tu cuenta.' },
          { status: 404 }
        )
      }
      const prop = savedProp as Property
      parsedProperty = {
        title: prop.title,
        price: prop.price,
        location: prop.municipality || prop.address,
        propertyType: prop.property_type,
        bedrooms: prop.bedrooms,
        bathrooms: prop.bathrooms,
        saleType: prop.sale_type,
        rawDescription: prop.raw_description || prop.notes || prop.title,
        scrapeBlocked: false,
        scrapeNotice: null,
      }
    } else if (rawUrl) {
      try {
        await assertUrlAllowed(rawUrl)
      } catch (err) {
        if (err instanceof SsrfError) {
          return NextResponse.json({ error: err.message }, { status: 400 })
        }
        return NextResponse.json(
          { error: 'El enlace no es válido. Verifica que empiece con https://.' },
          { status: 400 }
        )
      }
      parsedProperty = await parsePropertyListing(rawUrl)
      if (rawText) {
        const textSpecs = parsePropertyText(rawText)
        const mergedPrice = parsedProperty.price ?? textSpecs.price
        const mergedLocation = parsedProperty.location ?? textSpecs.location
        const mergedPropertyType = parsedProperty.propertyType ?? textSpecs.propertyType
        const mergedBedrooms = parsedProperty.bedrooms ?? textSpecs.bedrooms
        const mergedBathrooms = parsedProperty.bathrooms ?? textSpecs.bathrooms
        const mergedSaleType = parsedProperty.saleType ?? textSpecs.saleType
        const hasEnoughSpecs =
          mergedPrice != null ||
          mergedBedrooms != null ||
          mergedPropertyType != null ||
          mergedLocation != null

        parsedProperty = {
          ...parsedProperty,
          title:
            !parsedProperty.location && mergedLocation
              ? `Propiedad en ${mergedLocation}`
              : parsedProperty.title,
          price: mergedPrice,
          location: mergedLocation,
          propertyType: mergedPropertyType,
          bedrooms: mergedBedrooms,
          bathrooms: mergedBathrooms,
          saleType: mergedSaleType,
          rawDescription: rawText.slice(0, 600),
          scrapeBlocked: hasEnoughSpecs ? false : parsedProperty.scrapeBlocked,
          scrapeNotice: hasEnoughSpecs ? null : parsedProperty.scrapeNotice,
        }
      }
    } else if (rawText) {
      parsedProperty = parsePropertyText(rawText)
    } else if (body.overrides) {
      parsedProperty = applyOverrides(
        {
          title: 'Propiedad evaluada',
          price: null,
          location: null,
          propertyType: null,
          bedrooms: null,
          bathrooms: null,
          saleType: null,
          rawDescription: '',
        },
        body.overrides
      )
    } else {
      return NextResponse.json(
        { error: 'Pega un enlace, una descripción o completa los datos de la propiedad.' },
        { status: 400 }
      )
    }

    parsedProperty = applyOverrides(parsedProperty, body.overrides)

    if (parseOnly) {
      return NextResponse.json({ property: parsedProperty, matches: [] })
    }

    // Project only needed buyer matching fields (minimizes egress)
    const { data: clients, error: clientsError } = await supabase
      .from('clients')
      .select(
        'id, name, phone, email, budget_min, budget_max, preferred_locations, property_types, sale_type, bedrooms_min, bedrooms_max, bathrooms_min, bathrooms_max, stage, status, updated_at'
      )
      .eq('realtor_id', user.id)
      .eq('client_type', 'buyer')
      .eq('status', 'active')

    if (clientsError) {
      return NextResponse.json(
        { error: 'No se pudieron consultar tus compradores.' },
        { status: 500 }
      )
    }

    const activeBuyers = ((clients ?? []) as Client[]).filter(
      (c) => c.stage !== 'closed' && c.stage !== 'lost'
    )

    if (activeBuyers.length === 0) {
      return NextResponse.json({
        property: parsedProperty,
        matches: [],
        activeBuyersCount: 0,
        cached: false,
        matchSource: 'local',
      })
    }

    const propertyHash = buildPropertyHash(parsedProperty)
    const buyerPoolHash = buildBuyerPoolHash(activeBuyers)

    // Check tenant-scoped cache first (instant response, 0 external API cost)
    try {
      const nowIso = new Date().toISOString()
      const { data: cachedRow } = await supabase
        .from('property_match_cache')
        .select('matches, match_source')
        .eq('realtor_id', user.id)
        .eq('property_hash', propertyHash)
        .eq('buyer_pool_hash', buyerPoolHash)
        .gt('expires_at', nowIso)
        .maybeSingle()

      if (cachedRow && Array.isArray(cachedRow.matches)) {
        return NextResponse.json({
          property: parsedProperty,
          matches: cachedRow.matches as MatchResult[],
          activeBuyersCount: activeBuyers.length,
          cached: true,
          matchSource: cachedRow.match_source === 'hybrid' ? 'hybrid' : 'local',
        })
      }
    } catch {
      // Cache table optional before migration is applied
    }

    const baseMatches = await matchClientsToProperty(parsedProperty, activeBuyers)
    let finalMatches = baseMatches
    let matchSource: 'local' | 'hybrid' = 'local'

    // Guardrailed optional Claude enrichment (capped per realtor & globally per day)
    if (baseMatches.length > 0 && process.env.ANTHROPIC_API_KEY?.trim()) {
      const todayPR = getTodayInPR()
      const userDailyBlocked = await checkPersistentRateLimit(
        `ai-match-day:${user.id}:${todayPR}`,
        20,
        86400
      )
      const globalDailyBlocked = await checkPersistentRateLimit(
        `ai-match-global:${todayPR}`,
        150,
        86400
      )

      if (!userDailyBlocked && !globalDailyBlocked) {
        const byId = new Map(activeBuyers.map((c) => [c.id, c]))
        const enriched = await enrichMatchesWithClaude(parsedProperty, baseMatches, byId)
        finalMatches = enriched.matches
        matchSource = enriched.source
      }
    }

    // Store in tenant cache (24h TTL)
    try {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      await supabase.from('property_match_cache').upsert(
        {
          realtor_id: user.id,
          property_hash: propertyHash,
          buyer_pool_hash: buyerPoolHash,
          parsed_property: parsedProperty,
          matches: finalMatches,
          match_source: matchSource,
          expires_at: expiresAt,
        },
        { onConflict: 'realtor_id,property_hash,buyer_pool_hash' }
      )
    } catch {
      // Non-fatal if cache table doesn't exist yet
    }

    return NextResponse.json({
      property: parsedProperty,
      matches: finalMatches,
      activeBuyersCount: activeBuyers.length,
      cached: false,
      matchSource,
    })
  } catch (err) {
    console.error('[property-match] error:', err)
    return NextResponse.json(
      {
        error:
          'No pudimos analizar esta propiedad en este momento. Completa los datos manualmente e intenta otra vez.',
      },
      { status: 502 }
    )
  }
}
