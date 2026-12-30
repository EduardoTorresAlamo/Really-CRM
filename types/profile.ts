/**
 * Mirrors the `profiles` table row.
 * The id is a foreign key referencing auth.users.id -- one profile per realtor account.
 */
export interface Profile {
  id: string
  name: string
  email: string
  phone: string | null
  license_number: string | null
  bio: string | null
  photo_url: string | null
  daily_reminder_enabled?: boolean
  onboarding_completed?: boolean
  created_at: string
  updated_at: string
}

export type ProfileUpsert = Omit<Profile, 'created_at' | 'updated_at'>
