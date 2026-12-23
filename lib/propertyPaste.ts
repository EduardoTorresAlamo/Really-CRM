/**
 * Client-safe parser that separates a pasted listing URL from accompanying WhatsApp/manual text.
 * Returns `{ url }`, `{ text }`, or `{ url, text }` so the API can fetch the URL and also extract
 * details from the surrounding text instead of treating the entire paste as an invalid URL.
 */
export function extractPropertyPasteInput(rawInput: string): {
  url?: string
  text?: string
} {
  const trimmed = rawInput.trim()
  if (!trimmed) return {}

  const urlMatch = trimmed.match(/https?:\/\/[^\s<>"']+/i)
  if (!urlMatch) {
    return { text: trimmed }
  }

  const rawMatchedUrl = urlMatch[0]
  const cleanedUrl = rawMatchedUrl.replace(/[.,;:!?)\]>'"]+$/, '')

  try {
    const parsed = new URL(cleanedUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { text: trimmed }
    }
  } catch {
    return { text: trimmed }
  }

  const remainingText = trimmed
    .replace(rawMatchedUrl, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!remainingText || /^[\s()[\].,;:!?-]+$/.test(remainingText)) {
    return { url: cleanedUrl }
  }

  return { url: cleanedUrl, text: remainingText }
}
