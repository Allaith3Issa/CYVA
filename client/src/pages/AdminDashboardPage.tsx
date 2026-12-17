import { Link, useSearchParams } from 'react-router-dom'
import DashboardOverview from '../components/DashboardOverview'
import AdminOrders from '../components/AdminOrders'
import AdminCustomers from '../components/AdminCustomers'
export default function AdminDashboardPage() {
  const [params] = useSearchParams()
  const tab = params.get('tab') ?? 'overview'
  return (
    <div className="stack">
      <nav className="tabs" aria-label="أقسام لوحة التحكم">
        {Object.entries({ overview: 'نظرة عامة', orders: 'الطلبات', customers: 'العملاء' }).map(
          ([key, title]) => (
            <Link className={tab === key ? 'active' : ''} key={key} to={'?tab=' + key}>
              {title}
            </Link>
          ),
        )}
      </nav>
      {tab === 'customers' ? (
        <AdminCustomers />
      ) : tab === 'orders' ? (
        <AdminOrders />
      ) : (
        <DashboardOverview />
      )}
    </div>
  )
}
