import { z } from 'zod'

export const uuidSchema = z.string().uuid('Identificador inválido.')

export const clientTypeEnum = z.enum(['buyer', 'seller'])
export const clientStatusEnum = z.enum(['active', 'inactive', 'closed'])
export const clientStageEnum = z.enum([
  'lead',
  'contacted',
  'showing',
  'negotiation',
  'closed',
  'lost',
])
export const saleTypeEnum = z.enum(['cash', 'loan'])
export const propertyTypeEnum = z.enum([
  'house',
  'condo',
  'apartment',
  'land',
  'commercial',
])
export const propertyStatusEnum = z.enum(['available', 'pending', 'sold', 'archived'])
export const docTypeEnum = z.enum(['id', 'pre_approval_letter', 'contract', 'other'])
export const docStatusEnum = z.enum(['pending', 'received', 'verified'])

/**
 * Parses optional numeric inputs cleanly:
 * empty / whitespace-only strings -> null (never coerced to 0).
 */
export function optionalNumericField(options?: {
  integer?: boolean
  max?: number
  label?: string
}) {
  const label = options?.label ?? 'Este valor'
  return z.preprocess(
    (val) => {
      if (val === null || val === undefined) return null
      if (typeof val === 'string') {
        const trimmed = val.trim().replace(/[$,\s]/g, '')
        if (trimmed === '') return null
        const num = Number(trimmed)
        return Number.isNaN(num) ? Number.NaN : num
      }
      if (typeof val === 'number') return val
      return Number.NaN
    },
    z
      .number({ message: `${label} debe ser un número válido.` })
      .min(0, `${label} no puede ser negativo.`)
      .refine((n) => (options?.integer ? Number.isInteger(n) : true), {
        message: `${label} debe ser un número entero.`,
      })
      .refine((n) => (options?.max != null ? n <= options.max : true), {
        message: `${label} es demasiado alto.`,
      })
      .nullable()
  )
}

const optionalEmailSchema = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? null : typeof val === 'string' ? val.trim() : val),
  z.string().email('Escribe un correo electrónico válido.').max(254, 'El correo es demasiado largo.').nullable().optional()
)

const optionalTrimmedText = (maxLen: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : typeof val === 'string' ? val.trim() : val),
    z.string().max(maxLen, `Máximo ${maxLen} caracteres.`).nullable().optional()
  )

export const clientInputSchema = z
  .object({
    name: z.string().trim().min(1, 'El nombre es obligatorio.').max(120, 'El nombre es demasiado largo.'),
    email: optionalEmailSchema.transform((v) => v ?? null),
    phone: optionalTrimmedText(40).transform((v) => v ?? null),
    client_type: clientTypeEnum,
    status: clientStatusEnum.optional(),
    stage: clientStageEnum.default('lead'),
    sale_type: saleTypeEnum.nullable().optional().transform((v) => v ?? null),
    budget_min: optionalNumericField({ max: 999_999_999, label: 'Presupuesto mínimo' }).optional().transform((v) => v ?? null),
    budget_max: optionalNumericField({ max: 999_999_999, label: 'Presupuesto máximo' }).optional().transform((v) => v ?? null),
    bedrooms_min: optionalNumericField({ integer: true, max: 50, label: 'Cuartos mínimos' }).optional().transform((v) => v ?? null),
    bedrooms_max: optionalNumericField({ integer: true, max: 50, label: 'Cuartos máximos' }).optional().transform((v) => v ?? null),
    bathrooms_min: optionalNumericField({ max: 50, label: 'Baños mínimos' }).optional().transform((v) => v ?? null),
    bathrooms_max: optionalNumericField({ max: 50, label: 'Baños máximos' }).optional().transform((v) => v ?? null),
    notes: optionalTrimmedText(4000).transform((v) => v ?? null),
    property_types: z.array(propertyTypeEnum).nullable().optional().transform((v) => (v && v.length > 0 ? v : null)),
    preferred_locations: z
      .array(z.string().trim().min(1).max(80))
      .max(25, 'Máximo 25 zonas o pueblos.')
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    email_opt_out: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.budget_min != null && data.budget_max != null && data.budget_min > data.budget_max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El presupuesto mínimo no puede ser mayor que el máximo.',
        path: ['budget_min'],
      })
    }
    if (data.bedrooms_min != null && data.bedrooms_max != null && data.bedrooms_min > data.bedrooms_max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El mínimo de cuartos no puede ser mayor que el máximo.',
        path: ['bedrooms_min'],
      })
    }
    if (data.bathrooms_min != null && data.bathrooms_max != null && data.bathrooms_min > data.bathrooms_max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El mínimo de baños no puede ser mayor que el máximo.',
        path: ['bathrooms_min'],
      })
    }
  })

export const propertyInputSchema = z.object({
  title: z.string().trim().min(1, 'Escribe un nombre o sector para identificar la propiedad.').max(140, 'Título demasiado largo.'),
  address: optionalTrimmedText(240).transform((v) => v ?? null),
  municipality: optionalTrimmedText(80).transform((v) => v ?? null),
  listing_url: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : typeof val === 'string' ? val.trim() : val),
    z.string().url('El enlace debe comenzar con http:// o https://').max(2048).nullable().optional().transform((v) => v ?? null)
  ),
  property_type: propertyTypeEnum.default('house'),
  sale_type: saleTypeEnum.nullable().optional().transform((v) => v ?? null),
  price: optionalNumericField({ max: 999_999_999, label: 'Precio' }).optional().transform((v) => v ?? null),
  bedrooms: optionalNumericField({ integer: true, max: 50, label: 'Cuartos' }).optional().transform((v) => v ?? null),
  bathrooms: optionalNumericField({ max: 50, label: 'Baños' }).optional().transform((v) => v ?? null),
  status: propertyStatusEnum.default('available'),
  seller_client_id: uuidSchema.nullable().optional().transform((v) => v ?? null),
  notes: optionalTrimmedText(4000).transform((v) => v ?? null),
  raw_description: optionalTrimmedText(8000).transform((v) => v ?? null),
})

export const followUpInputSchema = z.object({
  client_id: uuidSchema,
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Selecciona una fecha válida.'),
  notes: optionalTrimmedText(2000).transform((v) => v ?? null),
})

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Tu nombre es obligatorio.').max(120, 'Nombre demasiado largo.'),
  phone: optionalTrimmedText(40).transform((v) => v ?? null),
  license_number: optionalTrimmedText(60).transform((v) => v ?? null),
  bio: optionalTrimmedText(1000).transform((v) => v ?? null),
  daily_reminder_enabled: z.boolean().default(false),
  onboarding_completed: z.boolean().optional(),
})

export const templateInputSchema = z.object({
  name: z.string().trim().min(1, 'Escribe un nombre para el mensaje.').max(100),
  subject: z.string().trim().min(1, 'El asunto es obligatorio.').max(200),
  body: z.string().trim().min(1, 'El mensaje no puede estar vacío.').max(8000),
})

export const bulkEmailSchema = z.object({
  clientIds: z.array(uuidSchema).min(1, 'Selecciona al menos un cliente.').max(100, 'Máximo 100 destinatarios por envío.'),
  subject: z.string().trim().min(1, 'El asunto es obligatorio.').max(200, 'El asunto es demasiado largo.'),
  body: z.string().trim().min(1, 'El mensaje es obligatorio.').max(10000, 'El mensaje es demasiado largo.'),
  propertyAddress: optionalTrimmedText(240).transform((v) => v ?? null),
  confirmed: z.literal(true, { message: 'Debes revisar la vista previa y confirmar antes de enviar.' }),
})

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre completo.').max(120),
  email: z.string().trim().email('Escribe un correo electrónico válido.').max(254),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(128),
  phone: optionalTrimmedText(40).transform((v) => v ?? null),
  inviteCode: z.string().trim().min(1, 'El código de invitación es obligatorio.').max(100),
})
