import { useCallback, useEffect, useRef, useState } from 'react'
import { errorText } from './utils'

export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const run = useRef(0)
  const load = useCallback(async (silent = false) => {
    const id = ++run.current
    if (!silent) setLoading(true)
    try {
      const d = await fn()
      if (id === run.current) { setData(d); setError('') }
    } catch (e) {
      if (id === run.current) setError(errorText(e))
    } finally {
      if (id === run.current) setLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { void load() }, [load])
  return { data, error, loading, reload: () => load(true) }
}

/** Разворачивает ответ Supabase, бросая ошибку. */
export async function unwrap<T = unknown>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await q
  if (error) throw error
  return data as T
}
