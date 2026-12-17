import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage, getCustomer, getCustomers, getDashboard } from '../api'
import { date, money } from './display'
import { useResource } from './useResource'
import { useFilters } from './useFilters'
import Loading from './Loading'
import Modal from './Modal'
import Notice from './Notice'
import Pagination from './Pagination'
import OrderTable from './OrderTable'

function CustomerDialog({
  id,
  close,
  refresh,
}: {
  id: number
  close: () => void
  refresh: () => void
}) {
  const detail = useResource(String(id), () => getCustomer(id))
  const c = detail.data?.customer
  return (
    <Modal title="بيانات العميل" onClose={close}>
      {detail.loading && <Loading />}
      {!!detail.issue && (
        <Notice tone="error" retry={detail.refresh}>
          {errorMessage(detail.issue)}
        </Notice>
      )}
      {c && (
        <div className="stack">
          <div>
            <strong>
              <bdi>{c.fullName}</bdi> · {c.id}
            </strong>
            <p>
              <bdi dir="ltr">{c.email}</bdi>
            </p>
            <p>سجّل في {date(c.createdAt)}</p>
          </div>
          <div className="split">
            <span>الطلبات {c.totalOrders}</span>
            <strong>المشتريات {money(c.totalPurchases)}</strong>
          </div>
          <h3>آخر الطلبات</h3>
          <OrderTable
            orders={c.recentOrders?.map((o) => ({ ...o, user: c })) ?? []}
            refresh={() => {
              detail.refresh()
              refresh()
            }}
          />
          <Link className="text-link" to={'?tab=orders&customerId=' + id}>
            كل طلبات العميل
          </Link>
        </div>
      )}
    </Modal>
  )
}

export default function AdminCustomers() {
  const { query, submit, onPage, reset } = useFilters()
  const [selected, setSelected] = useState<number>()
  const { data, issue, refresh, loading } = useResource(query.toString(), () => getCustomers(query))
  const summary = useResource('customers', () => getDashboard(7))
  function reload() {
    summary.refresh()
    refresh()
  }
  return (
    <>
      <div className="split">
        <h2>العملاء</h2>
        <button className="button button-outline" onClick={reload}>
          تحديث
        </button>
      </div>
      <div className="metrics">
        {summary.data && (
          <article>
            العملاء المسجلون<strong>{summary.data.totalCustomers}</strong>
          </article>
        )}
        {data && (
          <article>
            العملاء المشترون<strong>{data.purchasingCustomers}</strong>
          </article>
        )}
      </div>
      <form className="toolbar" onSubmit={submit} key={query.toString()}>
        <label>
          الاسم أو البريد الإلكتروني
          <input name="search" defaultValue={query.get('search') ?? ''} maxLength={120} />
        </label>
        <label>
          الترتيب
          <select name="sort" defaultValue={query.get('sort') ?? 'newest'}>
            <option value="newest">الأحدث</option>
            <option value="name">الاسم</option>
            <option value="spending">الأعلى إنفاقاً</option>
            <option value="orders">الأكثر طلباً</option>
          </select>
        </label>
        <button className="button button-primary">بحث</button>
        <button type="button" className="button" onClick={reset}>
          مسح
        </button>
      </form>
      {loading && <Loading />}
      {!!(summary.issue || issue) && (
        <Notice tone="error" retry={reload}>
          {errorMessage(summary.issue || issue)}
        </Notice>
      )}
      {data &&
        (!data.customers.length ? (
          <Notice>لا يوجد عملاء مطابقون.</Notice>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>الرقم</th>
                  <th>العميل</th>
                  <th>البريد الإلكتروني</th>
                  <th>تاريخ التسجيل</th>
                  <th>الطلبات</th>
                  <th>المشتريات</th>
                </tr>
              </thead>
              <tbody>
                {data.customers.map((c) => (
                  <tr key={c.id}>
                    <td data-label="الرقم">{c.id}</td>
                    <td data-label="العميل">
                      <button className="text-link" onClick={() => setSelected(c.id)}>
                        <bdi>{c.fullName}</bdi>
                      </button>
                    </td>
                    <td data-label="البريد">
                      <bdi dir="ltr">{c.email}</bdi>
                    </td>
                    <td data-label="التسجيل">{date(c.createdAt)}</td>
                    <td data-label="الطلبات">{c.totalOrders}</td>
                    <td data-label="المشتريات">{money(c.totalPurchases)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination info={data.pagination} onPage={onPage} />
          </>
        ))}
      {selected && (
        <CustomerDialog id={selected} close={() => setSelected(undefined)} refresh={reload} />
      )}
    </>
  )
}
