import type { Order } from '../types'
import { date, money, statuses } from './display'
import ProductImage from './ProductImage'
import TotalsPanel from './TotalsPanel'

export default function OrderDetails({ order }: { order: Order }) {
  return (
    <div className="stack">
      <div className="split">
        <strong dir="ltr">{order.orderNumber}</strong>
        {date(order.createdAt)}
        <span className={'badge ' + order.status.toLowerCase()}>{statuses[order.status]}</span>
      </div>
      {order.user && (
        <p>
          <bdi>{order.user.fullName}</bdi> · <bdi dir="ltr">{order.user.email}</bdi>
        </p>
      )}
      {order.items?.map((i) => (
        <div className="line-item" key={i.productId}>
          <ProductImage src={i.imageUrl} alt={i.productName} />
          <div>
            <strong>
              <bdi>{i.productName}</bdi>
            </strong>
            <div className="split">
              <span>
                {i.quantity} × {money(i.finalUnitPrice)}{' '}
                {i.finalUnitPrice !== i.originalUnitPrice && (
                  <del>{money(i.originalUnitPrice)}</del>
                )}
              </span>
              <strong>{money(i.lineTotal)}</strong>
            </div>
          </div>
        </div>
      ))}
      <TotalsPanel totals={order} />
      <small>طريقة الدفع محاكاة فقط</small>
    </div>
  )
}
