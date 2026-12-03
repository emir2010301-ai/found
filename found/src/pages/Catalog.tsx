import { FormEvent, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Category, Item, ITEM_SELECT } from '../lib/types'
import { unwrap, useQuery } from '../lib/useQuery'
import { useAuth } from '../context/Auth'
import { Grid } from '../components/ItemCard'
import { Empty, ErrorBox, Field, Spinner, Tabs } from '../components/ui'

const PAGE = 12
const LS = 'found-searches'
const readLocal = (): string[] => { try { const v = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
const writeLocal = (v: string[]) => { try { localStorage.setItem(LS, JSON.stringify(v)) } catch { /* хранилище недоступно */ } }
const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`

export default function Catalog() {
  const [p, setP] = useSearchParams()
  const get = (k: string) => p.get(k) ?? ''
  const [type, q, category, from, to, place, sort] = [get('type'), get('q'), get('category'), get('from'), get('to'), get('place'), get('sort')]
  const set = (k: string, v: string) => setP(prev => { const n = new URLSearchParams(prev); v ? n.set(k, v) : n.delete(k); return n }, { replace: true })
  const [text, setText] = useState(q)
  const [limit, setLimit] = useState(PAGE)
  const [history, setHistory] = useState<string[]>([])
  const { userId } = useAuth()
  useEffect(() => setText(q), [q])
  useEffect(() => setLimit(PAGE), [type, q, category, from, to, place, sort])

  const loadHistory = async () => {
    if (!userId) return setHistory(readLocal())
    const { data } = await supabase.from('search_history').select('query').order('created_at', { ascending: false }).limit(30)
    setHistory([...new Set((data ?? []).map((r: { query: string }) => r.query))].slice(0, 6))
  }
  const remember = async (s: string) => {
    if (!s) return
    if (userId) await supabase.from('search_history').insert({ query: s })
    else writeLocal([s, ...readLocal().filter(x => x !== s)].slice(0, 6))
    await loadHistory()
  }
  useEffect(() => { void loadHistory() }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps
  const clear = async () => { if (userId) await supabase.from('search_history').delete().eq('user_id', userId); else writeLocal([]); setHistory([]) }

  const cats = useQuery(() => unwrap<Category[]>(supabase.from('categories').select('*').order('sort')), [])
  const items = useQuery(async () => {
    let r = supabase.from('items').select(ITEM_SELECT, { count: 'exact' }).in('status', ['active', 'returning', 'returned'])
    if (type) r = r.eq('type', type)
    if (q) r = /^(fnd|lst)-\d+$/i.test(q) ? r.eq('code', q.toUpperCase()) : r.ilike('title', like(q))
    if (category) r = r.eq('category_id', Number(category))
    if (from) r = r.gte('event_date', from)
    if (to) r = r.lte('event_date', to)
    if (place) r = r.ilike('location', like(place))
    const { data, error, count } = await r.order('created_at', { ascending: sort === 'old' }).range(0, limit - 1)
    if (error) throw error
    return { list: data as unknown as Item[], count: count ?? 0 }
  }, [type, q, category, from, to, place, sort, limit])

  const submit = (e: FormEvent) => { e.preventDefault(); const s = text.trim(); set('q', s); void remember(s) }
  return (
    <div className="wrap pt-10">
      <h1 className="h1">Каталог вещей</h1>
      <div className="mt-6"><Tabs value={type} onChange={v => set('type', v)} options={[['', 'Все'], ['found', 'Найдено'], ['lost', 'Потеряно']]} /></div>
      <form onSubmit={submit} className="mt-4 flex gap-2"><input className="input" value={text} maxLength={100} onChange={e => setText(e.target.value)} placeholder="Название или ID" aria-label="Поиск по названию" /><button className="btn-primary">Найти</button></form>
      {history.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">Недавние: {history.map(h => <button key={h} className="rounded-full border border-line bg-white px-3 py-1 hover:text-accent" onClick={() => set('q', h)}>{h}</button>)}<button className="underline" onClick={clear}>очистить</button></div>}
      <div className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Категория"><select className="input" value={category} onChange={e => set('category', e.target.value)}><option value="">Все</option>{cats.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Дата с"><input type="date" className="input" value={from} onChange={e => set('from', e.target.value)} /></Field>
        <Field label="Дата по"><input type="date" className="input" value={to} onChange={e => set('to', e.target.value)} /></Field>
        <Field label="Место"><input className="input" value={place} onChange={e => set('place', e.target.value)} placeholder="Библиотека" /></Field>
        <Field label="Сортировка"><select className="input" value={sort} onChange={e => set('sort', e.target.value)}><option value="">Сначала новые</option><option value="old">Сначала старые</option></select></Field>
      </div>
      {p.size > 0 && <button className="mt-3 text-sm font-semibold text-accent" onClick={() => setP({}, { replace: true })}>Сбросить фильтры</button>}
      <div className="mt-6">
        {items.loading && !items.data ? <Spinner /> : items.error ? <ErrorBox text={items.error} retry={items.reload} /> : items.data?.list.length ? (
          <><p className="mb-4 text-sm text-muted">Найдено объявлений: {items.data.count}</p><Grid items={items.data.list} />
            {items.data.count > items.data.list.length && <div className="mt-6 text-center"><button className="btn-ghost" disabled={items.loading} onClick={() => setLimit(limit + PAGE)}>Показать ещё</button></div>}</>
        ) : <Empty title="Ничего не найдено">Измените запрос или фильтры.</Empty>}
      </div>
    </div>
  )
}
