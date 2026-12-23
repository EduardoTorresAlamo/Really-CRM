import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockCreateClient, mockRevalidatePath } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockRevalidatePath: vi.fn(),
}))

vi.mock('next/cache', () => ({ revalidatePath: mockRevalidatePath }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mockCreateClient }))

import {
  createClientAction,
  deleteClientAction,
  updateClientStageAction,
} from '@/app/actions/clients'
import {
  createPropertyAction,
  deletePropertyAction,
} from '@/app/actions/properties'
import {
  createFollowUpAction,
  rescheduleFollowUpAction,
} from '@/app/actions/followUps'
import {
  deleteDocumentAction,
  updateDocumentStatusAction,
} from '@/app/actions/documents'
import {
  updateAvatarUrlAction,
  updateProfileAction,
} from '@/app/actions/profile'
import {
  createTemplateAction,
  deleteTemplateAction,
} from '@/app/actions/templates'

const USER_ID = '00000000-0000-4000-8000-000000000010'
const CLIENT_ID = '00000000-0000-4000-8000-000000000001'
const PROPERTY_ID = '00000000-0000-4000-8000-000000000002'
const DOC_ID = '00000000-0000-4000-8000-000000000003'
const FOLLOWUP_ID = '00000000-0000-4000-8000-000000000004'
const TEMPLATE_ID = '00000000-0000-4000-8000-000000000005'

function makeAuthMock(user: { id: string; email?: string } | null = { id: USER_ID, email: 'maria@example.com' }) {
  return {
    getUser: vi.fn().mockResolvedValue({ data: { user } }),
  }
}

describe('Server actions validation, tenant scoping, and cleanup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects unauthenticated requests across all action modules', async () => {
    mockCreateClient.mockResolvedValue({ auth: makeAuthMock(null) })

    expect((await createClientAction({
      name: 'Carlos',
      email: null,
      phone: null,
      client_type: 'buyer',
      sale_type: null,
      budget_min: null,
      budget_max: null,
      bedrooms_min: null,
      bedrooms_max: null,
      bathrooms_min: null,
      bathrooms_max: null,
      notes: null,
      property_types: null,
      preferred_locations: null,
    })).ok).toBe(false)

    expect((await createPropertyAction({
      title: 'Casa',
      address: null,
      municipality: 'Guaynabo',
      listing_url: null,
      property_type: 'house',
      sale_type: null,
      price: 300_000,
      bedrooms: 3,
      bathrooms: 2,
      notes: null,
    })).ok).toBe(false)

    expect((await createFollowUpAction({
      client_id: CLIENT_ID,
      scheduled_date: '2026-12-25',
    })).ok).toBe(false)

    expect((await deleteDocumentAction(DOC_ID, CLIENT_ID)).ok).toBe(false)
    expect((await updateProfileAction({ name: 'María' })).ok).toBe(false)
    expect((await createTemplateAction({ name: 'A', subject: 'B', body: 'C' })).ok).toBe(false)
  })

  it('validates inputs before hitting the database', async () => {
    mockCreateClient.mockResolvedValue({ auth: makeAuthMock() })

    const badBudget = await createClientAction({
      name: 'Carlos',
      email: null,
      phone: null,
      client_type: 'buyer',
      sale_type: null,
      budget_min: 400_000,
      budget_max: 200_000,
      bedrooms_min: null,
      bedrooms_max: null,
      bathrooms_min: null,
      bathrooms_max: null,
      notes: null,
      property_types: null,
      preferred_locations: null,
    })
    expect(badBudget.ok).toBe(false)

    expect((await deletePropertyAction('invalid-id')).ok).toBe(false)
    expect((await rescheduleFollowUpAction(FOLLOWUP_ID, '25/12/2026')).ok).toBe(false)
    expect((await updateDocumentStatusAction('bad', CLIENT_ID, 'verified')).ok).toBe(false)
    expect((await updateAvatarUrlAction('javascript:alert(1)')).ok).toBe(false)
    expect((await deleteTemplateAction('bad')).ok).toBe(false)
  })

  it('blocks follow-up creation when the client does not belong to the realtor', async () => {
    const insertFollowUp = vi.fn()
    mockCreateClient.mockResolvedValue({
      auth: makeAuthMock(),
      from: vi.fn((table: string) => {
        if (table === 'clients') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  single: vi.fn().mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }),
          }
        }
        return { insert: insertFollowUp }
      }),
    })

    const res = await createFollowUpAction({
      client_id: CLIENT_ID,
      scheduled_date: '2026-12-25',
      notes: 'Llamar',
    })
    expect(res.ok).toBe(false)
    expect(insertFollowUp).not.toHaveBeenCalled()
  })

  it('never passes email inside updateProfileAction when updating an existing profile', async () => {
    const updatePayloadSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })
    mockCreateClient.mockResolvedValue({
      auth: makeAuthMock(),
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: USER_ID } }),
          }),
        }),
        update: updatePayloadSpy,
      })),
    })

    const res = await updateProfileAction({
      name: 'María González',
      phone: '787-555-0100',
      daily_reminder_enabled: true,
    })
    expect(res.ok).toBe(true)
    const updatedFields = updatePayloadSpy.mock.calls[0]?.[0] as Record<string, unknown>
    expect(updatedFields).not.toHaveProperty('email')
    expect(updatedFields.daily_reminder_enabled).toBe(true)
    expect(mockRevalidatePath).toHaveBeenCalledWith('/profile')
  })

  it('removes storage objects when deleting clients and documents', async () => {
    const storageRemove = vi.fn().mockResolvedValue({ error: null })
    mockCreateClient.mockResolvedValue({
      auth: makeAuthMock(),
      storage: {
        from: vi.fn(() => ({ remove: storageRemove })),
      },
      from: vi.fn((table: string) => {
        if (table === 'documents') {
          return {
            select: () => ({
              eq: () => ({
                eq: vi.fn().mockResolvedValue({
                  data: [{ file_url: `${USER_ID}/doc1.pdf` }],
                }),
              }),
            }),
            delete: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      single: vi.fn().mockResolvedValue({
                        data: { id: DOC_ID, file_url: `${USER_ID}/doc2.pdf` },
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            }),
          }
        }
        if (table === 'clients') {
          return {
            delete: () => ({
              eq: () => ({
                eq: () => ({
                  select: () => ({
                    single: vi.fn().mockResolvedValue({
                      data: { id: CLIENT_ID },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }
        }
        throw new Error(`Unexpected table: ${table}`)
      }),
    })

    expect((await deleteClientAction(CLIENT_ID)).ok).toBe(true)
    expect(storageRemove).toHaveBeenCalledWith([`${USER_ID}/doc1.pdf`])

    expect((await deleteDocumentAction(DOC_ID, CLIENT_ID)).ok).toBe(true)
    expect(storageRemove).toHaveBeenCalledWith([`${USER_ID}/doc2.pdf`])
  })

  it('scopes updates and deletes to realtor_id and revalidates paths', async () => {
    const stageEqRealtor = vi.fn().mockReturnValue({
      select: () => ({
        single: vi.fn().mockResolvedValue({ data: { id: CLIENT_ID }, error: null }),
      }),
    })
    const deletePropEqRealtor = vi.fn().mockReturnValue({
      select: () => ({
        single: vi.fn().mockResolvedValue({ data: { id: PROPERTY_ID }, error: null }),
      }),
    })
    const deleteTplEqRealtor = vi.fn().mockReturnValue({
      select: () => ({
        single: vi.fn().mockResolvedValue({ data: { id: TEMPLATE_ID }, error: null }),
      }),
    })

    mockCreateClient.mockResolvedValue({
      auth: makeAuthMock(),
      from: vi.fn((table: string) => {
        if (table === 'clients') {
          return {
            update: () => ({
              eq: () => ({ eq: stageEqRealtor }),
            }),
          }
        }
        if (table === 'properties') {
          return {
            delete: () => ({
              eq: () => ({ eq: deletePropEqRealtor }),
            }),
          }
        }
        if (table === 'email_templates') {
          return {
            delete: () => ({
              eq: () => ({ eq: deleteTplEqRealtor }),
            }),
          }
        }
        throw new Error(`Unexpected table: ${table}`)
      }),
    })

    expect((await updateClientStageAction(CLIENT_ID, 'closed')).ok).toBe(true)
    expect(stageEqRealtor).toHaveBeenCalledWith('realtor_id', USER_ID)

    expect((await deletePropertyAction(PROPERTY_ID)).ok).toBe(true)
    expect(deletePropEqRealtor).toHaveBeenCalledWith('realtor_id', USER_ID)

    expect((await deleteTemplateAction(TEMPLATE_ID)).ok).toBe(true)
    expect(deleteTplEqRealtor).toHaveBeenCalledWith('realtor_id', USER_ID)
    expect(mockRevalidatePath).toHaveBeenCalledWith('/templates')
  })
})
