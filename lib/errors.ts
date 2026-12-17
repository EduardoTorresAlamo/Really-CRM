/**
 * Translates technical errors (Supabase Auth, Postgres, SSRF, network, rate limits)
 * into plain, actionable Spanish messages without exposing internal jargon.
 */
export function toFriendlySpanishError(
  err: unknown,
  fallback = 'No se pudo completar la acción. Intenta de nuevo en unos segundos.'
): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : ''

  const msg = raw.toLowerCase()
  if (!msg) return fallback

  if (msg.includes('rate limit') || msg.includes('too many requests') || msg.includes('security purposes')) {
    return 'Hiciste varios intentos seguidos. Espera un minuto antes de volver a intentar.'
  }
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'El correo o la contraseña no coinciden. Verifica tus datos e intenta otra vez.'
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu cuenta todavía no está confirmada. Revisa tu correo para activar el acceso.'
  }
  if (msg.includes('already registered') || msg.includes('already exists') || msg.includes('duplicate')) {
    return 'Ya existe una cuenta registrada con ese correo. Intenta entrar con tu contraseña o enlace.'
  }
  if (msg.includes('signups not allowed') || msg.includes('signup is disabled') || msg.includes('user not found')) {
    return 'Este correo todavía no tiene acceso habilitado. Usa la pestaña "Crear cuenta" con tu código de invitación.'
  }
  if (msg.includes('password') && msg.includes('at least')) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (msg.includes('unauthorized') || msg.includes('not authenticated') || msg.includes('jwt')) {
    return 'Tu sesión expiró. Vuelve a iniciar sesión para continuar.'
  }
  if (msg.includes('invalidkey') || msg.includes('invalid key')) {
    return 'El nombre del archivo tiene caracteres especiales no permitidos. Cámbiale el nombre e intenta de nuevo.'
  }
  if (msg.includes('payload too large') || msg.includes('file size') || msg.includes('too large')) {
    return 'El archivo es muy pesado. El máximo permitido es 10 MB.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('timeout') || msg.includes('abort')) {
    return 'Hubo un problema de conexión. Verifica tu señal e intenta de nuevo.'
  }

  return fallback
}
