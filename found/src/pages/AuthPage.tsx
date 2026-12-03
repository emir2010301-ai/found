import { FormEvent, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Field, Tabs } from '../components/ui'

export default function AuthPage() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [busy, setBusy] = useState(false)
  const { userId } = useAuth()
  const { ok, fail } = useToast()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  if (userId) return <Navigate to={from} replace />
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email') ?? '').trim()
    const password = String(f.get('password') ?? '')
    const name = String(f.get('name') ?? '').trim()
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail({ message: 'Введите корректный e-mail.' })
    if (mode !== 'reset' && password.length < 8) return fail({ message: 'Пароль не короче 8 символов.' })
    if (mode === 'up' && name.length < 2) return fail({ message: 'Укажите имя.' })
    setBusy(true)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        ok('Вы вошли')
      } else if (mode === 'up') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin + '/dashboard' } })
        if (error) throw error
        ok(data.session ? 'Аккаунт создан' : 'Проверьте почту и подтвердите регистрацию')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/reset' })
        if (error) throw error
        ok('Если аккаунт существует, письмо отправлено')
      }
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  return (
    <div className="wrap max-w-md pt-12">
      <h1 className="h1 mb-6 text-center">{mode === 'in' ? 'Вход' : mode === 'up' ? 'Регистрация' : 'Восстановление пароля'}</h1>
      <Tabs value={mode} onChange={setMode} options={[['in', 'Вход'], ['up', 'Регистрация'], ['reset', 'Забыли пароль?']]} />
      <form onSubmit={submit} noValidate className="card mt-4 space-y-4 p-6">
        {mode === 'up' && <Field label="Имя и фамилия"><input name="name" className="input" maxLength={80} autoComplete="name" /></Field>}
        <Field label="E-mail"><input name="email" type="email" className="input" autoComplete="email" /></Field>
        {mode !== 'reset' && <Field label="Пароль"><input name="password" type="password" className="input" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} /></Field>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Подождите…' : mode === 'in' ? 'Войти' : mode === 'up' ? 'Создать аккаунт' : 'Отправить письмо'}</button>
      </form>
    </div>
  )
}
