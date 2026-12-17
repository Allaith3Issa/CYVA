import { Watch } from 'lucide-react'
import { Link } from 'react-router-dom'
export default function NotFoundPage() {
  return (
    <section className="page dark-page">
      <Watch size={64} />
      <h1>404</h1>
      <h2>لم نجد هذه الصفحة</h2>
      <p>ربما تغير عنوانها أو لم تعد متاحة.</p>
      <div className="row">
        <Link className="button button-gold" to="/">
          العودة إلى الرئيسية
        </Link>
        <Link className="button button-glass" to="/shop">
          استكشف المجموعات
        </Link>
      </div>
    </section>
  )
}
