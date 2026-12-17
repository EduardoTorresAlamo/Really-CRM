import type {
  ClientStage,
  ClientStatus,
  ClientType,
  PropertyType,
  SaleType,
} from '@/types/client'
import type { DocStatus, DocType } from '@/types/document'
import type { PropertyStatus } from '@/types/property'

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  buyer: 'Comprador',
  seller: 'Vendedor',
}

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  active: 'Activo',
  inactive: 'En pausa',
  closed: 'Cerrado',
}

export const CLIENT_STAGE_LABELS: Record<ClientStage, string> = {
  lead: 'Nuevo',
  contacted: 'Contactado',
  showing: 'Viendo propiedades',
  negotiation: 'En negociación',
  closed: 'Cerrado',
  lost: 'En pausa',
}

export const CLIENT_STAGE_OPTIONS: { value: ClientStage; label: string }[] = [
  { value: 'lead', label: 'Nuevo' },
  { value: 'contacted', label: 'Contactado' },
  { value: 'showing', label: 'Viendo propiedades' },
  { value: 'negotiation', label: 'En negociación' },
  { value: 'closed', label: 'Cerrado' },
  { value: 'lost', label: 'En pausa' },
]

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  house: 'Casa',
  condo: 'Condominio',
  apartment: 'Apartamento',
  land: 'Terreno',
  commercial: 'Comercial',
}

export const PROPERTY_TYPE_OPTIONS: { value: PropertyType; label: string }[] = [
  { value: 'house', label: 'Casa' },
  { value: 'condo', label: 'Condominio' },
  { value: 'apartment', label: 'Apartamento' },
  { value: 'land', label: 'Terreno' },
  { value: 'commercial', label: 'Comercial' },
]

export const SALE_TYPE_LABELS: Record<SaleType, string> = {
  cash: 'Efectivo (Cash)',
  loan: 'Préstamo',
}

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  id: 'Identificación (ID)',
  pre_approval_letter: 'Carta de precualificación',
  contract: 'Contrato',
  other: 'Otro documento',
}

export const DOC_STATUS_LABELS: Record<DocStatus, string> = {
  pending: 'Pendiente',
  received: 'Recibido',
  verified: 'Verificado',
}

export const PROPERTY_STATUS_LABELS: Record<PropertyStatus, string> = {
  available: 'Disponible',
  pending: 'En opción',
  sold: 'Vendida',
  archived: 'Archivada',
}

export const PROPERTY_STATUS_OPTIONS: { value: PropertyStatus; label: string }[] = [
  { value: 'available', label: 'Disponible' },
  { value: 'pending', label: 'En opción' },
  { value: 'sold', label: 'Vendida' },
  { value: 'archived', label: 'Archivada' },
]

/** Maps a client stage to the coherent legacy client status so KPIs and filters stay aligned. */
export function stageToClientStatus(stage: ClientStage): ClientStatus {
  if (stage === 'closed') return 'closed'
  if (stage === 'lost') return 'inactive'
  return 'active'
}
