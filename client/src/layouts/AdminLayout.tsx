import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Package, Store, LogOut, Menu } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api'
import Modal from '../components/Modal'

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [toggle, setToggle] = useState(false)
  const [mobile, setMobile] = useState(false)
  async function leave() {
    try {
      await logout()
      navigate('/admin/login', { replace: true })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const links = (
    <nav className="side-links" aria-label="الإدارة" onClick={() => setMobile(false)}>
      <NavLink to="/admin/dashboard" aria-label="لوحة التحكم">
        <LayoutDashboard />
        <span>لوحة التحكم</span>
      </NavLink>
      <NavLink to="/admin/inventory" aria-label="المخزون">
        <Package />
        <span>المخزون</span>
      </NavLink>
      <Link to="/" aria-label="عرض المتجر">
        <Store />
        <span>عرض المتجر</span>
      </Link>
      <button onClick={() => void leave()} aria-label="تسجيل الخروج">
        <LogOut />
        <span>تسجيل الخروج</span>
      </button>
    </nav>
  )
  return (
    <div className={'admin-layout' + (toggle ? ' toggled' : '')}>
      <aside className="sidebar">
        <img src="/images/logo-circle.png" alt="CYVA" />
        {links}
      </aside>
      <div>
        <header className="admin-head split">
          <div className="row">
            <button
              className="icon-button"
              aria-label="القائمة الجانبية"
              onClick={() => {
                if (matchMedia('(max-width:767px)').matches) setMobile(true)
                else setToggle(!toggle)
              }}
            >
              <Menu />
            </button>
            <h1>{pathname === '/admin/inventory' ? 'إدارة المخزون' : 'لوحة التحكم'}</h1>
          </div>
          <details className="nav-dropdown">
            <summary className="avatar" aria-label="حساب الإدارة">
              {user?.fullName
                .split(' ')
                .map((s) => s[0])
                .slice(0, 2)
                .join('')}
            </summary>
            <div className="account-menu">
              <bdi>{user?.fullName}</bdi>
              <Link to="/">عرض المتجر</Link>
              <button onClick={() => void leave()}>تسجيل الخروج</button>
            </div>
          </details>
        </header>
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      {mobile && (
        <Modal title="الإدارة" drawer onClose={() => setMobile(false)}>
          {links}
        </Modal>
      )}
    </div>
  )
}
