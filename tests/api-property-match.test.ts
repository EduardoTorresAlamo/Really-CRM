import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { SsrfError } from '@/lib/security/ssrf'
import type { Client } from '@/types/client'
import type { ParsedProperty, PropertyMatchResponse } from '@/types/propertyMatch'

const {
  mockCreateClient,
  mockCheckPersistentRateLimit,
  mockAssertUrlAllowed,
  mockParsePropertyListing,
} = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockCheckPersistentRateLimit: vi.fn<() => Promise<boolean>>(),
  mockAssertUrlAllowed: vi.fn<(url: string) => Promise<void>>(),
  mockParsePropertyListing: vi.fn<(url: string) => Promise<ParsedProperty>>(),
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: mockCreateClient }))
vi.mock('@/lib/rateLimit', () => ({
  checkPersistentRateLimit: mockCheckPersistentRateLimit,
}))
vi.mock('@/lib/security/ssrf', async () => {
  const actual = await vi.importActual<typeof import('@/lib/security/ssrf')>(
    '@/lib/security/ssrf'
  )
  return {
    ...actual,
    assertUrlAllowed: mockAssertUrlAllowed,
  }
})
vi.mock('@/lib/claude/propertyMatch', async () => {
  const actual = await vi.importActual<typeof import('@/lib/claude/propertyMatch')>(
    '@/lib/claude/propertyMatch'
  )
  return {
    ...actual,
    parsePropertyListing: mockParsePropertyListing,
  }
})

import { POST } from '@/app/api/property-match/route'

const USER_ID = '00000000-0000-4000-8000-000000000010'

const SAMPLE_BUYER: Client = {
  id: '00000000-0000-4000-8000-000000000001',
  realtor_id: USER_ID,
  client_type: 'buyer',
  status: 'active',
  stage: 'lead',
  name: 'Carlos Rivera',
  email: 'carlos@example.com',
  phone: '787-555-0101',
  notes: null,
  budget_min: 200_000,
  budget_max: 350_000,
  preferred_locations: ['Guaynabo'],
  property_types: ['house'],
  sale_type: 'loan',
  bedrooms_min: 3,
  bedrooms_max: 4,
  bathrooms_min: 2,
  bathrooms_max: 3,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost:3000/api/property-match', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function makeSupabaseMock(options?: {
  user?: { id: string } | null
  buyers?: Client[]
  cachedRow?: { matches: PropertyMatchResponse['matches']; match_source: string } | null
}) {
  const user = options && 'user' in options ? options.user : { id: USER_ID }
  const clientsSelect = vi.fn().mockReturnValue({
    eq: () => ({
      eq: () => ({
        eq: vi.fn().mockResolvedValue({
          data: options?.buyers ?? [SAMPLE_BUYER],
          error: null,
        }),
      }),
    }),
  })
  const cacheUpsert = vi.fn().mockResolvedValue({ error: null })

  return {
    clientsSelect,
    cacheUpsert,
    client: {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user } }),
      },
      from: vi.fn((table: string) => {
        if (table === 'clients') {
          return { select: clientsSelect }
        }
        if (table === 'property_match_cache') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    gt: () => ({
                      maybeSingle: vi.fn().mockResolvedValue({
                        data: options?.cachedRow ?? null,
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            }),
            upsert: cacheUpsert,
          }
        }
        throw new Error(`Unexpected table: ${table}`)
      }),
    },
  }
}

describe('POST /api/property-match', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete process.env.ANTHROPIC_API_KEY
    mockCheckPersistentRateLimit.mockResolvedValue(false)
    mockAssertUrlAllowed.mockResolvedValue(undefined)
  })

  it('returns 401 when unauthenticated', async () => {
    mockCreateClient.mockResolvedValue(makeSupabaseMock({ user: null }).client)

    const res = await POST(makeRequest({ text: 'Casa en Guaynabo $310,000' }))
    expect(res.status).toBe(401)
  })

  it('returns 429 when rate limited', async () => {
    mockCreateClient.mockResolvedValue(makeSupabaseMock().client)
    mockCheckPersistentRateLimit.mockResolvedValue(true)

    const res = await POST(makeRequest({ text: 'Casa en Guaynabo $310,000' }))
    expect(res.status).toBe(429)
  })

  it('returns 400 for empty payload and SSRF-blocked URLs', async () => {
    mockCreateClient.mockResolvedValue(makeSupabaseMock().client)

    const emptyRes = await POST(makeRequest({}))
    expect(emptyRes.status).toBe(400)

    mockAssertUrlAllowed.mockRejectedValueOnce(new SsrfError('URL bloqueada.'))
    const ssrfRes = await POST(makeRequest({ url: 'http://127.0.0.1/admin' }))
    expect(ssrfRes.status).toBe(400)
  })

  it('merges mixed url + text and clears scrapeBlocked only when specs exist', async () => {
    mockCreateClient.mockResolvedValue(makeSupabaseMock().client)
    mockParsePropertyListing.mockResolvedValue({
      title: 'Propiedad desde enlace',
      price: null,
      location: null,
      propertyType: null,
      bedrooms: null,
      bathrooms: null,
      saleType: null,
      rawDescription: 'Enlace bloqueado',
      scrapeBlocked: true,
      scrapeNotice: 'Bloqueado',
    })

    const withSpecs = await POST(
      makeRequest({
        url: 'https://example.com/listing/1',
        text: 'Casa en Guaynabo $310,000, 3 cuartos, 2 baños, préstamo',
      })
    )
    const specsJson = (await withSpecs.json()) as PropertyMatchResponse
    expect(withSpecs.status).toBe(200)
    expect(specsJson.property.price).toBe(310_000)
    expect(specsJson.property.location).toBe('Guaynabo')
    expect(specsJson.property.scrapeBlocked).toBe(false)
    expect(specsJson.matches).toHaveLength(1)

    const withoutSpecs = await POST(
      makeRequest({
        url: 'https://example.com/listing/1',
        text: 'Mira esto',
      })
    )
    const noSpecsJson = (await withoutSpecs.json()) as PropertyMatchResponse
    expect(withoutSpecs.status).toBe(200)
    expect(noSpecsJson.property.scrapeBlocked).toBe(true)
  })

  it('supports overrides-only re-match and explicit null clearing', async () => {
    mockCreateClient.mockResolvedValue(makeSupabaseMock().client)

    const res = await POST(
      makeRequest({
        overrides: {
          price: 300_000,
          location: 'Guaynabo',
          propertyType: 'house',
          bedrooms: 3,
          bathrooms: 2,
          saleType: null,
        },
      })
    )
    const json = (await res.json()) as PropertyMatchResponse
    expect(res.status).toBe(200)
    expect(json.property.title).toBe('Propiedad en Guaynabo')
    expect(json.property.saleType).toBeNull()
    expect(json.matches[0]?.clientId).toBe(SAMPLE_BUYER.id)
  })

  it('skips buyer query on parseOnly and returns cached matches on hit', async () => {
    const parseOnlyMock = makeSupabaseMock()
    mockCreateClient.mockResolvedValue(parseOnlyMock.client)

    const parseRes = await POST(
      makeRequest({
        text: 'Casa en Guaynabo $310,000, 3 cuartos, 2 baños',
        parseOnly: true,
      })
    )
    expect(parseRes.status).toBe(200)
    expect(parseOnlyMock.clientsSelect).not.toHaveBeenCalled()

    const cachedMatches: PropertyMatchResponse['matches'] = [
      {
        clientId: SAMPLE_BUYER.id,
        clientName: SAMPLE_BUYER.name,
        matchScore: 'high',
        explanation: 'Dentro de su presupuesto.',
      },
    ]
    const cacheMock = makeSupabaseMock({
      cachedRow: { matches: cachedMatches, match_source: 'local' },
    })
    mockCreateClient.mockResolvedValue(cacheMock.client)

    const cacheRes = await POST(
      makeRequest({
        text: 'Casa en Guaynabo $310,000, 3 cuartos, 2 baños',
      })
    )
    const cacheJson = (await cacheRes.json()) as PropertyMatchResponse
    expect(cacheRes.status).toBe(200)
    expect(cacheJson.cached).toBe(true)
    expect(cacheJson.matches).toEqual(cachedMatches)
  })
})
