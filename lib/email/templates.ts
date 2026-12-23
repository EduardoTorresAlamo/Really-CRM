import type { PickableTemplate } from '@/types/emailTemplate'

export interface TemplateVars {
  clientName?: string | null
  propertyAddress?: string | null
}

/**
 * Plantillas predefinidas en español natural de Puerto Rico.
 * Usan prefijo "predefined:" para distinguirse de las plantillas personalizadas.
 */
export const PREDEFINED_TEMPLATES: PickableTemplate[] = [
  {
    id: 'predefined:open-house',
    name: 'Casa abierta (Open House)',
    predefined: true,
    subject: 'Casa abierta este fin de semana — {{propertyAddress}}',
    body:
      'Hola {{clientName}},\n\n' +
      'Este fin de semana tendré una casa abierta en {{propertyAddress}} y pensé enseguida en ti porque va muy bien con lo que estás buscando.\n\n' +
      'Déjame saber si te gustaría pasar a verla y te envío el horario y la ubicación exacta.\n\n' +
      'Un saludo cordial,',
  },
  {
    id: 'predefined:new-listing',
    name: 'Propiedad nueva',
    predefined: true,
    subject: 'Nueva propiedad disponible — {{propertyAddress}}',
    body:
      'Hola {{clientName}},\n\n' +
      'Acaba de salir al mercado una propiedad en {{propertyAddress}} que encaja muy bien con tus preferencias.\n\n' +
      'Si quieres ver fotos, detalles completos o coordinar una visita antes de que reciba ofertas, escríbeme o llámame cuando gustes.\n\n' +
      'Saludos,',
  },
  {
    id: 'predefined:check-in',
    name: 'Seguimiento amigable',
    predefined: true,
    subject: '¿Cómo sigue tu búsqueda de propiedad?',
    body:
      'Hola {{clientName}},\n\n' +
      'Te escribo para saludarte y saber cómo vas con tus planes. Han salido varias opciones nuevas en tu zona de interés y me encantaría ayudarte a revisarlas.\n\n' +
      'Avísame cuando tengas un ratito para conversar o ver propiedades esta semana.\n\n' +
      'Un abrazo,',
  },
  {
    id: 'predefined:birthday',
    name: 'Feliz cumpleaños',
    predefined: true,
    subject: '¡Feliz cumpleaños, {{clientName}}!',
    body:
      'Hola {{clientName}},\n\n' +
      'Paso por aquí rapidito para desearte un muy feliz cumpleaños y un año lleno de salud y alegrías.\n\n' +
      'Como siempre, aquí estoy a la orden para lo que necesites en bienes raíces.\n\n' +
      'Con cariño,',
  },
  {
    id: 'predefined:just-sold',
    name: 'Propiedad vendida en la zona',
    predefined: true,
    subject: 'Se vendió una propiedad cerca — {{propertyAddress}}',
    body:
      'Hola {{clientName}},\n\n' +
      'Acabo de cerrar una venta en {{propertyAddress}}. El movimiento en el área está muy activo, lo cual es una excelente señal si estás pensando en vender o comprar pronto.\n\n' +
      'Si deseas que revisemos números o el valor actual de tu propiedad sin compromiso, estoy a tu disposición.\n\n' +
      'Saludos cordiales,',
  },
]

/** Returns true when a subject or body still references {{propertyAddress}}. */
export function usesPropertyAddressToken(text: string): boolean {
  return /\{\{\s*propertyAddress\s*\}\}/i.test(text)
}

/**
 * Replaces {{clientName}} and {{propertyAddress}} placeholders safely.
 * Never silently substitutes {{propertyAddress}} with generic English text like "the property":
 * when propertyAddress is empty, leaves {{propertyAddress}} intact so UI/API validation catches it.
 */
export function applyTemplate(text: string, vars: TemplateVars): string {
  const clientName = vars.clientName?.trim() || 'estimado(a) cliente'
  const propertyAddress = vars.propertyAddress?.trim()

  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    if (key === 'clientName') return clientName
    if (key === 'propertyAddress') {
      return propertyAddress ? propertyAddress : match
    }
    return match
  })
}
