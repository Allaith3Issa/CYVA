import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import { getDashboard, errorMessage } from '../api'
import { useResource } from './useResource'
import { digits, money, statuses } from './display'
import OrderTable from './OrderTable'
import Notice from './Notice'
import Loading from './Loading'
export default function DashboardOverview() {
  const [days, setDays] = useState(7)
  const { data, issue, refresh, loading } = useResource(String(days), () => getDashboard(days))
  const distribution = data
    ? Object.entries(data.orderStatuses).map(([s, value], i) => ({
        name: statuses[s as keyof typeof statuses],
        value,
        fill: ['var(--gold)', 'var(--forest)', 'var(--error)'][i],
      }))
    : []
  return (
    <>
      <div className="split">
        <h2>نظرة عامة</h2>
        <button className="button button-outline" onClick={refresh}>
          تحديث
        </button>
      </div>
      {loading && <Loading />}
      {!!issue && (
        <Notice tone="error" retry={refresh}>
          {errorMessage(issue)}
        </Notice>
      )}
      {data && (
        <>
          <div className="metrics">
            <article>
              إجمالي الإيرادات<strong>{money(data.totalRevenue)}</strong>
            </article>
            <article>
              الطلبات<strong>{digits(data.totalOrders)}</strong>
            </article>
            <article>
              المنتجات<strong>{digits(data.totalProducts)}</strong>
            </article>
            <article>
              العملاء<strong>{digits(data.totalCustomers)}</strong>
            </article>
          </div>
          <div className="chart-grid">
            <section className="panel stack">
              <div className="split">
                <h3>المبيعات {days === 90 ? 'الأسبوعية' : 'اليومية'}</h3>
                <select
                  aria-label="فترة المبيعات"
                  className="sort"
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                >
                  {[7, 30, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} يوماً
                    </option>
                  ))}
                </select>
              </div>
              <div dir="ltr" className="chart">
                <ResponsiveContainer width="100%" height={248}>
                  <AreaChart data={data.sales}>
                    <CartesianGrid vertical={false} strokeDasharray="3 5" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v) => String(v).slice(5)}
                      minTickGap={20}
                    />
                    <YAxis width={72} tickFormatter={digits} />
                    <Tooltip formatter={(v) => money(Number(v))} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="الإيرادات"
                      stroke="var(--forest)"
                      strokeWidth={2}
                      fill="var(--champagne)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <details>
                <summary>عرض قيم المبيعات</summary>
                {data.sales.map((s) => (
                  <p className="split" key={s.date}>
                    <bdi>{s.date}</bdi>
                    {money(s.revenue)} · {s.orders} طلب
                  </p>
                ))}
              </details>
            </section>
            <section className="panel stack">
              <h3>حالات الطلبات</h3>
              {data.totalOrders ? (
                <div className="chart">
                  <ResponsiveContainer width="100%" height={185}>
                    <PieChart>
                      <Pie
                        data={distribution}
                        dataKey="value"
                        innerRadius="62%"
                        outerRadius="92%"
                        isAnimationActive={false}
                      />
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <Notice>لا توجد طلبات بعد.</Notice>
              )}
              {distribution.map((s) => (
                <div key={s.name} className="split">
                  <span>
                    <i style={{ background: s.fill }} />
                    {s.name}
                  </span>
                  {s.value}
                </div>
              ))}
            </section>
          </div>
          <section className="panel stack">
            <h3>تنبيهات المخزون</h3>
            {!data.stockAlerts.length && <p>لا توجد تنبيهات.</p>}
            {data.stockAlerts.map((p) => (
              <Link
                className="split rule"
                key={p.id}
                to={
                  '/admin/inventory?tab=products&active=true&availability=' +
                  (p.stock ? 'low-stock' : 'out-of-stock')
                }
              >
                <bdi>{p.name}</bdi>
                <bdi>{p.sku}</bdi>
                <span className="badge">{p.stock ? 'تبقّى ' + p.stock : 'نفد المخزون'}</span>
              </Link>
            ))}
          </section>
          <section className="stack">
            <div className="split">
              <h3>أحدث الطلبات</h3>
              <Link className="text-link" to="?tab=orders">
                كل الطلبات
              </Link>
            </div>
            <OrderTable orders={data.recentOrders} refresh={refresh} />
          </section>
        </>
      )}
    </>
  )
}
