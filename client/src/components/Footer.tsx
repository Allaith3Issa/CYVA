import { useAuth } from '../context/AuthContext'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Category } from '../types'
import { categoryName } from './display'

export default function Footer({ categories }: { categories: Category[] }) {
  const { user } = useAuth()
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" aria-label="CYVA، الرئيسية">
            <img src="/images/logo-light.png" alt="CYVA" />
          </Link>
          <p>ساعات وإكسسوارات مختارة، لتفاصيل تحمل طابعك.</p>
        </div>
        <div>
          <h2>تسوّق</h2>
          <Link to="/shop">كل المنتجات</Link>
          {categories.map((category) => (
            <Link
              key={category.id}
              to={'/shop?' + new URLSearchParams({ category: category.slug })}
            >
              {categoryName(category)}
            </Link>
          ))}
        </div>
        <div>
          <h2>CYVA</h2>
          <Link to="/#brand">عن العلامة</Link>
          {user?.role === 'ADMIN' ? (
            <Link to="/admin/dashboard">لوحة الإدارة</Link>
          ) : user ? (
            <Link to="/orders">طلباتي</Link>
          ) : (
            <Link to="/login">تسجيل الدخول</Link>
          )}
        </div>
        <div>
          <h2>اعثر على قطعتك</h2>
          <Link to="/shop" className="text-link">
            استكشف المجموعات <ArrowLeft size={18} />
          </Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© CYVA</span>
        <span>الأسعار بالليرة السورية الجديدة</span>
      </div>
    </footer>
  )
}
