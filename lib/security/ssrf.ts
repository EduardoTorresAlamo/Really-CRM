import { lookup } from 'dns/promises'
import net from 'net'

/** Thrown when a URL is rejected by the SSRF guard. Callers map this to a 400. */
export class SsrfError extends Error {}

/** Hostnames that never point anywhere safe to fetch. */
const BLOCKED_HOSTNAMES = new Set(['localhost', 'metadata.google.internal'])

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return true
  }
  const [a, b] = parts
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true // link-local / cloud metadata 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true // RFC 1918
  if (a === 192 && b === 168) return true // RFC 1918
  if (a === 100 && b >= 64 && b <= 127) return true // CGNAT 100.64.0.0/10
  if (a === 192 && b === 0) return true // IETF protocol / TEST-NET-1
  if (a >= 224) return true // multicast & reserved 224.0.0.0/4+
  return false
}

/**
 * Expands an IPv6 address (with optional :: compression or embedded dotted-quad IPv4)
 * into eight 16-bit integer hextets. Returns null on malformed input.
 */
function parseIpv6Hextets(ip: string): number[] | null {
  const noZone = ip.split('%')[0].toLowerCase()
  const halves = noZone.split('::')
  if (halves.length > 2) return null

  const parseSide = (side: string): number[] | null => {
    if (!side) return []
    const tokens = side.split(':')
    const out: number[] = []
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]
      if (token.includes('.')) {
        // Dotted-quad IPv4 suffix is only valid in the last token
        if (i !== tokens.length - 1 || !net.isIPv4(token)) return null
        const [a, b, c, d] = token.split('.').map(Number)
        out.push((a << 8) | b, (c << 8) | d)
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null
        out.push(Number.parseInt(token, 16))
      }
    }
    return out
  }

  const left = parseSide(halves[0])
  if (!left) return null

  if (halves.length === 1) {
    return left.length === 8 ? left : null
  }

  const right = parseSide(halves[1])
  if (!right) return null

  const missing = 8 - (left.length + right.length)
  if (missing < 1) return null

  return [...left, ...new Array<number>(missing).fill(0), ...right]
}

/**
 * True when `ip` is loopback, private, link-local, CGNAT, multicast, IPv4-mapped/compatible
 * private IPv6, NAT64, or cloud metadata. Unknown/malformed addresses fail closed.
 */
export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    return isPrivateIpv4(ip)
  }

  if (net.isIPv6(ip)) {
    const h = parseIpv6Hextets(ip)
    if (!h) return true // fail closed

    // :: (unspecified) and ::1 (loopback)
    if (h.slice(0, 7).every((x) => x === 0) && (h[7] === 0 || h[7] === 1)) {
      return true
    }

    // ::ffff:0:0/96 (IPv4-mapped IPv6, including hex-normalized ::ffff:a9fe:a9fe)
    // and ::0:0/96 (IPv4-compatible IPv6)
    const isV4Mapped = h.slice(0, 5).every((x) => x === 0) && h[5] === 0xffff
    const isV4Compat = h.slice(0, 6).every((x) => x === 0)
    if (isV4Mapped || isV4Compat) {
      const ipv4 = `${h[6] >> 8}.${h[6] & 0xff}.${h[7] >> 8}.${h[7] & 0xff}`
      return isPrivateIpv4(ipv4)
    }

    // 64:ff9b::/96 (NAT64) & 64:ff9b:1::/48
    if (h[0] === 0x0064 && h[1] === 0xff9b) {
      const ipv4 = `${h[6] >> 8}.${h[6] & 0xff}.${h[7] >> 8}.${h[7] & 0xff}`
      return isPrivateIpv4(ipv4)
    }

    // fc00::/7 (Unique local IPv6)
    if ((h[0] & 0xfe00) === 0xfc00) return true

    // fe80::/10 (Link-local IPv6: fe80..febf)
    if ((h[0] & 0xffc0) === 0xfe80) return true

    // ff00::/8 (Multicast)
    if ((h[0] & 0xff00) === 0xff00) return true

    return false
  }

  return true
}

/**
 * Validates that `rawUrl` is a plain http(s) URL whose host does not resolve to a
 * private/loopback/metadata address. Throws SsrfError on any violation.
 */
export async function assertUrlAllowed(rawUrl: string): Promise<void> {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new SsrfError('El enlace no tiene un formato válido.')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SsrfError('Solo se permiten enlaces que empiecen con http:// o https://.')
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new SsrfError('Ese enlace no apunta a un sitio público válido.')
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new SsrfError('Ese enlace apunta a una dirección privada no permitida.')
    }
    return
  }

  const records = await lookup(host, { all: true })
  if (records.length === 0) {
    throw new SsrfError('No se pudo encontrar la dirección de ese enlace.')
  }
  for (const { address } of records) {
    if (isPrivateIp(address)) {
      throw new SsrfError('Ese enlace apunta a una dirección privada no permitida.')
    }
  }
}
