import { Link, useNavigate } from 'react-router-dom'
import { fmtDate, Item } from '../lib/types'
import { useFavorites } from '../context/Favorites'
import { useAuth } from '../context/Auth'
import { Badge } from './ui'
import Photo from './Photo'

export function FavButton({ id, className = '' }: { id: string; className?: string }) {
  const { ids, toggle } = useFavorites()
  const { userId } = useAuth()
  const nav = useNavigate()
  const on = ids.has(id)
  return <button type="button" aria-pressed={on} aria-label={on ? 'Убрать из избранного' : 'В избранное'}
    onClick={() => (userId ? toggle(id) : nav('/auth'))}
    className={`flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-soft transition hover:scale-110 ${on ? 'text-accent' : 'text-muted'} ${className}`}>{on ? '★' : '☆'}</button>
}

export default function ItemCard({ item }: { item: Item }) {
  return (
    <article className="card group relative animate-rise overflow-hidden transition hover:-translate-y-1 hover:shadow-lift">
      <Link to={`/items/${item.id}`} className="block">
        <Photo path={item.photo_path} icon={item.categories?.icon ?? '📦'} alt={item.title} className="h-44 w-full" />
        <div className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`font-bold ${item.type === 'found' ? 'text-accent' : 'text-orange-600'}`}>{item.type === 'found' ? 'Найдено' : 'Потеряно'}</span>
            <span className="font-mono text-muted">{item.code}</span>
          </div>
          <h3 className="truncate font-bold group-hover:text-accent">{item.title}</h3>
          <p className="truncate text-sm text-muted">{item.location} · {fmtDate(item.event_date)}</p>
          <Badge status={item.status} />
        </div>
      </Link>
      <FavButton id={item.id} className="absolute right-3 top-3" />
    </article>
  )
}
export const Grid = ({ items }: { items: Item[] }) => <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(i => <ItemCard key={i.id} item={i} />)}</div>
