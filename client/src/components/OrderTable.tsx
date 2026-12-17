import { useState } from 'react'
import type { Order } from '../types'
import { date, money, statuses } from './display'
import OrderModal from './OrderModal'
import Notice from './Notice'
export default function OrderTable({ orders, refresh }: { orders: Order[]; refresh: () => void }) {
  const [id, setId] = useState<number>()
  if (!orders.length) return <Notice>لا توجد طلبات.</Notice>
  return (
    <>
      <table>
        <thead>
          <tr>
            <th>رقم الطلب</th>
            <th>العميل</th>
            <th>التاريخ</th>
            <th>الإجمالي</th>
            <th>الحالة</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td data-label="رقم الطلب">
                <button className="text-link" dir="ltr" onClick={() => setId(o.id)}>
                  {o.orderNumber}
                </button>
              </td>
              <td data-label="العميل">
                <bdi>{o.user?.fullName ?? '—'}</bdi>
              </td>
              <td data-label="التاريخ">{date(o.createdAt)}</td>
              <td data-label="الإجمالي">{money(o.total)}</td>
              <td data-label="الحالة">
                <span className={'badge ' + o.status.toLowerCase()}>{statuses[o.status]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {id && <OrderModal id={id} onClose={() => setId(undefined)} onChange={refresh} />}
    </>
  )
}
