import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
export default function AuthLayout() {
  const admin = useLocation().pathname.startsWith('/admin')
  return (
    <main className={'auth-layout' + (admin ? ' auth-admin' : '')} id="main-content" tabIndex={-1}>
      <section className="auth-main">
        <Link className="back-link" to="/">
          <ArrowRight size={17} /> العودة إلى المتجر
        </Link>
        <Link to="/" className="auth-brand">
          <img src={admin ? '/images/logo-light.png' : '/images/logo-dark.png'} alt="CYVA" />
        </Link>
        <Outlet />
      </section>
      {admin && (
        <div className="shield" aria-hidden="true">
          <ShieldCheck />
        </div>
      )}
      {!admin && (
        <div className="auth-cover" role="presentation">
          <div>
            <span className="kicker">CYVA</span>
            <p>الأناقة تبدأ من التفاصيل.</p>
          </div>
        </div>
      )}
    </main>
  )
}
