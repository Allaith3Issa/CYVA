import { Link, useParams } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { getOrder, errorMessage } from '../api'
import { useResource } from '../components/useResource'
import { money, statuses } from '../components/display'
import OrderDetails from '../components/OrderDetails'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
import NotFoundPage from './NotFoundPage'

export default function OrderPage({ confirmation = false }: { confirmation?: boolean }) {
  const id = Number(useParams().id)
  const reduced = useReducedMotion()
  const { loading, data, issue, refresh } = useResource(String(id), () =>
    Number.isInteger(id) && id > 0 && id <= 2147483647 ? getOrder(id) : Promise.resolve(undefined),
  )
  const order = data?.order
  if (!loading && !issue && !order) return <NotFoundPage />
  if (confirmation && order)
    return (
      <section className="page dark-page">
        <motion.div
          initial={reduced ? false : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
        >
          <CircleCheck size={68} />
        </motion.div>
        <h1>تم استلام طلبك</h1>
        <p>
          <bdi>{order.orderNumber}</bdi> · {statuses[order.status]}
        </p>
        <p>
          عدد القطع {order.itemCount} · {money(order.total)}
        </p>
        <div className="row">
          <Link className="button button-gold" to={'/orders/' + id}>
            عرض طلبي
          </Link>
          <Link className="button button-glass" to="/shop">
            متابعة التسوق
          </Link>
        </div>
      </section>
    )
  return (
    <section className="container page stack narrow">
      <Link className="text-link" to="/orders">
        طلباتي
      </Link>
      <h1>تفاصيل الطلب</h1>
      {loading && <Loading />}
      {!!issue && (
        <Notice tone="error" retry={refresh}>
          {errorMessage(issue)}
        </Notice>
      )}
      {order && (
        <article className="panel">
          <OrderDetails order={order} />
        </article>
      )}
    </section>
  )
}
