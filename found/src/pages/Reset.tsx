import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/Toast'
import { Field } from '../components/ui'

export default function Reset() {
  const [password, setPassword] = useState('')
  const { ok, fail } = useToast()
  const nav = useNavigate()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return fail({ message: 'Пароль не короче 8 символов.' })
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return fail(error)
    ok('Пароль изменён'); nav('/dashboard')
  }
  return <div className="wrap max-w-md pt-12"><h1 className="h1 mb-6">Новый пароль</h1><form onSubmit={submit} className="card space-y-4 p-6"><Field label="Пароль"><input type="password" className="input" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></Field><button className="btn-primary w-full">Сохранить</button></form></div>
}
