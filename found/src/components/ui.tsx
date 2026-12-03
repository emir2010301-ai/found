import { ReactNode } from 'react'
import { STATUS, Status } from '../lib/types'

export const Spinner = () => <div role="status" aria-label="Загрузка" className="mx-auto my-16 h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="card p-10 text-center"><p className="font-bold">{title}</p><div className="mt-2 text-sm text-muted">{children}</div></div>
)
export const ErrorBox = ({ text, retry }: { text: string; retry?: () => void }) => (
  <div className="card border-red-100 p-6 text-center text-sm text-red-700">{text}{retry && <button className="btn-ghost ml-3" onClick={retry}>Повторить</button>}</div>
)
export const Badge = ({ status }: { status: Status }) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[status].cls}`}>{STATUS[status].label}</span>
export const Field = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-semibold">{label}</span>
    {children}
    {hint && <span className="block text-xs text-muted">{hint}</span>}
    {error && <span className="block text-xs font-medium text-red-600">{error}</span>}
  </label>
)
export const Tabs = <T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) => (
  <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1">
    {options.map(([v, l]) => <button key={v} type="button" onClick={() => onChange(v)} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${value === v ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>{l}</button>)}
  </div>
)
