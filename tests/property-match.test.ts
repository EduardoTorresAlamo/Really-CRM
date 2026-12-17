import { describe, expect, it } from 'vitest'
import {
  buildBuyerPoolHash,
  buildPropertyHash,
  enrichMatchesWithClaude,
  matchClientsToProperty,
  parsePropertyText,
} from '@/lib/claude/propertyMatch'
import type { Client } from '@/types/client'

function makeBuyer(overrides: Partial<Client>): Client {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    realtor_id: '00000000-0000-4000-8000-000000000099',
    client_type: 'buyer',
    status: 'active',
    stage: 'lead',
    name: 'Carlos Rivera',
    email: 'carlos@example.com',
    phone: '787-555-0101',
    notes: null,
    budget_min: 200_000,
    budget_max: 350_000,
    preferred_locations: ['Guaynabo', 'San Juan'],
    property_types: ['house'],
    sale_type: 'loan',
    bedrooms_min: 3,
    bedrooms_max: 4,
    bathrooms_min: 2,
    bathrooms_max: 3,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  }
}

describe('Property parser & deterministic matching', () => {
  it('parses Puerto Rico WhatsApp listing text accurately', () => {
    const parsed = parsePropertyText(
      'Se vende hermosa casa en Guaynabo por $310,000, 3 cuartos, 2.5 baños, cualifica FHA préstamo.'
    )
    expect(parsed.price).toBe(310_000)
    expect(parsed.location).toBe('Guaynabo')
    expect(parsed.propertyType).toBe('house')
    expect(parsed.bedrooms).toBe(3)
    expect(parsed.bathrooms).toBe(2.5)
    expect(parsed.saleType).toBe('loan')
    expect(parsed.scrapeBlocked).toBe(false)
  })

  it('ignores tiny HOA monthly amounts when asking price is present', () => {
    const parsed = parsePropertyText(
      'Apto en Isla Verde $285k, 2h 2b, HOA $150/mes, cash o préstamo.'
    )
    expect(parsed.price).toBe(285_000)
    expect(parsed.location).toBe('Isla Verde')
    expect(parsed.propertyType).toBe('apartment')
  })

  it('ranks matching buyers in Spanish PR and filters mismatches', async () => {
    const property = parsePropertyText('Casa en Guaynabo $310,000, 3 cuartos, 2 baños, préstamo')
    const goodBuyer = makeBuyer({ id: 'b1', name: 'Carlos Rivera' })
    const wrongTypeBuyer = makeBuyer({
      id: 'b2',
      name: 'Ana López',
      property_types: ['land'],
    })
    const lowBudgetBuyer = makeBuyer({
      id: 'b3',
      name: 'Luis Pérez',
      budget_min: 80_000,
      budget_max: 120_000,
    })

    const matches = await matchClientsToProperty(property, [
      goodBuyer,
      wrongTypeBuyer,
      lowBudgetBuyer,
    ])

    expect(matches).toHaveLength(1)
    expect(matches[0].clientId).toBe('b1')
    expect(matches[0].matchScore).toBe('high')
    expect(matches[0].explanation).toContain('Dentro de su presupuesto')
    expect(matches[0].explanation).toContain('En su zona preferida')
  })

  it('produces deterministic cache hashes and falls back cleanly when Claude key is absent', async () => {
    const p1 = parsePropertyText('Casa en Guaynabo $310,000, 3 cuartos, 2 baños')
    const p2 = parsePropertyText('Casa en guaynabo $310,000, 3 hab, 2 baños')
    expect(buildPropertyHash(p1)).toBe(buildPropertyHash(p2))

    const buyers = [makeBuyer({ id: 'a' }), makeBuyer({ id: 'b' })]
    expect(buildBuyerPoolHash(buyers)).toBe(buildBuyerPoolHash([...buyers].reverse()))

    const matches = await matchClientsToProperty(p1, buyers)
    const oldKey = process.env.ANTHROPIC_API_KEY
    delete process.env.ANTHROPIC_API_KEY
    const enriched = await enrichMatchesWithClaude(
      p1,
      matches,
      new Map(buyers.map((c) => [c.id, c]))
    )
    if (oldKey) process.env.ANTHROPIC_API_KEY = oldKey

    expect(enriched.source).toBe('local')
    expect(enriched.matches).toEqual(matches)
  })
})
