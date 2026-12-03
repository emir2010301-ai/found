import { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { Empty, Spinner } from './ui'

/** Удобство интерфейса; реальную защиту обеспечивает RLS в базе. */
export default function Guard({ admin, children }: { admin?: boolean; children: ReactNode }) {
  const { userId, profile, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <Spinner />
  if (!userId) return <Navigate to="/auth" replace state={{ from: loc.pathname + loc.search }} />
  if (profile?.is_blocked) return <div className="wrap pt-10"><Empty title="Аккаунт заблокирован">Обратитесь в бюро находок.</Empty></div>
  if (admin && profile?.role !== 'admin') return <div className="wrap pt-10"><Empty title="Доступ запрещён">Раздел только для администраторов.</Empty></div>
  return <>{children}</>
}
