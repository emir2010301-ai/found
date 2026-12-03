import { useEffect, useState } from 'react'
import { supabase, BUCKET } from '../lib/supabase'

/** Фото из приватного хранилища по временной ссылке; доступ проверяет RLS. */
export default function Photo({ path, icon, alt, className = '' }: { path: string | null; icon: string; alt: string; className?: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let live = true
    setUrl('')
    if (path) supabase.storage.from(BUCKET).createSignedUrl(path, 3600).then(({ data }) => { if (live && data) setUrl(data.signedUrl) })
    return () => { live = false }
  }, [path])
  return url
    ? <img src={url} alt={alt} loading="lazy" className={`object-cover ${className}`} />
    : <div aria-hidden className={`flex items-center justify-center bg-neutral-100 text-5xl ${className}`}>{icon}</div>
}
