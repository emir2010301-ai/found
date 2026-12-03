import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './Auth'
import { useToast } from './Toast'

const Ctx = createContext({ ids: new Set<string>(), toggle: (_: string) => {} })
export const useFavorites = () => useContext(Ctx)

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth()
  const { ok, fail } = useToast()
  const [ids, setIds] = useState(new Set<string>())
  useEffect(() => {
    setIds(new Set())
    if (userId) supabase.from('favorites').select('item_id').then(({ data }) => setIds(new Set((data ?? []).map((r: { item_id: string }) => r.item_id))))
  }, [userId])
  const toggle = async (id: string) => {
    const on = ids.has(id)
    const { error } = on ? await supabase.from('favorites').delete().eq('item_id', id) : await supabase.from('favorites').insert({ item_id: id })
    if (error) return fail(error)
    setIds(s => { const n = new Set(s); on ? n.delete(id) : n.add(id); return n })
    ok(on ? 'Убрано из избранного' : 'Добавлено в избранное')
  }
  return <Ctx.Provider value={{ ids, toggle }}>{children}</Ctx.Provider>
}
