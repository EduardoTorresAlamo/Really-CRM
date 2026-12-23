import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const {
  mockCreateClient,
  mockCreateServiceRoleClient,
  mockIsEmailServiceConfigured,
  mockSendClientEmailsBatch,
  mockCheckPersistentRateLimit,
} = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockCreateServiceRoleClient: vi.fn(),
  mockIsEmailServiceConfigured: vi.fn<() => boolean>(),
  mockSendClientEmailsBatch: vi.fn(),
  mockCheckPersistentRateLimit: vi.fn<() => Promise<boolean>>(),
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: mockCreateClient }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: mockCreateServiceRoleClient,
}))
vi.mock('@/lib/resend/sendClientEmail', () => ({
  isEmailServiceConfigured: mockIsEmailServiceConfigured,
  sendClientEmailsBatch: mockSendClientEmailsBatch,
}))
vi.mock('@/lib/rateLimit', () => ({
  checkPersistentRateLimit: mockCheckPersistentRateLimit,
}))

import { POST } from '@/app/api/bulk-email/route'

const USER_ID = '00000000-0000-4000-8000-000000000010'
const CLIENT_ID = '00000000-0000-4000-8000-000000000001'
const CLIENT_ID_2 = '00000000-0000-4000-8000-000000000002'

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost:3000/api/bulk-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function makeUserSupabase(options?: {
  user?: { id: string; email: string } | null
  clients?: Array<{
    id: string
    name: string
    email: string | null
    email_opt_out: boolean
  }>
  realtorTodayCount?: number
  realtorCountError?: { code?: string; message: string } | null
}) {
  const historyInsert = vi.fn().mockResolvedValue({ error: null })
  const logInsert = vi.fn().mockResolvedValue({ error: null })
  const user =
    options && 'user' in options ? options.user : { id: USER_ID, email: 'maria@example.com' }

  const supabase = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    from: vi.fn((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              single: vi.fn().mockResolvedValue({
                data: { name: 'María González', email: 'maria@example.com' },
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'clients') {
        return {
          select: () => ({
            eq: () => ({
              in: vi.fn().mockResolvedValue({
                data: options?.clients ?? [
                  {
                    id: CLIENT_ID,
                    name: 'Carlos Rivera',
                    email: 'carlos@example.com',
                    email_opt_out: false,
                  },
                ],
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'email_send_logs') {
        return {
          select: () => ({
            eq: () => ({
              gte: vi.fn().mockResolvedValue({
                count: options?.realtorTodayCount ?? 0,
                error: options?.realtorCountError ?? null,
              }),
            }),
          }),
          insert: logInsert,
        }
      }
      if (table === 'client_history') {
        return { insert: historyInsert }
      }
      throw new Error(`Unexpected table: ${table}`)
    }),
  }

  return { supabase, historyInsert, logInsert }
}

function makeServiceSupabase(
  globalTodayCount: number | null,
  globalCountError: { code?: string; message: string } | null = null
) {
  const gte = vi.fn().mockResolvedValue({ count: globalTodayCount, error: globalCountError })
  const select = vi.fn().mockReturnValue({ gte })
  const from = vi.fn().mockReturnValue({ select })
  return { client: { from }, from, select, gte }
}

describe('POST /api/bulk-email', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsEmailServiceConfigured.mockReturnValue(true)
    mockCheckPersistentRateLimit.mockResolvedValue(false)
    mockSendClientEmailsBatch.mockResolvedValue({ succeededIndices: [0], failedIndices: [] })
  })

  it('returns 401 when unauthenticated', async () => {
    const { supabase } = makeUserSupabase({ user: null })
    mockCreateClient.mockResolvedValue(supabase)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    expect(res.status).toBe(401)
  })

  it('returns 503 when email service is unconfigured', async () => {
    const { supabase } = makeUserSupabase()
    mockCreateClient.mockResolvedValue(supabase)
    mockIsEmailServiceConfigured.mockReturnValue(false)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    expect(res.status).toBe(503)
  })

  it('returns 429 when rate limited', async () => {
    const { supabase } = makeUserSupabase()
    mockCreateClient.mockResolvedValue(supabase)
    mockCheckPersistentRateLimit.mockResolvedValue(true)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    expect(res.status).toBe(429)
  })

  it('returns 400 when confirmation is missing or propertyAddress token is unresolved', async () => {
    const { supabase } = makeUserSupabase()
    mockCreateClient.mockResolvedValue(supabase)

    const unconfirmed = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: false,
      })
    )
    expect(unconfirmed.status).toBe(400)

    const missingAddress = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Propiedad en {{propertyAddress}}',
        body: 'Te comparto detalles.',
        confirmed: true,
      })
    )
    expect(missingAddress.status).toBe(400)
  })

  it('returns 400 when all selected recipients are opted out or missing email', async () => {
    const { supabase } = makeUserSupabase({
      clients: [
        { id: CLIENT_ID, name: 'Ana', email: null, email_opt_out: false },
        { id: CLIENT_ID_2, name: 'Luis', email: 'luis@example.com', email_opt_out: true },
      ],
    })
    mockCreateClient.mockResolvedValue(supabase)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID, CLIENT_ID_2],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    const json = (await res.json()) as { skippedNoEmail: number; skippedOptOut: number }
    expect(res.status).toBe(400)
    expect(json.skippedNoEmail).toBe(1)
    expect(json.skippedOptOut).toBe(1)
  })

  it('enforces per-realtor daily cap of 20 emails', async () => {
    const { supabase } = makeUserSupabase({ realtorTodayCount: 20 })
    mockCreateClient.mockResolvedValue(supabase)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    expect(res.status).toBe(429)
    expect(mockSendClientEmailsBatch).not.toHaveBeenCalled()
  })

  it('enforces global 70-email cap via service-role client even when realtorTodayCount is 0', async () => {
    const { supabase } = makeUserSupabase({ realtorTodayCount: 0 })
    const service = makeServiceSupabase(70)
    mockCreateClient.mockResolvedValue(supabase)
    mockCreateServiceRoleClient.mockReturnValue(service.client)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    expect(res.status).toBe(429)
    expect(service.from).toHaveBeenCalledWith('email_send_logs')
    expect(service.select).toHaveBeenCalledWith('id', { count: 'exact', head: true })
    expect(mockSendClientEmailsBatch).not.toHaveBeenCalled()
  })

  it('fails closed with 503 when service-role client is unavailable for global cap', async () => {
    const { supabase } = makeUserSupabase({ realtorTodayCount: 0 })
    mockCreateClient.mockResolvedValue(supabase)
    mockCreateServiceRoleClient.mockReturnValue(null)
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Hola',
        body: 'Mensaje',
        confirmed: true,
      })
    )
    errSpy.mockRestore()
    expect(res.status).toBe(503)
    expect(mockSendClientEmailsBatch).not.toHaveBeenCalled()
  })

  it('sends emails and writes history and send logs on success', async () => {
    const { supabase, historyInsert, logInsert } = makeUserSupabase({ realtorTodayCount: 2 })
    const service = makeServiceSupabase(15)
    mockCreateClient.mockResolvedValue(supabase)
    mockCreateServiceRoleClient.mockReturnValue(service.client)

    const res = await POST(
      makeRequest({
        clientIds: [CLIENT_ID],
        subject: 'Propiedad en {{propertyAddress}}',
        body: 'Hola {{clientName}}',
        propertyAddress: 'Guaynabo',
        confirmed: true,
      })
    )
    const json = (await res.json()) as { sent: number; failed: number }

    expect(res.status).toBe(200)
    expect(json.sent).toBe(1)
    expect(json.failed).toBe(0)
    expect(mockSendClientEmailsBatch).toHaveBeenCalledWith([
      expect.objectContaining({
        to: 'carlos@example.com',
        subject: 'Propiedad en Guaynabo',
        body: 'Hola Carlos Rivera',
      }),
    ])
    expect(historyInsert).toHaveBeenCalledTimes(1)
    expect(logInsert).toHaveBeenCalledTimes(1)
  })
})
