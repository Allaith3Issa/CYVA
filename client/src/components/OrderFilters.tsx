import { statuses } from './display'
import { useFilters } from './useFilters'
export default function OrderFilters({ admin = false }: { admin?: boolean }) {
  const { query, submit, reset } = useFilters()
  return (
    <form className="toolbar" onSubmit={submit} key={query.toString()}>
      {admin && (
        <label>
          رقم الطلب أو اسم العميل
          <input
            type="search"
            maxLength={120}
            name="search"
            defaultValue={query.get('search') ?? ''}
          />
        </label>
      )}
      {admin && query.has('customerId') && (
        <span className="badge">العميل رقم {query.get('customerId')}</span>
      )}
      <label>
        الحالة
        <select name="status" defaultValue={query.get('status') ?? ''}>
          <option value="">كل الحالات</option>
          {Object.entries(statuses).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        الترتيب
        <select name="sort" defaultValue={query.get('sort') ?? 'newest'}>
          <option value="newest">الأحدث</option>
          <option value="oldest">الأقدم</option>
        </select>
      </label>
      <button className="button button-primary">تطبيق</button>
      <button type="button" className="button" onClick={reset}>
        مسح الفلاتر
      </button>
    </form>
  )
}
