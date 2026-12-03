import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

interface AuthState { userId: string | null; email: string; profile: Profile | null; loading: boolean; refresh: () => Promise<void> }
const Ctx = createContext<AuthState>({ userId: null, email: '', profile: null, loading: true, refresh: async () => {} })
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [ready, setReady] = useState(false)
  const [profileFor, setProfileFor] = useState<string | null>(null)
  const userId = session?.user.id ?? null

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) }).catch(() => setReady(true))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); setReady(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = async () => {
    if (!userId) { setProfile(null); setProfileFor(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    setProfile(data as Profile | null); setProfileFor(userId)
  }
  useEffect(() => { void refresh() }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  const loading = !ready || userId !== profileFor
  return <Ctx.Provider value={{ userId, email: session?.user.email ?? '', profile: userId ? profile : null, loading, refresh }}>{children}</Ctx.Provider>
}
