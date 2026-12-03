import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { supabase, isConfigured } from '../lib/supabase'
import { useAuth } from '../context/Auth'
import { COLLEGE } from '../config'

const NAV: [string, string][] = [['/catalog', 'Каталог'], ['/how', 'Как это работает'], ['/faq', 'FAQ'], ['/contacts', 'Контакты']]

export default function Layout() {
  const { userId, profile } = useAuth()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    if (!userId) { setUnread(0); return }
    const count = () => supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('is_read', false).then(r => setUnread(r.count ?? 0))
    void count()
    const ch = supabase.channel(`n-${userId}-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => void count()).subscribe()
    window.addEventListener('notices-changed', count)
    return () => { void supabase.removeChannel(ch); window.removeEventListener('notices-changed', count) }
  }, [userId, pathname])

  const links = (
    <>
      {NAV.map(([to, l]) => <NavLink key={to} to={to} className={({ isActive }) => `text-sm font-semibold transition hover:text-ink ${isActive ? 'text-ink' : 'text-muted'}`}>{l}</NavLink>)}
      {profile?.role === 'admin' && <NavLink to="/admin" className="text-sm font-semibold text-accent">Админ-панель</NavLink>}
    </>
  )
  const account = userId ? (
    <>
      <Link to="/dashboard?tab=notices" className="btn-ghost" aria-label={`Уведомления: ${unread}`}>🔔{unread > 0 && <span className="rounded-full bg-accent px-1.5 text-xs text-white">{unread}</span>}</Link>
      <Link to="/dashboard" className="btn-ghost">Кабинет</Link>
      <button className="btn text-muted" onClick={async () => { await supabase.auth.signOut(); nav('/') }}>Выйти</button>
    </>
  ) : <Link to="/auth" className="btn-ghost">Войти</Link>

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link to="/" className="text-xl font-extrabold tracking-tighter">FOUND<span className="text-accent">.</span></Link>
          <nav className="hidden gap-6 lg:flex">{links}</nav>
          <div className="hidden items-center gap-2 lg:flex">{account}<Link to="/new/found" className="btn-primary">Сообщить о находке</Link></div>
          <button className="btn-ghost lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '✕' : '☰'}{!open && unread > 0 && <span className="h-2 w-2 rounded-full bg-accent" />}</button>
        </div>
        {open && <div className="wrap flex animate-rise flex-col items-start gap-4 border-t border-line py-4 lg:hidden">{links}<div className="flex flex-wrap gap-2">{account}<Link to="/new/found" className="btn-primary">Сообщить о находке</Link></div></div>}
      </header>
      {!isConfigured && <div className="bg-amber-100 py-2 text-center text-sm font-medium text-amber-900">База данных не подключена. Заполните файл .env по инструкции в README.</div>}
      <main key={pathname} className="flex-1 animate-rise pb-20"><Outlet /></main>
      <footer className="border-t border-line bg-white py-8">
        <div className="wrap flex flex-col justify-between gap-3 text-sm text-muted sm:flex-row"><span><b className="text-ink">FOUND.</b> Lost something? Find it here.</span><span>{COLLEGE.name}</span></div>
      </footer>
    </div>
  )
}
