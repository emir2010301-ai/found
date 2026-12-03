import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Category, Item, ITEM_SELECT, ItemType } from '../lib/types'
import { unwrap, useQuery } from '../lib/useQuery'
import { Grid } from '../components/ItemCard'
import { Empty, ErrorBox, Spinner } from '../components/ui'
import { STEPS } from './Info'

function Latest({ type, title }: { type: ItemType; title: string }) {
  const q = useQuery(() => unwrap<Item[]>(supabase.from('items').select(ITEM_SELECT).eq('type', type).eq('status', 'active').order('created_at', { ascending: false }).limit(4)), [type])
  return (
    <section className="wrap mt-16">
      <div className="mb-5 flex items-end justify-between"><h2 className="h2">{title}</h2><Link className="text-sm font-semibold text-accent" to={`/catalog?type=${type}`}>Все →</Link></div>
      {q.loading ? <Spinner /> : q.error ? <ErrorBox text={q.error} retry={q.reload} /> : q.data?.length ? <Grid items={q.data} />
        : <Empty title="Пока объявлений нет"><Link className="text-accent" to={`/new/${type}`}>Создать первое</Link></Empty>}
    </section>
  )
}

export default function Home() {
  const [s, setS] = useState('')
  const nav = useNavigate()
  const cats = useQuery(() => unwrap<Category[]>(supabase.from('categories').select('*').order('sort')), [])
  const stats = useQuery(() => unwrap<{ found: number; returned: number; waiting: number }>(supabase.rpc('public_stats')), [])
  const search = (e: FormEvent) => { e.preventDefault(); nav(`/catalog?q=${encodeURIComponent(s.trim())}`) }
  return (
    <>
      <section className="wrap pt-16 text-center sm:pt-24">
        <p className="text-sm font-bold text-accent">Lost something? Find it here.</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">Потерял что-то в колледже? Мы поможем найти</h1>
        <form onSubmit={search} className="card mx-auto mt-8 flex max-w-2xl gap-2 p-2">
          <input className="input border-0 focus:ring-0" placeholder="Например: чёрный рюкзак или FND-00012" aria-label="Поиск" value={s} onChange={e => setS(e.target.value)} maxLength={100} />
          <button className="btn-primary">Найти</button>
        </form>
        <div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/new/lost" className="btn-ghost">Я потерял вещь</Link><Link to="/new/found" className="btn-primary">Сообщить о находке</Link></div>
      </section>
      <section className="wrap mt-16">
        <h2 className="h2 mb-5">Категории</h2>
        {cats.loading ? <Spinner /> : cats.error ? <ErrorBox text={cats.error} retry={cats.reload} /> : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {cats.data?.map(c => <Link key={c.id} to={`/catalog?category=${c.id}`} className="card p-4 transition hover:-translate-y-1 hover:shadow-lift"><div className="text-2xl">{c.icon}</div><div className="mt-2 text-sm font-bold">{c.name}</div></Link>)}
          </div>
        )}
      </section>
      <Latest type="found" title="Последние найденные" />
      <Latest type="lost" title="Последние потерянные" />
      <section className="wrap mt-16 grid gap-4 sm:grid-cols-3">
        {([['Всего найдено вещей', stats.data?.found], ['Возвращено владельцам', stats.data?.returned], ['Ожидают владельцев', stats.data?.waiting]] as const).map(([l, v]) => (
          <div key={l} className="card p-6"><div className="text-4xl font-extrabold text-accent">{v ?? '—'}</div><div className="mt-1 text-sm text-muted">{l}</div></div>
        ))}
      </section>
      <section className="wrap mt-16">
        <h2 className="h2 mb-5">Как пользоваться бюро</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{STEPS.map(([t, d], i) => <div key={t} className="card p-5"><div className="text-sm font-extrabold text-accent">0{i + 1}</div><h3 className="mt-2 font-bold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div>)}</div>
      </section>
    </>
  )
}
