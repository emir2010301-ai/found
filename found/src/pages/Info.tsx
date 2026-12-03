import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { COLLEGE } from '../config'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Empty, Field } from '../components/ui'

export const STEPS: [string, string][] = [
  ['Найдите в каталоге', 'Поиск по названию, категории, дате и месту.'],
  ['Создайте объявление', 'Сообщите о потере или находке. Его проверит администратор.'],
  ['Подайте заявку', 'Нажмите «Это моя вещь» и назовите приметы.'],
  ['Заберите вещь', 'После подтверждения получите её в бюро.'],
]
const FAQ: [string, string][] = [
  ['Кто видит мой телефон?', 'Только вы и администратор бюро.'],
  ['Почему объявление не видно в каталоге?', 'Новые и изменённые объявления проходят проверку. Статус виден в кабинете.'],
  ['Как доказать, что вещь моя?', 'Укажите в заявке приметы, которых нет в объявлении, содержимое, чек или серийный номер.'],
  ['Что делать с найденными документами?', 'Сдайте их в бюро. Фото документов публично не показываются, номера в тексте скрываются.'],
  ['Какие фото можно загрузить?', 'JPG, PNG или WEBP до 5 МБ.'],
  ['Заявку отклонили. Что дальше?', 'Прочитайте комментарий администратора или напишите в бюро через страницу контактов.'],
]

export const How = () => (
  <div className="wrap max-w-3xl pt-10"><h1 className="h1">Как это работает</h1>
    <ol className="mt-6 space-y-3">{STEPS.map(([t, d], i) => <li key={t} className="card flex gap-4 p-5"><b className="text-accent">0{i + 1}</b><div><h2 className="font-bold">{t}</h2><p className="text-sm text-muted">{d}</p></div></li>)}</ol>
    <h2 className="h2 mt-10">Нашли вещь?</h2><p className="mt-2 text-muted">Создайте объявление и передайте предмет в бюро. Особые приметы впишите в скрытое поле.</p>
    <Link to="/new/found" className="btn-primary mt-5">Сообщить о находке</Link></div>
)
export const Faq = () => (
  <div className="wrap max-w-3xl pt-10"><h1 className="h1">Частые вопросы</h1>
    <div className="mt-6 space-y-3">{FAQ.map(([q, a]) => <details key={q} className="card p-5"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-3 text-sm text-muted">{a}</p></details>)}</div></div>
)
export function Contacts() {
  const { userId } = useAuth()
  const { ok, fail } = useToast()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (message.trim().length < 10) return fail({ message: 'Напишите не менее 10 символов.' })
    setBusy(true)
    const { error } = await supabase.from('contact_messages').insert({ message: message.trim() })
    setBusy(false)
    if (error) return fail(error)
    setMessage(''); ok('Сообщение отправлено')
  }
  return (
    <div className="wrap grid gap-6 pt-10 md:grid-cols-2">
      <div><h1 className="h1">Контакты бюро</h1><div className="card mt-6 space-y-2 p-6"><b>{COLLEGE.name}</b><p>{COLLEGE.office}</p><p>{COLLEGE.hours}</p><a className="text-accent" href={`mailto:${COLLEGE.email}`}>{COLLEGE.email}</a></div></div>
      {userId ? <form onSubmit={send} className="card space-y-4 p-6"><Field label="Сообщение администратору"><textarea className="input min-h-40" maxLength={1500} value={message} onChange={e => setMessage(e.target.value)} /></Field><button className="btn-primary" disabled={busy}>Отправить</button></form>
        : <Empty title="Написать в бюро"><Link to="/auth" className="text-accent">Войдите</Link>, чтобы отправить сообщение.</Empty>}
    </div>
  )
}
export const NotFound = () => <div className="wrap pt-10"><Empty title="404 — страница не найдена"><Link to="/" className="text-accent">На главную</Link></Empty></div>
