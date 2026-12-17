import { useState } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { ShoppingBag, Minus, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { ApiError, errorMessage } from '../api'
import type { Product } from '../types'
export default function Purchase({
  product,
  compact = false,
}: {
  product: Product
  compact?: boolean
}) {
  const { user, loading, issue } = useAuth()
  const cart = useCart()
  const [count, setCount] = useState(1)
  const navigate = useNavigate()
  const location = useLocation()
  const inBag = cart.cart?.items.find((i) => i.productId === product.id)?.quantity ?? 0
  const max = Math.min(100, product.stock) - inBag
  const quantity = Math.min(count, max)
  if (loading || issue || user?.role === 'ADMIN' || !product.stock) return null
  if (max <= 0)
    return (
      <Link className="text-link" to="/cart">
        راجع الكمية في الحقيبة
      </Link>
    )
  async function add(buy: boolean) {
    if (!user) {
      navigate('/login', { state: { returnTo: location.pathname + location.search } })
      return
    }
    try {
      await cart.add(product.id, quantity)
      setCount(1)
      toast.success('أُضيفت القطعة إلى الحقيبة')
      if (buy) navigate('/checkout')
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.status === 409
          ? 'الكمية المطلوبة غير متاحة. راجع حقيبتك.'
          : errorMessage(error),
      )
      void cart.refresh()
    }
  }
  return (
    <div className={compact ? 'quick-add' : 'purchase row'}>
      {!compact && (
        <div className="quantity">
          <button
            aria-label="إنقاص الكمية"
            disabled={quantity <= 1}
            onClick={() => setCount(quantity - 1)}
            className="icon-button"
          >
            <Minus size={16} />
          </button>
          {quantity}
          <button
            aria-label="زيادة الكمية"
            disabled={quantity >= max}
            onClick={() => setCount(quantity + 1)}
            className="icon-button"
          >
            <Plus size={16} />
          </button>
        </div>
      )}
      <button
        disabled={cart.busy || cart.loading}
        className={compact ? 'icon-button' : 'button button-primary'}
        aria-label={'أضف إلى الحقيبة، ' + product.name}
        onClick={() => void add(false)}
      >
        <ShoppingBag size={18} />
        {!compact && 'أضف إلى الحقيبة'}
      </button>
      {!compact && (
        <button
          className="button button-gold"
          disabled={cart.busy || cart.loading}
          onClick={() => void add(true)}
        >
          اشترِ الآن
        </button>
      )}
    </div>
  )
}
