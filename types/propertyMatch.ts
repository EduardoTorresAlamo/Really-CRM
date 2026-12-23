import type { PropertyType, SaleType } from './client'

/** Structured property profile extracted from a URL, pasted text, or manual input. */
export interface ParsedProperty {
  title?: string | null
  price: number | null
  location: string | null
  propertyType: PropertyType | null
  bedrooms: number | null
  bathrooms: number | null
  saleType: SaleType | null
  rawDescription: string
  /** True when an external website blocked automated reading or returned no core specs. */
  scrapeBlocked?: boolean
  scrapeNotice?: string | null
}

/** One buyer client's match result, ranked by how well the property fits their preferences. */
export interface MatchResult {
  clientId: string
  clientName: string
  clientPhone?: string | null
  clientEmail?: string | null
  matchScore: 'high' | 'medium' | 'low'
  explanation: string
  talkingPoint?: string | null
}

/** Manual property attribute overrides submitted to refine matching or recover from blocked scraping. */
export interface PropertyMatchOverrides {
  title?: string | null
  price?: number | null
  location?: string | null
  propertyType?: PropertyType | null
  bedrooms?: number | null
  bathrooms?: number | null
  saleType?: SaleType | null
}

/** Combined response returned by POST /api/property-match. */
export interface PropertyMatchResponse {
  property: ParsedProperty
  matches: MatchResult[]
  cached?: boolean
  matchSource?: 'local' | 'hybrid'
  activeBuyersCount?: number
}
