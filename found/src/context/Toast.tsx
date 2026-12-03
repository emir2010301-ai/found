import { createContext, ReactNode, useCallback, useContext, useState } from 'react'
import { errorText } from '../lib/utils'

type T = { id: number; text: string; bad: boolean }
const Ctx = createContext({ ok: (_: string) => {}, fail: (_: unknown) => {} })
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<T[]>([])
  const push = useCallback((text: string, bad: boolean) => {
    const id = Date.now() + Math.random()
    setList(l => [...l, { id, text, bad }])
    setTimeout(() => setList(l => l.filter(x => x.id !== id)), 5000)
  }, [])
  const ok = useCallback((t: string) => push(t, false), [push])
  const fail = useCallback((e: unknown) => push(errorText(e), true), [push])
  return (
    <Ctx.Provider value={{ ok, fail }}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 space-y-2">
        {list.map(t => (
          <div key={t.id} className={`animate-rise rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lift sm:max-w-sm ${t.bad ? 'bg-red-600' : 'bg-ink'}`}>{t.text}</div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
