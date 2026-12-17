'use client'

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useTransition } from 'react'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'

export default function ClientFilters() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    }
  }, [])

  const search = searchParams.get('search') ?? ''
  const status = searchParams.get('status') ?? ''
  const type = searchParams.get('type') ?? ''

  const updateParams = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString())
      // Always reset pagination to page 1 when filters or search change
      params.delete('page')
      Object.entries(updates).forEach(([key, value]) => {
        if (value) params.set(key, value)
        else params.delete(key)
      })
      const qs = params.toString()
      startTransition(() => {
        router.push(qs ? `${pathname}?${qs}` : pathname)
      })
    },
    [router, pathname, searchParams]
  )

  const statusOptions = [
    { value: '', label: 'Todos' },
    { value: 'active', label: 'Activos' },
    { value: 'inactive', label: 'En pausa' },
    { value: 'closed', label: 'Cerrados' },
  ]

  const typeOptions = [
    { value: '', label: 'Todos' },
    { value: 'buyer', label: 'Compradores' },
    { value: 'seller', label: 'Vendedores' },
  ]

  return (
    <div className="space-y-3">
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
          aria-hidden
        />
        <Input
          type="search"
          inputMode="search"
          aria-label="Buscar clientes"
          placeholder="Buscar por nombre…"
          defaultValue={search}
          onChange={(e) => {
            const val = e.target.value
            if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
            searchTimeoutRef.current = setTimeout(() => updateParams({ search: val }), 300)
          }}
          className="pl-9"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-ink-subtle">Tipo:</span>
          {typeOptions.map((opt) => (
            <button
              key={opt.value || 'all-types'}
              type="button"
              onClick={() => updateParams({ type: opt.value })}
              className={`min-h-11 md:min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                type === opt.value
                  ? 'border-ink bg-ink text-white'
                  : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-ink-subtle">Estado:</span>
          {statusOptions.map((opt) => (
            <button
              key={opt.value || 'all-status'}
              type="button"
              onClick={() => updateParams({ status: opt.value })}
              className={`min-h-11 md:min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                status === opt.value
                  ? 'border-ink bg-ink text-white'
                  : 'border-hairline bg-surface text-ink hover:bg-hairline-soft'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
