import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, checkout, errorMessage, getUser } from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import type { PendingCheckout, ReviewedItem } from '../types'
import { money, reviewItems } from '../components/display'
import Notice from '../components/Notice'
import Loading from '../components/Loading'
import ProductImage from '../components/ProductImage'
import TotalsPanel from '../components/TotalsPanel'

function validItem(value: unknown): value is ReviewedItem {
  if (!value || typeof value !== 'object') return false
  const positive = (n: unknown, max: number): n is number =>
    typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max
  return (
    'productId' in value &&
    positive(value.productId, 2147483647) &&
    'quantity' in value &&
    positive(value.quantity, 100) &&
    'price' in value &&
    positive(value.price, 10000000) &&
    'discountedPrice' in value &&
    (value.discountedPrice === null || positive(value.discountedPrice, value.price - 1))
  )
}
function readPending(key: string, customerId: number): PendingCheckout | undefined {
  const raw = sessionStorage.getItem(key)
  if (!raw) return
  const value: unknown = JSON.parse(raw)
  if (
    value &&
    typeof value === 'object' &&
    'customerId' in value &&
    value.customerId === customerId &&
    'key' in value &&
    typeof value.key === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.key) &&
    'items' in value &&
    Array.isArray(value.items) &&
    value.items.length &&
    value.items.length <= 500 &&
    value.items.every(validItem) &&
    new Set(value.items.map((item) => item.productId)).size === value.items.length
  ) {
    return { customerId, key: value.key, items: reviewItems(value.items) }
  }
  throw new Error('Invalid pending checkout')
}
export default function CheckoutPage() {
  const { user } = useAuth()
  return user ? <Review key={user.id} customerId={user.id} /> : null
}
function Review({ customerId }: { customerId: number }) {
  const { user, refresh: refreshSession } = useAuth()
  const { cart, refresh, issue, busy, loading, acknowledge } = useCart()
  const navigate = useNavigate()
  const storageKey = 'cyva:checkout:' + customerId
  const [saved, setSaved] = useState(() => {
    try {
      return readPending(storageKey, customerId)
    } catch {
      return null
    }
  })
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState('')
  const lock = useRef(false)
  useEffect(() => {
    void refresh()
  }, [refresh])
  async function pay() {
    if (
      lock.current ||
      saved === null ||
      (!saved && (!cart?.canCheckout || busy || loading || issue))
    )
      return
    lock.current = true
    setProcessing(true)
    setMessage('')
    let sent = false
    try {
      // Recheck the cookie session in case another tab changed accounts.
      const session = await getUser()
      if (session.user.id !== customerId || session.user.role !== 'CUSTOMER') {
        await refreshSession()
        return
      }
      const attempt = readPending(storageKey, customerId)
      if (attempt?.key !== saved?.key) {
        setSaved(attempt)
        setMessage('تغيرت حالة الطلب. راجع التفاصيل.')
        return
      }
      if (!attempt && !cart) return
      const request = attempt ?? {
        customerId,
        key: crypto.randomUUID(),
        items: reviewItems(cart?.items ?? []),
      }
      sessionStorage.setItem(storageKey, JSON.stringify(request))
      setSaved(request)
      sent = true
      const { order } = await checkout(request.items, request.key)
      sessionStorage.removeItem(storageKey)
      void refresh()
      navigate('/orders/' + order.id + '/confirmation', { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await refreshSession()
        return
      }
      // Only a definitive rejection can release this key for a new review.
      if (sent && error instanceof ApiError && [400, 404, 409, 422].includes(error.status)) {
        sessionStorage.removeItem(storageKey)
        setSaved(undefined)
        setMessage(
          error.status === 409
            ? 'تعذر تأكيد الطلب. راجع الأسعار والمخزون والحقيبة المحدّثة قبل الدفع مجدداً.'
            : errorMessage(error),
        )
        await refresh()
      } else
        setMessage(
          error instanceof ApiError
            ? errorMessage(error)
            : 'تعذر حفظ حالة الطلب بأمان. تحقق من إعدادات المتصفح وراجع طلباتك.',
        )
    } finally {
      setProcessing(false)
      lock.current = false
    }
  }
  const changed = cart?.items.some((i) => i.priceChanged)
  return (
    <section className="container page narrow stack">
      <p className="kicker">حقيبة التسوق ← إتمام الشراء ← التأكيد</p>
      <h1>مراجعة الطلب</h1>
      <div className="split">
        <bdi>{user?.fullName}</bdi>
        <bdi dir="ltr">{user?.email}</bdi>
      </div>
      <Notice>الدفع محاكاة فقط. لن يتم خصم أي مبلغ فعلي.</Notice>
      {message && <Notice tone="error">{message}</Notice>}
      {saved === null ? (
        <Notice tone="error">تعذرت قراءة الطلب السابق. راجع طلباتك قبل محاولة الدفع.</Notice>
      ) : saved ? (
        <div className="panel stack">
          <Notice tone="warning">
            {processing
              ? 'جارٍ التحقق من طلبك…'
              : 'نتيجة الطلب السابق غير مؤكدة. إعادة المحاولة تستخدم الطلب نفسه وقد تُتم الشراء.'}
          </Notice>
          {saved.items.map((i) => (
            <div key={i.productId} className="split">
              <span>
                المنتج رقم {i.productId} × {i.quantity}
              </span>
              {money((i.discountedPrice ?? i.price) * i.quantity)}
            </div>
          ))}
          <strong>
            الإجمالي{' '}
            {money(
              saved.items.reduce((s, i) => s + (i.discountedPrice ?? i.price) * i.quantity, 0),
            )}
          </strong>
          <button
            className="button button-primary"
            disabled={processing}
            onClick={() => void pay()}
          >
            إعادة محاولة الطلب نفسه
          </button>
        </div>
      ) : issue ? (
        <Notice tone="error" retry={refresh}>
          {errorMessage(issue)}
        </Notice>
      ) : loading || !cart ? (
        <Loading />
      ) : !cart.items.length ? (
        <Notice>حقيبتك فارغة.</Notice>
      ) : (
        <div className="panel stack">
          {cart.items.map((i) => (
            <div className="line-item" key={i.productId}>
              <ProductImage src={i.imageUrl} alt={i.name} />
              <div>
                <bdi>{i.name}</bdi>
                <p>
                  {i.quantity} × {money(i.effectivePrice)}
                </p>
                {i.priceChanged && <strong>تغيّر سعر القطعة</strong>}
                {i.availability !== 'AVAILABLE' && (
                  <p className="danger">عدّل هذه القطعة في الحقيبة</p>
                )}
              </div>
            </div>
          ))}
          <TotalsPanel totals={cart} />
          {!cart.canCheckout ? (
            <Notice tone="warning">راجع الحقيبة لحل مشكلات التوفر أو الكمية.</Notice>
          ) : changed ? (
            <button
              className="button button-outline"
              disabled={busy}
              onClick={() =>
                void acknowledge(reviewItems(cart.items)).catch((e) => {
                  setMessage(errorMessage(e))
                  void refresh()
                })
              }
            >
              أوافق على الأسعار المحدّثة
            </button>
          ) : (
            <button
              disabled={processing || busy}
              className="button button-primary"
              onClick={() => void pay()}
            >
              ادفع الآن
            </button>
          )}
        </div>
      )}
      <div className="split">
        <Link className="text-link" to="/cart">
          تعديل الحقيبة
        </Link>
        <Link className="text-link" to="/orders">
          طلباتي
        </Link>
      </div>
    </section>
  )
}
