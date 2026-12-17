import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2, Minus, Plus } from 'lucide-react'
import { errorMessage } from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { money, reviewItems } from './display'
import Loading from './Loading'
import Modal from './Modal'
import Notice from './Notice'
import ProductImage from './ProductImage'
import TotalsPanel from './TotalsPanel'

const warnings = {
  AVAILABLE: '',
  INACTIVE: 'توقف عرض هذا المنتج. احذفه للمتابعة.',
  OUT_OF_STOCK: 'نفد المخزون. احذف القطعة للمتابعة.',
  INSUFFICIENT_STOCK: 'الكمية تتجاوز المخزون. خفّض الكمية أو احذف القطعة.',
}
export default function CartContents({
  drawer,
  onNavigate,
}: {
  drawer?: boolean
  onNavigate?: () => void
}) {
  const { cart, busy, loading, issue, refresh, remove, setQuantity, acknowledge } = useCart()
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  async function update(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
      await refresh()
    }
  }
  const { user } = useAuth()
  let pending = false
  try {
    pending = !!sessionStorage.getItem('cyva:checkout:' + user?.id)
  } catch {
    /* Checkout reports unavailable storage before submitting. */
  }
  const recovery = pending && (
    <Link className="button button-outline" to="/checkout" onClick={onNavigate}>
      راجع الطلب السابق غير المؤكد
    </Link>
  )
  const shop = (
    <Link to="/shop" className="text-link" onClick={onNavigate}>
      متابعة التسوق
    </Link>
  )
  if (issue)
    return (
      <Notice tone="error" retry={refresh}>
        {errorMessage(issue)}
      </Notice>
    )
  if (loading || !cart) return <Loading />
  if (!cart.items.length)
    return (
      <Notice>
        حقيبتك فارغة. {shop} {recovery}
      </Notice>
    )
  const changed = cart.items.some((i) => i.priceChanged)
  return (
    <div className={drawer ? 'stack' : 'cart-grid'}>
      <div className="stack">
        {cart.items.map((i) => (
          <article className="line-item" key={i.productId}>
            <ProductImage src={i.imageUrl} alt={i.name} />
            <div className="stack">
              <div className="split">
                <strong>
                  <bdi>{i.name}</bdi>
                </strong>
                <span>{money(i.effectivePrice)}</span>
              </div>
              {i.priceChanged && (
                <Notice tone="warning">تغير السعر إلى {money(i.effectivePrice)}</Notice>
              )}
              {warnings[i.availability] && (
                <Notice tone="warning">{warnings[i.availability]}</Notice>
              )}
              <div className="split">
                <div className="quantity">
                  <button
                    className="icon-button"
                    disabled={busy || i.quantity <= 1 || !i.stock || i.availability === 'INACTIVE'}
                    aria-label={'إنقاص كمية ' + i.name}
                    onClick={() =>
                      void update(() => setQuantity(i.productId, Math.min(i.quantity - 1, i.stock)))
                    }
                  >
                    <Minus size={16} />
                  </button>
                  {i.quantity}
                  <button
                    className="icon-button"
                    aria-label={'زيادة كمية ' + i.name}
                    disabled={
                      busy || i.quantity >= Math.min(100, i.stock) || i.availability !== 'AVAILABLE'
                    }
                    onClick={() => void update(() => setQuantity(i.productId, i.quantity + 1))}
                  >
                    <Plus size={16} />
                  </button>
                </div>
                {i.availability === 'INSUFFICIENT_STOCK' && (
                  <button
                    disabled={busy}
                    className="text-link"
                    onClick={() => void update(() => setQuantity(i.productId, i.stock))}
                  >
                    اختر المتاح ({i.stock})
                  </button>
                )}
                <button
                  disabled={busy}
                  className="icon-button danger"
                  aria-label={'حذف ' + i.name}
                  onClick={() => void update(() => remove(i.productId))}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          </article>
        ))}
        <div className="split">
          {shop}
          <button disabled={busy} className="button danger" onClick={() => setConfirm(true)}>
            إفراغ الحقيبة
          </button>
        </div>
      </div>
      <aside className="panel stack summary">
        <TotalsPanel totals={cart} />
        {recovery}
        {error && <Notice tone="error">{error}</Notice>}
        {changed && (
          <button
            className="button button-outline"
            disabled={busy}
            onClick={() => void update(() => acknowledge(reviewItems(cart.items)))}
          >
            أوافق على الأسعار الحالية
          </button>
        )}
        {drawer && (
          <Link className="text-link" to="/cart" onClick={onNavigate}>
            عرض الحقيبة
          </Link>
        )}
        {cart.canCheckout && !changed && !busy && !pending ? (
          <Link to="/checkout" className="button button-primary" onClick={onNavigate}>
            إتمام الشراء
          </Link>
        ) : (
          <button className="button button-primary" disabled>
            إتمام الشراء
          </button>
        )}
      </aside>
      {confirm && (
        <Modal title="إفراغ الحقيبة؟" onClose={() => setConfirm(false)}>
          <p>ستُحذف كل القطع من حقيبتك.</p>
          <div className="row">
            <button
              className="button button-primary"
              onClick={() => {
                setConfirm(false)
                void update(() => remove())
              }}
            >
              تأكيد الحذف
            </button>
            <button className="button" onClick={() => setConfirm(false)}>
              تراجع
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
