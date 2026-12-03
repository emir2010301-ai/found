import { FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Claim, fmtDate, Item, ITEM_SELECT, Notice, Status } from '../lib/types'
import { unwrap, useQuery } from '../lib/useQuery'
import { removePhoto } from '../lib/utils'
import { useAuth } from '../context/Auth'
import { useFavorites } from '../context/Favorites'
import { useToast } from '../context/Toast'
import { Badge, Empty, ErrorBox, Spinner, Tabs } from '../components/ui'
import { Grid } from '../components/ItemCard'

type Tab = 'items' | 'history' | 'claims' | 'favorites' | 'notices'

export default function Dashboard() {
  const [p, setP] = useSearchParams()
  const tab = (p.get('tab') ?? 'items') as Tab
  const { profile, email, userId, refresh } = useAuth()
  const { ok, fail } = useToast()
  const [name, setName] = useState<string | null>(null)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if ((name ?? '').trim().length < 2) return fail({ message: 'Имя слишком короткое' })
    const { error } = await supabase.from('profiles').update({ full_name: name!.trim() }).eq('id', userId!)
    if (error) return fail(error)
    await refresh(); setName(null); ok('Имя обновлено')
  }
  return (
    <div className="wrap pt-10">
      {name === null ? (
        <div className="flex flex-wrap items-center gap-3"><h1 className="h1">{profile?.full_name}</h1><button className="btn-ghost" onClick={() => setName(profile?.full_name ?? '')}>Изменить имя</button></div>
      ) : (
        <form onSubmit={save} className="flex flex-wrap gap-2"><input className="input max-w-xs" value={name} maxLength={80} onChange={e => setName(e.target.value)} aria-label="Имя" /><button className="btn-primary">Сохранить</button><button type="button" className="btn-ghost" onClick={() => setName(null)}>Отмена</button></form>
      )}
      <p className="mt-1 text-sm text-muted">{email}</p>
      <div className="my-6"><Tabs<Tab> value={tab} onChange={t => setP({ tab: t })} options={[['items', 'Мои объявления'], ['history', 'История'], ['claims', 'Мои заявки'], ['favorites', 'Избранное'], ['notices', 'Уведомления']]} /></div>
      {tab === 'claims' ? <Claims /> : tab === 'favorites' ? <Favs /> : tab === 'notices' ? <Notices /> : <Mine key={tab} history={tab === 'history'} />}
    </div>
  )
}

function Mine({ history }: { history: boolean }) {
  const { userId } = useAuth()
  const { ok, fail } = useToast()
  const done: Status[] = ['returned', 'closed', 'rejected']
  const q = useQuery(() => unwrap<Item[]>(supabase.from('items').select(ITEM_SELECT).eq('owner_id', userId!).order('created_at', { ascending: false })), [userId])
  const setStatus = async (i: Item, status: Status) => {
    const { error } = await supabase.from('items').update({ status }).eq('id', i.id)
    if (error) return fail(error)
    ok('Статус обновлён'); void q.reload()
  }
  const del = async (i: Item) => {
    if (!window.confirm(`Удалить «${i.title}» безвозвратно?`)) return
    const { data, error } = await supabase.from('items').delete().eq('id', i.id).select('id')
    if (error || !data?.length) return fail(error ?? { message: 'Это объявление сейчас нельзя удалить' })
    await removePhoto(i.photo_path); ok('Объявление удалено'); void q.reload()
  }
  if (q.loading) return <Spinner />
  if (q.error) return <ErrorBox text={q.error} retry={q.reload} />
  const list = q.data!.filter(i => done.includes(i.status) === history)
  if (!list.length) return <Empty title={history ? 'История пуста' : 'Активных объявлений нет'}><Link className="text-accent" to="/new/lost">Сообщить о потере</Link> · <Link className="text-accent" to="/new/found">о находке</Link></Empty>
  return (
    <div className="space-y-3">{list.map(i => (
      <div key={i.id} className="card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div><Link to={`/items/${i.id}`} className="font-bold hover:text-accent">{i.title}</Link><p className="mb-2 text-xs text-muted">{i.code} · {i.type === 'found' ? 'Найдено' : 'Потеряно'} · добавлено {fmtDate(i.created_at)}</p><Badge status={i.status} /></div>
        <div className="flex flex-wrap gap-2">
          {['pending', 'active', 'closed', 'rejected'].includes(i.status) && <Link className="btn-ghost" to={`/items/${i.id}/edit`}>Изменить</Link>}
          {i.type === 'lost' && i.status === 'active' && <button className="btn-ghost" onClick={() => setStatus(i, 'returned')}>Вещь вернулась</button>}
          {['pending', 'active'].includes(i.status) && <button className="btn-ghost" onClick={() => setStatus(i, 'closed')}>Закрыть</button>}
          {['closed', 'rejected'].includes(i.status) && <button className="btn-ghost" onClick={() => setStatus(i, 'pending')}>На повторную проверку</button>}
          {i.status !== 'returning' && <button className="btn-danger" onClick={() => del(i)}>Удалить</button>}
        </div>
      </div>
    ))}</div>
  )
}

function Claims() {
  const { userId } = useAuth()
  const { ok, fail } = useToast()
  const q = useQuery(() => unwrap<Claim[]>(supabase.from('claims').select('*, items(title, code)').eq('claimant_id', userId!).order('created_at', { ascending: false })), [userId])
  const cancel = async (id: string) => {
    const { error } = await supabase.from('claims').delete().eq('id', id)
    if (error) return fail(error)
    ok('Заявка отозвана'); void q.reload()
  }
  if (q.loading) return <Spinner />
  if (q.error) return <ErrorBox text={q.error} retry={q.reload} />
  if (!q.data!.length) return <Empty title="Заявок пока нет" />
  return <div className="space-y-3">{q.data!.map(c => (
    <div key={c.id} className="card p-4"><Link to={`/items/${c.item_id}`} className="font-bold">{c.items ? `${c.items.title} · ${c.items.code}` : 'Объявление скрыто'}</Link>
      <p className="mt-1 text-sm text-muted">{c.reason}</p>
      <p className="mt-2 text-sm font-semibold">{{ pending: 'Ожидает решения', approved: 'Подтверждена: свяжитесь с бюро для получения', rejected: 'Отклонена' }[c.status]}{c.admin_note && ` — ${c.admin_note}`}</p>
      {c.status === 'pending' && <button className="btn-danger mt-3" onClick={() => cancel(c.id)}>Отозвать</button>}</div>
  ))}</div>
}

function Favs() {
  const { ids } = useFavorites()
  const key = [...ids].sort().join()
  const q = useQuery(async () => ids.size ? unwrap<Item[]>(supabase.from('items').select(ITEM_SELECT).in('id', [...ids])) : [], [key])
  if (q.loading) return <Spinner />
  if (q.error) return <ErrorBox text={q.error} retry={q.reload} />
  return q.data!.length ? <Grid items={q.data!} /> : <Empty title="В избранном пусто">Нажмите ☆ на карточке объявления.</Empty>
}

function Notices() {
  const { fail } = useToast()
  const nav = useNavigate()
  const q = useQuery(() => unwrap<Notice[]>(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100)), [])
  const after = async (r: PromiseLike<{ error: unknown }>) => {
    const { error } = await r
    if (error) return fail(error)
    window.dispatchEvent(new Event('notices-changed')); void q.reload()
  }
  const open = async (n: Notice) => { await after(supabase.from('notifications').update({ is_read: true }).eq('id', n.id)); if (n.link) nav(n.link) }
  if (q.loading) return <Spinner />
  if (q.error) return <ErrorBox text={q.error} retry={q.reload} />
  if (!q.data!.length) return <Empty title="Уведомлений нет" />
  return (
    <div className="space-y-2">
      <button className="btn-ghost" onClick={() => after(supabase.from('notifications').update({ is_read: true }).eq('is_read', false))}>Прочитать все</button>
      {q.data!.map(n => <div key={n.id} className={`card flex items-center justify-between gap-3 p-4 ${n.is_read ? 'opacity-60' : ''}`}><button className="text-left text-sm font-medium" onClick={() => open(n)}>{!n.is_read && <span className="mr-2 text-accent">●</span>}{n.message}<span className="block text-xs text-muted">{fmtDate(n.created_at)}</span></button><button aria-label="Удалить уведомление" className="text-muted" onClick={() => after(supabase.from('notifications').delete().eq('id', n.id))}>✕</button></div>)}
    </div>
  )
}
