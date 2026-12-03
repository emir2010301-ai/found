import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Category, Item, ITEM_SELECT, ItemType, today } from '../lib/types'
import { unwrap, useQuery } from '../lib/useQuery'
import { checkImage, removePhoto, uploadPhoto } from '../lib/utils'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Empty, ErrorBox, Field, Spinner } from '../components/ui'
import Photo from '../components/Photo'

interface Loaded { cats: Category[]; item: (Item & { item_private: { contact: string; secret_details: string | null } | null }) | null }

export default function ItemFormPage() {
  const { type, id } = useParams()
  const { userId, profile } = useAuth()
  const q = useQuery<Loaded>(async () => ({
    cats: await unwrap<Category[]>(supabase.from('categories').select('*').order('sort')),
    item: id ? await unwrap<Loaded['item']>(supabase.from('items').select(`${ITEM_SELECT}, item_private(*)`).eq('id', id).maybeSingle()) : null,
  }), [id])
  if (q.loading) return <Spinner />
  if (q.error || !q.data) return <div className="wrap pt-10"><ErrorBox text={q.error} retry={q.reload} /></div>
  const { item } = q.data
  const allowed = !id || (item && (item.owner_id === userId || profile?.role === 'admin'))
  const kind = (item?.type ?? type) as ItemType
  if (!allowed || (kind !== 'lost' && kind !== 'found')) return <div className="wrap pt-10"><Empty title="Страница недоступна" /></div>
  return <Form key={id ?? kind} kind={kind} cats={q.data.cats} item={item} />
}

function Form({ kind, cats, item }: { kind: ItemType; cats: Category[]; item: Loaded['item'] }) {
  const { userId, profile } = useAuth()
  const { ok, fail } = useToast()
  const nav = useNavigate()
  const [v, setV] = useState({
    title: item?.title ?? '', category: String(item?.category_id ?? ''), description: item?.description ?? '',
    date: item?.event_date ?? today(), location: item?.location ?? '',
    contact: item?.item_private?.contact ?? '', secret: item?.item_private?.secret_details ?? '',
  })
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [keep, setKeep] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const found = kind === 'found'
  const bind = (k: keyof typeof v) => ({ value: v[k], onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value }) })
  useEffect(() => { if (!file) return setPreview(''); const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u) }, [file])

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    const err = f ? await checkImage(f) : null
    if (err) { e.target.value = ''; setFile(null); return setErrors({ ...errors, photo: err }) }
    setErrors({ ...errors, photo: '' }); setFile(f)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const x: Record<string, string> = {}
    if (v.title.trim().length < 3) x.title = 'Минимум 3 символа'
    if (!v.category) x.category = 'Выберите категорию'
    if (v.description.trim().length < 10) x.description = 'Минимум 10 символов'
    if (!v.date || v.date > today() || v.date < '2020-01-01') x.date = 'Укажите корректную дату'
    if (v.location.trim().length < 2) x.location = 'Укажите место'
    if (v.contact.trim().length < 5) x.contact = 'Укажите телефон, e-mail или ник'
    setErrors(x)
    if (Object.keys(x).length) return
    setBusy(true)
    let uploaded: string | null = null
    try {
      if (file) uploaded = await uploadPhoto(userId!, file)
      const photo = uploaded ?? (keep ? item?.photo_path ?? null : null)
      const newId = await unwrap<string>(supabase.rpc('save_item', {
        p_id: item?.id ?? null, p_type: kind, p_title: v.title.trim(), p_category: Number(v.category), p_description: v.description.trim(),
        p_date: v.date, p_location: v.location.trim(), p_photo: photo, p_contact: v.contact.trim(), p_secret: v.secret.trim() || null,
      }))
      if (item?.photo_path && item.photo_path !== photo) await removePhoto(item.photo_path)
      ok(profile?.role === 'admin' ? 'Объявление сохранено' : 'Сохранено. Изменения публичных данных проходят проверку.')
      nav(`/items/${newId}`)
    } catch (err) { await removePhoto(uploaded); fail(err) } finally { setBusy(false) }
  }

  return (
    <div className="wrap max-w-2xl pt-10">
      <h1 className="h1">{item ? 'Редактировать объявление' : found ? 'Я нашёл вещь' : 'Я потерял вещь'}</h1>
      {found && <p className="mt-3 rounded-xl bg-blue-50 p-4 text-sm text-accent">Не описывайте всё публично. Особые приметы впишите в скрытое поле, а на фото не показывайте то, что поможет самозванцу.</p>}
      <form onSubmit={submit} noValidate className="card mt-6 space-y-5 p-6">
        <Field label="Название предмета" error={errors.title}><input className="input" maxLength={100} {...bind('title')} /></Field>
        <Field label="Категория" error={errors.category}><select className="input" {...bind('category')}><option value="">Выберите…</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Описание (видно всем)" error={errors.description} hint="Номера телефонов, документов и e-mail скрываются автоматически."><textarea className="input min-h-28" maxLength={1500} {...bind('description')} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={found ? 'Дата находки' : 'Дата потери'} error={errors.date}><input type="date" className="input" min="2020-01-01" max={today()} {...bind('date')} /></Field>
          <Field label={found ? 'Место находки' : 'Место потери'} error={errors.location}><input className="input" maxLength={120} placeholder="Корпус А, 2 этаж" {...bind('location')} /></Field>
        </div>
        <Field label={found ? 'Фотография' : 'Фотография (необязательно)'} hint="JPG, PNG или WEBP, до 5 МБ. Закройте номера на документах и картах." error={errors.photo}><input type="file" className="input" accept="image/jpeg,image/png,image/webp" onChange={pick} /></Field>
        {preview ? <img src={preview} alt="Предпросмотр" className="h-40 rounded-xl object-cover" /> : item?.photo_path && keep && <div className="flex items-end gap-3"><Photo path={item.photo_path} icon="📷" alt="Текущее фото" className="h-40 w-52 rounded-xl" /><button type="button" className="btn-danger" onClick={() => setKeep(false)}>Убрать фото</button></div>}
        <Field label="Контакт для обратной связи" hint="Не публикуется: видите только вы и администратор." error={errors.contact}><input className="input" maxLength={120} {...bind('contact')} /></Field>
        <Field label="Скрытые приметы (необязательно)" hint="Только для проверки владельца администратором."><textarea className="input" maxLength={1000} {...bind('secret')} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Сохранение…' : item ? 'Сохранить' : 'Опубликовать на проверку'}</button>
      </form>
    </div>
  )
}
