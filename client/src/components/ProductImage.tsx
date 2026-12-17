import { useState } from 'react'
interface Props {
  src?: string | null
  alt: string
  loading?: 'lazy' | 'eager'
  className?: string
}
export default function ProductImage({ src, alt, loading = 'lazy', className = '' }: Props) {
  const [failed, setFailed] = useState<string>()
  const fallback = !src || !src.startsWith('/uploads/') || failed === src
  return (
    <div className={'product-image ' + className + (fallback ? ' image-fallback' : '')}>
      <img
        src={fallback ? '/images/logo-circle.png' : src}
        alt={alt}
        loading={loading}
        onError={() => {
          if (src) setFailed(src)
        }}
      />
    </div>
  )
}
