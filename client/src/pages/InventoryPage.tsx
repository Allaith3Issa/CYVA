import { Link, useSearchParams } from 'react-router-dom'
import AdminProducts from '../components/AdminProducts'
import AdminCategories from '../components/AdminCategories'
export default function InventoryPage() {
  const [params] = useSearchParams()
  const categories = params.get('tab') === 'categories'
  return (
    <div className="stack">
      <nav className="tabs" aria-label="أقسام المخزون">
        <Link className={!categories ? 'active' : ''} to="?tab=products">
          المنتجات
        </Link>
        <Link className={categories ? 'active' : ''} to="?tab=categories">
          المجموعات
        </Link>
      </nav>
      {categories ? <AdminCategories /> : <AdminProducts />}
    </div>
  )
}
