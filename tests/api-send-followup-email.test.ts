import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const {
  mockCreateClient,
  mockIsEmailServiceConfigured,
  mockSendFollowUpEmail,
  mockCheckPersistentRateLimit,
} = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockIsEmailServiceConfigured: vi.fn<() => boolean>(),
  mockSendFollowUpEmail: vi.fn(),
  mockCheckPersistentRateLimit: vi.fn<() => Promise<boolean>>(),
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: mockCreateClient }))
vi.mock('@/lib/resend/sendClientEmail', () => ({
  isEmailServiceConfigured: mockIsEmailServiceConfigured,
}))
vi.mock('@/lib/resend/sendFollowUpEmail', () => ({
  sendFollowUpEmail: mockSendFollowUpEmail,
}))
vi.mock('@/lib/rateLimit', () => ({
  checkPersistentRateLimit: mockCheckPersistentRateLimit,
}))

import { POST } from '@/app/api/send-followup-email/route'

const USER_ID = '00000000-0000-4000-8000-000000000010'
const FOLLOWUP_ID = '00000000-0000-4000-8000-000000000020'
const CLIENT_ID = '00000000-0000-4000-8000-000000000001'

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost:3000/api/send-followup-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function makeSupabase(options?: {
  user?: { id: string; email: string } | null
  followUp?: Record<string, unknown> | null
}) {
  const user =
    options && 'user' in options ? options.user : { id: USER_ID, email: 'maria@example.com' }
  const updateEqRealtor = vi.fn().mockResolvedValue({ error: null })
  const updateEqId = vi.fn().mockReturnValue({ eq: updateEqRealtor })
  const update = vi.fn().mockReturnValue({ eq: updateEqId })

  return {
    update,
    updateEqId,
    updateEqRealtor,
    client: {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user } }),
      },
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: vi.fn().mockResolvedValue({
                data: options && 'followUp' in options ? options.followUp : {
                  id: FOLLOWUP_ID,
                  scheduled_date: '2026-12-20',
                  notes: 'Llamar luego del showing',
                  clients: { id: CLIENT_ID, name: 'Carlos Rivera' },
                  profiles: { name: 'María González', email: 'maria@example.com' },
                },
                error: options?.followUp === null ? { message: 'not found' } : null,
              }),
            }),
          }),
        }),
        update,
      })),
    },
  }
}

describe('POST /api/send-followup-email', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsEmailServiceConfigured.mockReturnValue(true)
    mockCheckPersistentRateLimit.mockResolvedValue(false)
    mockSendFollowUpEmail.mockResolvedValue(undefined)
  })

  it('returns 401 when unauthenticated', async () => {
    mockCreateClient.mockResolvedValue(makeSupabase({ user: null }).client)
    const res = await POST(makeRequest({ followUpId: FOLLOWUP_ID }))
    expect(res.status).toBe(401)
  })

  it('returns 429 when rate limited', async () => {
    mockCreateClient.mockResolvedValue(makeSupabase().client)
    mockCheckPersistentRateLimit.mockResolvedValue(true)
    const res = await POST(makeRequest({ followUpId: FOLLOWUP_ID }))
    expect(res.status).toBe(429)
  })

  it('returns 400 for invalid UUID', async () => {
    mockCreateClient.mockResolvedValue(makeSupabase().client)
    const res = await POST(makeRequest({ followUpId: 'not-a-uuid' }))
    expect(res.status).toBe(400)
  })

  it('returns 404 when follow-up is missing or belongs to another realtor', async () => {
    mockCreateClient.mockResolvedValue(makeSupabase({ followUp: null }).client)
    const res = await POST(makeRequest({ followUpId: FOLLOWUP_ID }))
    expect(res.status).toBe(404)
  })

  it('sends the reminder and marks email_sent=true scoped to realtor_id', async () => {
    const sb = makeSupabase()
    mockCreateClient.mockResolvedValue(sb.client)

    const res = await POST(makeRequest({ followUpId: FOLLOWUP_ID }))
    expect(res.status).toBe(200)
    expect(mockSendFollowUpEmail).toHaveBeenCalledTimes(1)
    expect(sb.update).toHaveBeenCalledWith({ email_sent: true })
    expect(sb.updateEqId).toHaveBeenCalledWith('id', FOLLOWUP_ID)
    expect(sb.updateEqRealtor).toHaveBeenCalledWith('realtor_id', USER_ID)
  })
})
