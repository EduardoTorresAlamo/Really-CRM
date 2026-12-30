'use client'

import { useRef, useState } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { uploadFile } from '@/lib/storage/uploadFile'
import { updateAvatarUrlAction } from '@/app/actions/profile'
import { toast } from 'sonner'
import { Camera } from 'lucide-react'

interface AvatarUploadProps {
  userId: string
  currentUrl: string | null
  name: string
  onUpload: (url: string) => void
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_AVATAR_BYTES = 5 * 1024 * 1024

/** Resizes and compresses an uploaded image to a 256×256 WebP File to keep Storage tiny and fixed-path. */
async function compressAvatarToWebP(file: File): Promise<File> {
  if (typeof document === 'undefined') return file
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = objectUrl
    })

    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    const minSide = Math.min(img.width, img.height)
    const sx = (img.width - minSide) / 2
    const sy = (img.height - minSide) / 2
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85)
    )
    if (!blob) return file
    return new File([blob], 'avatar.webp', { type: 'image/webp' })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export default function AvatarUpload({
  userId,
  currentUrl,
  name,
  onUpload,
}: AvatarUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState<string | null>(currentUrl)
  const inputRef = useRef<HTMLInputElement>(null)

  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'YO'

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error('Elige una foto JPG, PNG o WebP.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('La foto debe pesar menos de 5 MB.')
      e.target.value = ''
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setPreview(previewUrl)
    setUploading(true)

    try {
      const compressed = await compressAvatarToWebP(file)
      const ext = compressed.type === 'image/webp' ? 'webp' : file.name.split('.').pop() || 'jpg'
      const path = `${userId}/avatar.${ext}`
      const publicUrl = await uploadFile('avatars', path, compressed)

      const saveRes = await updateAvatarUrlAction(publicUrl)
      if (!saveRes.ok) {
        toast.error(saveRes.error)
        setPreview(currentUrl)
        return
      }

      onUpload(publicUrl)
      toast.success('Foto actualizada y guardada')
    } catch {
      toast.error('No se pudo subir la foto. Intenta otra vez.')
      setPreview(currentUrl)
    } finally {
      URL.revokeObjectURL(previewUrl)
      setUploading(false)
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar className="h-20 w-20">
          <AvatarImage src={preview ?? undefined} alt={name} />
          <AvatarFallback className="text-xl">{initials}</AvatarFallback>
        </Avatar>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface shadow-sm transition-colors hover:bg-hairline-soft"
          aria-label="Cambiar foto de perfil"
        >
          <Camera className="h-4 w-4 text-ink-subtle" />
        </button>
      </div>
      <div className="space-y-1">
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? 'Subiendo foto…' : 'Cambiar foto'}
        </Button>
        <p className="text-xs text-ink-subtle">JPG, PNG o WebP (máx. 5 MB)</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  )
}
