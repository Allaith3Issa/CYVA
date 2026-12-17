import type { Category } from '../types'
import { categoryName, genders } from './display'
import { useFilters } from './useFilters'

interface Props {
  categories: Category[]
  admin?: boolean
  close?: () => void
}
export default function ProductFilters({ categories, admin, close }: Props) {
  const { query, submit, reset } = useFilters()
  const value = (key: string) => query.get(key) ?? ''
  return (
    <form
      className={admin ? 'toolbar' : 'filters'}
      key={query.toString()}
      onSubmit={(event) => {
        submit(event)
        close?.()
      }}
    >
      <label>
        البحث
        <input
          type="search"
          name="search"
          placeholder={admin ? 'اسم أو علامة أو رقم' : 'اسم المنتج'}
          defaultValue={value('search')}
          maxLength={120}
        />
      </label>
      <label>
        المجموعة
        <select
          name={admin ? 'categoryId' : 'category'}
          defaultValue={value(admin ? 'categoryId' : 'category')}
        >
          <option value="">كل المجموعات</option>
          {categories.map((c) => (
            <option key={c.id} value={admin ? c.id : c.slug}>
              {categoryName(c)}
            </option>
          ))}
        </select>
      </label>
      {!admin && (
        <>
          <div className="pair">
            {['minPrice', 'maxPrice'].map((key, i) => (
              <label key={key}>
                {i ? 'إلى' : 'من'} (ل.س)
                <input type="number" min="0" max="10000000" name={key} defaultValue={value(key)} />
              </label>
            ))}
          </div>
          <label>
            الفئة
            <select name="gender" defaultValue={value('gender')}>
              <option value="">الكل</option>
              {Object.entries(genders).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label>
        التوفر
        <select name="availability" defaultValue={value('availability')}>
          <option value="">الكل</option>
          <option value="in-stock">متوفر</option>
          <option value="out-of-stock">نفد المخزون</option>
          {admin && <option value="low-stock">مخزون منخفض</option>}
        </select>
      </label>
      {['featured', ...(admin ? ['active', 'discounted'] : [])].map((key) => (
        <label key={key}>
          {{ featured: 'منتج مميز', active: 'نشط', discounted: 'مخفّض' }[key]}
          <select name={key} defaultValue={value(key)}>
            <option value="">الكل</option>
            <option value="true">نعم</option>
            <option value="false">لا</option>
          </select>
        </label>
      ))}
      {admin && (
        <label>
          ترتيب حسب
          <select name="sort" defaultValue={value('sort')}>
            <option value="newest">الأحدث</option>
            <option value="oldest">الأقدم</option>
            <option value="price-asc">الأقل سعراً</option>
            <option value="price-desc">الأعلى سعراً</option>
            <option value="stock-asc">الأقل مخزوناً</option>
            <option value="stock-desc">الأعلى مخزوناً</option>
            <option value="name">الاسم</option>
          </select>
        </label>
      )}
      <button className="button button-primary">تطبيق</button>
      <button
        type="button"
        className="button"
        onClick={() => {
          reset()
          close?.()
        }}
      >
        مسح الفلاتر
      </button>
    </form>
  )
}
