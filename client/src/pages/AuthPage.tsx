import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ApiError, errorMessage } from '../api'
import { internalReturn } from '../components/display'
import Notice from '../components/Notice'
import Loading from '../components/Loading'

export default function AuthPage({ kind }: { kind: 'login' | 'register' | 'admin' }) {
  const { user, loading, login, createAccount, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState('')
  const admin = kind === 'admin'
  const isRegistration = kind === 'register'
  const title = admin ? 'تسجيل دخول الإدارة' : isRegistration ? 'أنشئ حسابك' : 'أهلاً بعودتك'
  const returnTo = internalReturn(location.state?.returnTo)

  if (loading) return <Loading />
  if (user?.role === 'ADMIN') return <Navigate to={admin ? '/admin/dashboard' : '/'} replace />
  if (user && !admin) return <Navigate to={returnTo} replace />
  if (user && admin)
    return (
      <div className="auth-form">
        <h1>{title}</h1>
        <Notice>للدخول إلى لوحة الإدارة، سجّل الخروج من حساب العميل أولاً.</Notice>
        <button
          className="button button-primary"
          onClick={() => void logout().catch((error: unknown) => setIssue(errorMessage(error)))}
        >
          تسجيل الخروج
        </button>
        {issue && <Notice tone="error">{issue}</Notice>}
      </div>
    )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const values = new FormData(event.currentTarget)
    const email = String(values.get('email') ?? '').trim()
    const password = String(values.get('password') ?? '')
    const fullName = String(values.get('fullName') ?? '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setIssue('أدخل بريداً إلكترونياً صالحاً.')
      return
    }
    if (
      new TextEncoder().encode(password).length > 72 ||
      password.length < (isRegistration ? 8 : 1)
    ) {
      setIssue(
        isRegistration
          ? 'استخدم كلمة مرور من 8 أحرف على الأقل ضمن الحد المسموح.'
          : 'أدخل كلمة مرور صالحة.',
      )
      return
    }
    if (isRegistration && (fullName.length < 2 || fullName.length > 100)) {
      setIssue('أدخل اسماً من حرفين على الأقل.')
      return
    }
    if (isRegistration && password !== values.get('confirm')) {
      setIssue('كلمتا المرور غير متطابقتين.')
      return
    }
    setBusy(true)
    setIssue('')
    try {
      if (isRegistration) await createAccount(fullName, email, password)
      else await login(email, password, admin)
      navigate(admin ? '/admin/dashboard' : returnTo, { replace: true })
    } catch (error) {
      setIssue(
        isRegistration && error instanceof ApiError && error.status === 409
          ? 'البريد الإلكتروني مستخدم بالفعل.'
          : errorMessage(error),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
      <h1>{title}</h1>
      <p className="muted">
        {isRegistration
          ? 'ابدأ رحلتك مع مجموعات CYVA.'
          : admin
            ? 'استخدم حساب الإدارة للوصول إلى لوحة التحكم.'
            : 'سجّل الدخول إلى حسابك في CYVA.'}
      </p>
      {issue && <Notice tone="error">{issue}</Notice>}
      {isRegistration && (
        <label>
          الاسم الكامل
          <input name="fullName" autoComplete="name" maxLength={100} />
        </label>
      )}
      <label>
        البريد الإلكتروني
        <input type="email" name="email" dir="ltr" autoComplete="email" maxLength={254} />
      </label>
      <label>
        كلمة المرور
        <span className="password-field">
          <input
            name="password"
            dir="ltr"
            type={visible ? 'text' : 'password'}
            autoComplete={isRegistration ? 'new-password' : 'current-password'}
          />
          <button
            type="button"
            className="icon-button"
            aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </span>
      </label>
      {isRegistration && (
        <label>
          تأكيد كلمة المرور
          <input
            name="confirm"
            dir="ltr"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
          />
        </label>
      )}
      <button className="button button-primary" type="submit" disabled={busy}>
        {busy ? 'جارٍ التحقق…' : isRegistration ? 'إنشاء حساب' : 'تسجيل الدخول'}
      </button>
      {!admin && (
        <p>
          {isRegistration ? 'لديك حساب؟ ' : 'ليس لديك حساب؟ '}
          <Link to={isRegistration ? '/login' : '/register'} state={location.state}>
            {isRegistration ? 'سجّل الدخول' : 'أنشئ حساباً'}
          </Link>
        </p>
      )}
    </form>
  )
}
