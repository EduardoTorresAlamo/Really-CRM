import { describe, expect, it } from 'vitest'
import { assertUrlAllowed, isPrivateIp, SsrfError } from '@/lib/security/ssrf'

describe('SSRF protection & IPv6/IPv4-mapped hardening', () => {
  it('blocks private IPv4 ranges and cloud metadata', () => {
    expect(isPrivateIp('127.0.0.1')).toBe(true)
    expect(isPrivateIp('10.0.0.5')).toBe(true)
    expect(isPrivateIp('172.16.0.1')).toBe(true)
    expect(isPrivateIp('172.31.255.254')).toBe(true)
    expect(isPrivateIp('192.168.1.10')).toBe(true)
    expect(isPrivateIp('169.254.169.254')).toBe(true)
    expect(isPrivateIp('100.64.0.1')).toBe(true)
    expect(isPrivateIp('0.0.0.0')).toBe(true)
    expect(isPrivateIp('224.0.0.1')).toBe(true)
  })

  it('blocks IPv4-mapped IPv6 both in dotted and hex-normalized forms', () => {
    // WHATWG new URL('http://[::ffff:169.254.169.254]/').hostname -> '[::ffff:a9fe:a9fe]'
    expect(isPrivateIp('::ffff:169.254.169.254')).toBe(true)
    expect(isPrivateIp('::ffff:a9fe:a9fe')).toBe(true)
    expect(isPrivateIp('::ffff:7f00:1')).toBe(true)
    expect(isPrivateIp('::ffff:0a00:1')).toBe(true)
    expect(isPrivateIp('::ffff:c0a8:101')).toBe(true)
    expect(isPrivateIp('::1')).toBe(true)
    expect(isPrivateIp('::')).toBe(true)
    expect(isPrivateIp('fe80::1')).toBe(true)
    expect(isPrivateIp('fe90::1')).toBe(true)
    expect(isPrivateIp('febf::1')).toBe(true)
    expect(isPrivateIp('fc00::1')).toBe(true)
    expect(isPrivateIp('fd12:3456::1')).toBe(true)
    expect(isPrivateIp('64:ff9b::169.254.169.254')).toBe(true)
  })

  it('allows public IPv4 and IPv6 addresses', () => {
    expect(isPrivateIp('8.8.8.8')).toBe(false)
    expect(isPrivateIp('1.1.1.1')).toBe(false)
    expect(isPrivateIp('::ffff:0101:0101')).toBe(false)
    expect(isPrivateIp('2606:4700:4700::1111')).toBe(false)
  })

  it('rejects blocked URLs and schemes via assertUrlAllowed', async () => {
    await expect(assertUrlAllowed('http://[::ffff:169.254.169.254]/latest/meta-data')).rejects.toThrow(SsrfError)
    await expect(assertUrlAllowed('http://127.0.0.1:3000/api')).rejects.toThrow(SsrfError)
    await expect(assertUrlAllowed('http://localhost/admin')).rejects.toThrow(SsrfError)
    await expect(assertUrlAllowed('file:///etc/passwd')).rejects.toThrow(SsrfError)
    await expect(assertUrlAllowed('ftp://example.com/file')).rejects.toThrow(SsrfError)
  })
})
