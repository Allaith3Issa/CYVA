import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import type { StoreActions } from '../types'
import { errorMessage, getProducts } from '../api'
import { useFilters } from '../components/useFilters'
import { useResource } from '../components/useResource'
import { categoryName, digits } from '../components/display'
import Notice from '../components/Notice'
import Loading from '../components/Loading'
import Modal from '../components/Modal'
import ProductCard from '../components/ProductCard'
import ProductFilters from '../components/ProductFilters'
import Pagination from '../components/Pagination'

export default function ShopPage() {
  const { query, change, onPage, reset } = useFilters()
  const [open, setOpen] = useState(false)
  const { collections: cats } = useOutletContext<StoreActions>()
  const categories = cats.data?.categories ?? []
  const current = categories.find((c) => c.slug === query.get('category'))
  query.set('limit', '12')
  const { data, issue, refresh, loading } = useResource(query.toString(), () => getProducts(query))
  return (
    <section className="page container stack">
      <div className="shop-banner">
        <p>مجموعات CYVA</p>
        <h1>{current ? categoryName(current) : 'كل القطع'}</h1>
      </div>
      {!!cats.issue && (
        <Notice tone="error" retry={cats.refresh}>
          {errorMessage(cats.issue)}
        </Notice>
      )}
      <nav aria-label="المجموعات" className="tabs">
        <button className={!current ? 'active' : ''} onClick={() => change('category', '')}>
          الكل
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            className={c === current ? 'active' : ''}
            onClick={() => change('category', c.slug)}
          >
            {categoryName(c)}
          </button>
        ))}
      </nav>
      <div className="catalog">
        <aside className="desktop-filters">
          <ProductFilters key={categories.length} categories={categories} />
        </aside>
        <div className="stack">
          <div className="split">
            <button className="button button-outline filters-toggle" onClick={() => setOpen(true)}>
              <SlidersHorizontal size={17} />
              الفلاتر
            </button>
            <span aria-live="polite">{data && digits(data.pagination.total) + ' نتيجة'}</span>
            <select
              className="sort"
              aria-label="ترتيب المنتجات"
              value={query.get('sort') ?? 'newest'}
              onChange={(event) => change('sort', event.target.value)}
            >
              <option value="newest">الأحدث</option>
              <option value="price-asc">السعر من الأقل</option>
              <option value="price-desc">السعر من الأعلى</option>
            </select>
          </div>
          {loading && <Loading />}
          {!!issue && (
            <Notice tone="error" retry={refresh}>
              {errorMessage(issue)}
            </Notice>
          )}
          {data && (
            <>
              {!data.products.length && (
                <Notice>
                  لا توجد نتائج مطابقة.
                  <button className="text-link" onClick={reset}>
                    عرض كل المنتجات
                  </button>
                </Notice>
              )}
              <div className="product-grid">
                {data.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination info={data.pagination} onPage={onPage} />
            </>
          )}
        </div>
      </div>
      {open && (
        <Modal title="تصفية المنتجات" drawer onClose={() => setOpen(false)}>
          <ProductFilters categories={categories} close={() => setOpen(false)} />
        </Modal>
      )}
    </section>
  )
}
