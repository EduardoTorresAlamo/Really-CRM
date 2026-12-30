import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser } from '@/lib/supabase/auth'
import TemplatesManager from '@/components/templates/TemplatesManager'
import type { EmailTemplate } from '@/types/emailTemplate'

export const dynamic = 'force-dynamic'

export default async function TemplatesPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const { data: templates } = await supabase
    .from('email_templates')
    .select('*')
    .eq('realtor_id', user.id)
    .order('name', { ascending: true })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-normal text-ink sm:text-[2rem]">Mensajes guardados</h1>
        <p className="mt-1 text-sm text-ink-subtle">
          Correos listos para personalizar con el nombre del cliente o la dirección.
        </p>
      </div>

      <TemplatesManager
        initialTemplates={(templates ?? []) as EmailTemplate[]}
        realtorId={user.id}
      />
    </div>
  )
}
