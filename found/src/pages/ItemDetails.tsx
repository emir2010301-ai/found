import { FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { fmtDate, Item, ITEM_SELECT } from '../lib/types'
import { unwrap, useQuery } from '../lib/useQuery'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Badge, Empty, ErrorBox, Field, Spinner } from '../components/ui'
import { FavButton } from '../components/ItemCard'
import Photo from '../components/Photo'

function ClaimForm({ item }: { item: Item }) {
  const { userId } = useAuth()
  const { ok, fail } = useToast()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const found = item.type === 'found'
  const mine = useQuery(async () => userId ? unwrap<{ status: string }[]>(supabase.from('claims').select('status').eq('item_id', item.id).eq('claimant_id', userId).eq('status', 'pending')) : [], [item.id, userId])
  if (mine.data?.length) return <p className="rounded-xl bg-blue-50 p-4 text-sm font-medium text-accent">Ваша заявка отправлена и ожидает решения администратора.</p>
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? '').trim()
    if (v('reason').length < 20) return fail({ message: 'Опишите подробнее (не менее 20 символов).' })
    if (v('contact').length < 5) return fail({ message: 'Укажите контакт.' })
    setBusy(true)
    const { error } = await supabase.from('claims').insert({ item_id: item.id, reason: v('reason'), extra: v('extra') || null, contact: v('contact') })
    setBusy(false)
    if (error) return fail(error)
    ok('Заявка отправлена администратору'); setOpen(false); void mine.reload()
  }
  if (!open) return <button className="btn-primary w-full" onClick={() => (userId ? setOpen(true) : nav('/auth', { state: { from: `/items/${item.id}` } }))}>{found ? 'Это моя вещь' : 'Я нашёл эту вещь'}</button>
  return (
    <form onSubmit={submit} className="animate-rise space-y-4 border-t border-line pt-4">
      <Field label={found ? 'Почему вы считаете предмет своим?' : 'Где и когда вы нашли вещь?'} hint={found ? 'Назовите приметы, которых нет в объявлении: царапины, содержимое, обои на экране.' : undefined}><textarea name="reason" className="input min-h-28" required minLength={20} maxLength={1500} /></Field>
      <Field label="Дополнительная информация"><textarea name="extra" className="input" maxLength={1000} /></Field>
      <Field label="Контакт для связи" hint="Увидит только администратор."><input name="contact" className="input" required minLength={5} maxLength={120} /></Field>
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy ? 'Отправка…' : 'Отправить заявку'}</button><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Отмена</button></div>
    </form>
  )
}

export default function ItemDetails() {
  const { id } = useParams()
  const { userId, profile } = useAuth()
  const { ok, fail } = useToast()
  const q = useQuery(() => unwrap<Item | null>(supabase.from('items').select(ITEM_SELECT).eq('id', id!).maybeSingle()), [id, userId])
  if (q.loading) return <Spinner />
  if (q.error) return <div className="wrap pt-10"><ErrorBox text={q.error} retry={q.reload} /></div>
  const item = q.data
  if (!item) return <div className="wrap pt-10"><Empty title="Объявление не найдено">Оно удалено или ещё проверяется. <Link to="/catalog" className="text-accent">В каталог</Link></Empty></div>
  const owner = item.owner_id === userId
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: `FOUND: ${item.title}`, url })
      else { await navigator.clipboard.writeText(url); ok('Ссылка скопирована') }
    } catch (e) { if ((e as Error).name !== 'AbortError') fail({ message: `Скопируйте ссылку вручную: ${url}` }) }
  }
  const hidden = item.categories?.hide_photo && !owner && profile?.role !== 'admin'
  return (
    <div className="wrap grid gap-6 pt-10 lg:grid-cols-2">
      <div><Photo path={hidden ? null : item.photo_path} icon={item.categories?.icon ?? '📦'} alt={item.title} className="card h-72 w-full lg:h-[28rem]" />
        {hidden && <p className="mt-2 text-xs text-muted">Фото в этой категории скрыто для защиты личных данных.</p>}</div>
      <div className="card space-y-5 p-6">
        <div className="flex items-center justify-between"><span className="font-mono text-sm text-muted">ID {item.code}</span><Badge status={item.status} /></div>
        <div><p className="text-sm font-bold text-accent">{item.type === 'found' ? 'Найдено' : 'Потеряно'} · {item.categories?.name}</p><h1 className="h1 mt-1 break-words">{item.title}</h1></div>
        <p className="whitespace-pre-line break-words">{item.description}</p>
        <dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-muted">Дата</dt><dd className="font-semibold">{fmtDate(item.event_date)}</dd></div><div><dt className="text-muted">Место</dt><dd className="font-semibold">{item.location}</dd></div></dl>
        <div className="flex gap-2"><button className="btn-ghost" onClick={share}>Поделиться</button><FavButton id={item.id} />{(owner || profile?.role === 'admin') && <Link className="btn-ghost" to={`/items/${item.id}/edit`}>Редактировать</Link>}</div>
        {!owner && item.status === 'active' && <ClaimForm item={item} />}
        <p className="text-xs text-muted">Контакты не публикуются. Связь и проверка владельца проходят через администратора бюро.</p>
      </div>
    </div>
  )
}
