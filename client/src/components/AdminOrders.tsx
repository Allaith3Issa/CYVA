import { getDashboard, getOrders, errorMessage } from '../api'
import { useResource } from './useResource'
import { useFilters } from './useFilters'
import { statuses } from './display'
import Loading from './Loading'
import Notice from './Notice'
import Pagination from './Pagination'
import OrderTable from './OrderTable'
import OrderFilters from './OrderFilters'
export default function AdminOrders() {
  const { query, onPage } = useFilters()
  const overview = useResource('summary', () => getDashboard(7))
  const list = useResource(query.toString(), () => getOrders(query, true))
  function refresh() {
    overview.refresh()
    list.refresh()
  }
  return (
    <>
      <div className="split">
        <h2>الطلبات</h2>
        <button className="button button-outline" onClick={refresh}>
          تحديث
        </button>
      </div>
      {overview.data && (
        <div className="metrics">
          <article>
            كل الطلبات<strong>{overview.data.totalOrders}</strong>
          </article>
          {Object.entries(overview.data.orderStatuses).map(([v, n]) => (
            <article key={v}>
              {statuses[v as keyof typeof statuses]}
              <strong>{n}</strong>
            </article>
          ))}
        </div>
      )}
      <OrderFilters admin />
      {(overview.loading || list.loading) && <Loading />}
      {!!(overview.issue || list.issue) && (
        <Notice tone="error" retry={refresh}>
          {errorMessage(overview.issue || list.issue)}
        </Notice>
      )}
      {list.data && (
        <>
          <OrderTable orders={list.data.orders} refresh={refresh} />
          <Pagination info={list.data.pagination} onPage={onPage} />
        </>
      )}
    </>
  )
}
