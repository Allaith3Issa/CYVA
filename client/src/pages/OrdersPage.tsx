import { Link } from 'react-router-dom'
import { errorMessage, getOrders } from '../api'
import { useFilters } from '../components/useFilters'
import { useResource } from '../components/useResource'
import { date, money, statuses } from '../components/display'
import OrderFilters from '../components/OrderFilters'
import Notice from '../components/Notice'
import Loading from '../components/Loading'
import Pagination from '../components/Pagination'
export default function OrdersPage() {
  const { query, onPage } = useFilters()
  const { data, loading, issue, refresh } = useResource(query.toString(), () => getOrders(query))
  return (
    <section className="container page stack narrow">
      <h1>طلباتي</h1>
      <OrderFilters />
      {loading && <Loading />}
      {!!issue && (
        <Notice tone="error" retry={refresh}>
          {errorMessage(issue)}
        </Notice>
      )}
      {data && !data.orders.length && <Notice>لا توجد طلبات لعرضها.</Notice>}
      {data?.orders.map((o) => (
        <article key={o.id} className="panel stack">
          <div className="split">
            <strong dir="ltr">{o.orderNumber}</strong>
            <span className={'badge ' + o.status.toLowerCase()}>{statuses[o.status]}</span>
          </div>
          <div className="split">
            <span>{date(o.createdAt)}</span>
            <span>عدد القطع {o.itemCount}</span>
            <strong>{money(o.total)}</strong>
            <Link to={'/orders/' + o.id} className="text-link">
              عرض التفاصيل
            </Link>
          </div>
        </article>
      ))}
      {data && <Pagination info={data.pagination} onPage={onPage} />}
    </section>
  )
}
