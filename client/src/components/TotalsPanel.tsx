import type { Totals } from '../types'
import { money } from './display'
export default function TotalsPanel({ totals }: { totals: Totals }) {
  return (
    <dl className="stack">
      <div className="split">
        <dt>المجموع قبل الخصم</dt>
        <dd>{money(totals.subtotal)}</dd>
      </div>
      <div className="split">
        <dt>التوفير</dt>
        <dd>{money(totals.discountTotal)}</dd>
      </div>
      <div className="split rule">
        <dt>الإجمالي</dt>
        <dd>
          <strong>{money(totals.total)}</strong>
        </dd>
      </div>
    </dl>
  )
}
