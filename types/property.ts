import type { PropertyType, SaleType } from './client'

export type PropertyStatus = 'available' | 'pending' | 'sold' | 'archived'

/** Mirrors the `properties` table row for a realtor's saved property inventory. */
export interface Property {
  id: string
  realtor_id: string
  seller_client_id: string | null
  title: string
  address: string | null
  municipality: string | null
  listing_url: string | null
  property_type: PropertyType
  sale_type: SaleType | null
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  status: PropertyStatus
  notes: string | null
  raw_description: string | null
  created_at: string
  updated_at: string
}

export type PropertyInsert = Omit<Property, 'id' | 'created_at' | 'updated_at'>
export type PropertyUpdate = Partial<Omit<Property, 'id' | 'realtor_id' | 'created_at' | 'updated_at'>>
