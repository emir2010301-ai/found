import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Category, Claim, fmtDate, Item, ITEM_SELECT, Profile, STATUS, Status } from '../lib/types'
import { unwrap, useQuery } from '../lib/useQuery'
import { removePhoto } from '../lib/utils'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Badge, Empty, ErrorBox, Spinner, Tabs } from '../components/ui'

type Tab = 'stats' | 'review' | 'items' | 'claims' | 'categories' | 'users' | 'messages'

export default function Admin() {
  const [tab, setTab] = useState<Tab>('stats')
  return (
    <div className="wrap pt-10">
      <h1 className="h1 mb-6">Панель администратора</h1>
      <div className="mb-6"><Tabs<Tab> value={tab} onChange={setTab} options={[['stats', 'Статистика'], ['review', 'Проверка'], ['items', 'Объявления'], ['claims', 'Заявки'], ['categories', 'Категории'], ['users', 'Пользователи'], ['messages', 'Обращения']]} /></div>
      {tab === 'stats' ? <Stats /> : tab === 'review' ? <Items key="r" review /> : tab === 'items' ? <Items key="a" /> : tab === 'claims' ? <Claims /> : tab === 'categories' ? <Categories /> : tab === 'users' ? <Users /> : <Messages />}
    </div>
  )
}

function useAction(reload: () => void) {
  const { ok, fail } = useToast()
  return async (r: PromiseLike<{ error: unknown }>, msg: string) => {
    const { error } = await r
    if (error) { fail(error); return false }
    ok(msg); reload(); return true
  }
}

function State({ q, empty }: { q: { loading: boolean; error: string; reload: () => void; data?: unknown[] }; empty: string }) {
  if (q.loading) return <Spinner />
  if (q.error) return <ErrorBox text={q.error} retry={q.reload} />
  return q.data?.length ? null : <Empty title={empty} />
}

function Stats() {
  const q = useQuery(async () => {
    const count = async (table: string, col?: string, val?: string) => {
      let r = supabase.from(table).select('*', { count: 'exact', head: true })
      if (col) r = r.eq(col, val!)
      const { count: c, error } = await r
      if (error) throw error
      return c ?? 0
    }
    return Promise.all([
      ['Всего объявлений', count('items')], ['Потеряно', count('items', 'type', 'lost')], ['Найдено', count('items', 'type', 'found')],
      ['На проверке', count('items', 'status', 'pending')], ['Активно', count('items', 'status', 'active')], ['В процессе возврата', count('items', 'status', 'returning')],
      ['Возвращено', count('items', 'status', 'returned')], ['Новые заявки', count('claims', 'status', 'pending')], ['Пользователи', count('profiles')],
    ].map(async ([l, c]) => [l as string, await (c as Promise<number>)] as const))
  }, [])
  if (q.loading) return <Spinner />
  if (q.error) return <ErrorBox text={q.error} retry={q.reload} />
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{q.data!.map(([l, n]) => <div key={l} className="card p-5"><div className="text-3xl font-extrabold text-accent">{n}</div><div className="text-sm text-muted">{l}</div></div>)}</div>
}

type Full = Item & { item_private: { contact: string; secret_details: string | null } | null; profiles: { full_name: string } | null }

function Items({ review }: { review?: boolean }) {
  const [status, setStatus] = useState('')
  const [s, setS] = useState('')
  const q = useQuery(() => {
    let r = supabase.from('items').select(`${ITEM_SELECT}, item_private(*), profiles!owner_id(full_name)`)
    if (review) r = r.eq('status', 'pending')
    else if (status) r = r.eq('status', status)
    return unwrap<Full[]>(r.order('created_at', { ascending: !!review }).limit(500))
  }, [status])
  const act = useAction(q.reload)
  const change = (i: Item, v: Status) => act(supabase.from('items').update({ status: v }).eq('id', i.id), 'Статус изменён')
  const del = async (i: Item) => {
    if (!window.confirm(`Удалить ${i.code}?`)) return
    if (await act(supabase.from('items').delete().eq('id', i.id), 'Удалено')) await removePhoto(i.photo_path)
  }
  const list = q.data?.filter(i => `${i.title} ${i.code}`.toLowerCase().includes(s.toLowerCase()))
  return (
    <div className="space-y-3">
      {!review && <div className="flex flex-col gap-2 sm:flex-row"><input className="input" placeholder="Поиск по названию или ID" value={s} onChange={e => setS(e.target.value)} /><select className="input sm:max-w-xs" aria-label="Статус" value={status} onChange={e => setStatus(e.target.value)}><option value="">Все статусы</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>}
      <State q={{ ...q, data: list }} empty={review ? 'Нет объявлений на проверке' : 'Объявлений нет'} />
      {!q.loading && list?.map(i => (
        <div key={i.id} className="card space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><Link to={`/items/${i.id}`} className="font-bold">{i.code} · {i.title}</Link><Badge status={i.status} /></div>
          <p className="text-sm">{i.description}</p>
          <p className="text-xs text-muted">{i.categories?.name} · {i.location} · {fmtDate(i.event_date)} · автор: {i.profiles?.full_name}</p>
          <p className="rounded-xl bg-neutral-50 p-3 text-xs">Контакт: <b>{i.item_private?.contact ?? '—'}</b><br />Скрытые приметы: {i.item_private?.secret_details ?? '—'}</p>
          <div className="flex flex-wrap gap-2">
            {i.status === 'pending' && <><button className="btn-primary" onClick={() => change(i, 'active')}>Одобрить</button><button className="btn-ghost" onClick={() => change(i, 'rejected')}>Отклонить</button></>}
            <select className="input w-auto" aria-label="Изменить статус" value={i.status} onChange={e => change(i, e.target.value as Status)}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
            <Link className="btn-ghost" to={`/items/${i.id}/edit`}>Редактировать</Link>
            <button className="btn-danger" onClick={() => del(i)}>Удалить</button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Claims() {
  const q = useQuery(() => unwrap<Claim[]>(supabase.from('claims').select('*, profiles(full_name), items(title, code, item_private(*))').order('created_at', { ascending: false }).limit(300)), [])
  const act = useAction(q.reload)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const decide = (id: string, approve: boolean) => act(supabase.rpc('decide_claim', { p_claim: id, p_approve: approve, p_note: notes[id]?.trim() || null }), approve ? 'Заявка подтверждена' : 'Заявка отклонена')
  return (
    <div className="space-y-3">
      <State q={q} empty="Заявок нет" />
      {!q.loading && q.data?.map(c => (
        <div key={c.id} className="card space-y-3 p-4 text-sm">
          <Link to={`/items/${c.item_id}`} className="font-bold">{c.items?.code} · {c.items?.title}</Link>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl bg-blue-50 p-3"><b>Заявитель: {c.profiles?.full_name}</b><p>{c.reason}</p>{c.extra && <p className="mt-1">{c.extra}</p>}<p className="mt-1">Контакт: {c.contact}</p></div>
            <div className="rounded-xl bg-neutral-50 p-3"><b>Данные автора объявления</b><p>Скрытые приметы: {c.items?.item_private?.secret_details ?? '—'}</p><p>Контакт: {c.items?.item_private?.contact ?? '—'}</p></div>
          </div>
          {c.status === 'pending' ? (
            <div className="flex flex-col gap-2 sm:flex-row"><input className="input" maxLength={500} placeholder="Комментарий заявителю" value={notes[c.id] ?? ''} onChange={e => setNotes({ ...notes, [c.id]: e.target.value })} /><button className="btn-primary" onClick={() => decide(c.id, true)}>Подтвердить</button><button className="btn-danger" onClick={() => decide(c.id, false)}>Отклонить</button></div>
          ) : <p className="font-semibold">{c.status === 'approved' ? 'Подтверждена' : 'Отклонена'}{c.admin_note && ` — ${c.admin_note}`}</p>}
        </div>
      ))}
    </div>
  )
}

function Categories() {
  const q = useQuery(() => unwrap<Category[]>(supabase.from('categories').select('*').order('sort').order('id')), [])
  const act = useAction(q.reload)
  const { fail } = useToast()
  const save = async (e: FormEvent<HTMLFormElement>, id?: number) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const row = { name: String(f.get('name')).trim(), icon: String(f.get('icon')).trim() || '📦', hide_photo: f.get('hide') === 'on' }
    if (row.name.length < 2) return fail({ message: 'Название слишком короткое' })
    const done = await act(id ? supabase.from('categories').update(row).eq('id', id) : supabase.from('categories').insert(row), 'Категория сохранена')
    if (done && !id) form.reset()
  }
  const row = (c?: Category) => (
    <form key={c?.id ?? 'new'} onSubmit={e => save(e, c?.id)} className="card flex flex-wrap items-center gap-2 p-3">
      <input name="icon" aria-label="Значок" className="input w-16 text-center" maxLength={4} defaultValue={c?.icon ?? '📦'} />
      <input name="name" aria-label="Название" className="input min-w-40 flex-1" maxLength={50} defaultValue={c?.name} placeholder="Новая категория" />
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="hide" defaultChecked={c?.hide_photo} />скрывать фото</label>
      <button className="btn-primary">{c ? 'Сохранить' : 'Добавить'}</button>
      {c && <button type="button" className="btn-danger" onClick={() => window.confirm('Удалить категорию?') && act(supabase.from('categories').delete().eq('id', c.id), 'Удалено')}>Удалить</button>}
    </form>
  )
  return <div className="space-y-2">{row()}<State q={q} empty="Категорий нет" />{!q.loading && q.data?.map(row)}</div>
}

function Users() {
  const { userId } = useAuth()
  const q = useQuery(() => unwrap<(Profile & { email: string })[]>(supabase.rpc('admin_users')), [])
  const act = useAction(q.reload)
  const upd = (id: string, patch: Partial<Profile>) => window.confirm('Изменить права пользователя?') && act(supabase.from('profiles').update(patch).eq('id', id), 'Пользователь обновлён')
  return (
    <div className="space-y-2">
      <State q={q} empty="Пользователей нет" />
      {!q.loading && q.data?.map(u => (
        <div key={u.id} className="card flex flex-wrap items-center justify-between gap-2 p-4">
          <div><b>{u.full_name}</b><p className="text-xs text-muted">{u.email} · {u.role === 'admin' ? 'Администратор' : 'Пользователь'}{u.is_blocked && ' · заблокирован'}</p></div>
          {u.id !== userId && <div className="flex gap-2"><button className="btn-ghost" onClick={() => upd(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })}>{u.role === 'admin' ? 'Снять админа' : 'Сделать админом'}</button><button className="btn-danger" onClick={() => upd(u.id, { is_blocked: !u.is_blocked })}>{u.is_blocked ? 'Разблокировать' : 'Заблокировать'}</button></div>}
        </div>
      ))}
    </div>
  )
}

function Messages() {
  const q = useQuery(() => unwrap<{ id: number; message: string; created_at: string; profiles: { full_name: string } | null }[]>(supabase.from('contact_messages').select('*, profiles(full_name)').order('created_at', { ascending: false })), [])
  const act = useAction(q.reload)
  return <div className="space-y-2"><State q={q} empty="Обращений нет" />{!q.loading && q.data?.map(m => <div key={m.id} className="card flex justify-between gap-3 p-4 text-sm"><div><b>{m.profiles?.full_name}</b> · {fmtDate(m.created_at)}<p className="whitespace-pre-line">{m.message}</p></div><button className="btn-danger self-start" onClick={() => act(supabase.from('contact_messages').delete().eq('id', m.id), 'Удалено')}>Удалить</button></div>)}</div>
}
