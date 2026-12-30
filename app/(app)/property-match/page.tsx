import { redirect } from 'next/navigation'

export default function LegacyPropertyMatchRedirect() {
  redirect('/properties?mode=quick')
}
