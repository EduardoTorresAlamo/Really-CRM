import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

const { mockCreateServiceRoleClient } = vi.hoisted(() => ({
  mockCreateServiceRoleClient: vi.fn<() => SupabaseClient | null>(),
}))

vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: mockCreateServiceRoleClient,
}))

import { checkPersistentRateLimit, resetRateLimitStore } from '@/lib/rateLimit'

describe('Persistent rate limiting via service-role RPC', () => {
  beforeEach(() => {
    resetRateLimitStore()
    mockCreateServiceRoleClient.mockReset()
  })

  it('calls check_rate_limit on the service-role client and maps boolean results', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: false, error: null })
    mockCreateServiceRoleClient.mockReturnValue({ rpc } as unknown as SupabaseClient)

    const allowed = await checkPersistentRateLimit('bulk-email:user-1', 1, 10)
    const blocked = await checkPersistentRateLimit('bulk-email:user-1', 1, 10)

    expect(allowed).toBe(false)
    expect(blocked).toBe(true)
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(rpc).toHaveBeenNthCalledWith(1, 'check_rate_limit', {
      p_key: 'bulk-email:user-1',
      p_limit: 1,
      p_window_seconds: 10,
    })
  })

  it('falls back to in-memory limiter when service-role client is unavailable', async () => {
    mockCreateServiceRoleClient.mockReturnValue(null)

    expect(await checkPersistentRateLimit('test:fallback', 1, 60)).toBe(false)
    expect(await checkPersistentRateLimit('test:fallback', 1, 60)).toBe(true)
  })

  it('falls back to in-memory limiter when RPC returns an error or throws', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } })
      .mockRejectedValueOnce(new Error('network error'))
    mockCreateServiceRoleClient.mockReturnValue({ rpc } as unknown as SupabaseClient)

    expect(await checkPersistentRateLimit('test:rpc-error', 1, 60)).toBe(false)
    expect(await checkPersistentRateLimit('test:rpc-error', 1, 60)).toBe(true)
  })
})
