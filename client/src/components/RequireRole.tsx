import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api'
import type { Role } from '../types'
import Loading from './Loading'
import Notice from './Notice'

export default function RequireRole({ role }: { role: Role }) {
  const { user, loading, issue, refresh } = useAuth()
  const location = useLocation()
  if (loading) return <Loading label="جارٍ التحقق من الحساب…" />
  if (issue)
    return (
      <Notice tone="error" retry={() => void refresh()}>
        {errorMessage(issue)}
      </Notice>
    )
  if (!user)
    return (
      <Navigate
        to={role === 'ADMIN' ? '/admin/login' : '/login'}
        state={{ returnTo: location.pathname + location.search }}
        replace
      />
    )
  if (user.role !== role)
    return (
      <section className="container page">
        <h1>هذه الصفحة غير متاحة لهذا الحساب</h1>
        <Link className="button button-primary" to="/">
          العودة إلى الرئيسية
        </Link>
      </section>
    )
  return <Outlet />
}
