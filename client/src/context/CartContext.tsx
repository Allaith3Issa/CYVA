import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { acknowledgePrices, addCartItem, deleteCartItem, getCart, setCartQuantity } from '../api'
import type { Cart, ReviewedItem } from '../types'
import { useAuth } from './AuthContext'

interface CartState {
  cart: Cart | null
  loading: boolean
  busy: boolean
  issue: unknown
  refresh: () => Promise<void>
  add: (id: number, quantity: number) => Promise<void>
  setQuantity: (id: number, quantity: number) => Promise<void>
  remove: (id?: number) => Promise<void>
  acknowledge: (items: ReviewedItem[]) => Promise<void>
}
export const CartContext = createContext<CartState | null>(null)

export function useCartState() {
  const { user, loading: authLoading } = useAuth()
  const customerId = user?.role === 'CUSTOMER' && !authLoading ? user.id : null
  const [result, setResult] = useState<{ owner: number; cart: Cart } | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState<unknown>(null)
  const revision = useRef(0)
  const active = useRef(false)
  const refresh = useCallback(async () => {
    if (customerId === null) return
    const current = ++revision.current
    setLoading(true)
    setIssue(null)
    try {
      const { cart } = await getCart()
      if (current === revision.current) setResult({ owner: customerId, cart })
    } catch (error) {
      if (current === revision.current) setIssue(error)
    } finally {
      if (current === revision.current) setLoading(false)
    }
  }, [customerId])
  useEffect(() => {
    let current = true
    if (customerId !== null)
      queueMicrotask(() => {
        if (current) void refresh()
      })
    return () => {
      current = false
    }
  }, [customerId, refresh])
  const mutate = useCallback(
    async (operation: () => Promise<{ cart: Cart }>) => {
      if (customerId === null || active.current) throw new Error('Cart unavailable')
      active.current = true
      const current = ++revision.current
      setBusy(true)
      setIssue(null)
      setLoading(false)
      try {
        const { cart } = await operation()
        if (current === revision.current) setResult({ owner: customerId, cart })
      } finally {
        active.current = false
        setBusy(false)
      }
    },
    [customerId],
  )
  const value = useMemo<CartState>(
    () => ({
      cart: customerId !== null && result?.owner === customerId ? result.cart : null,
      loading: customerId !== null && loading,
      issue: customerId === null ? null : issue,
      busy,
      refresh,
      add: (id, count) => mutate(() => addCartItem(id, count)),
      setQuantity: (id, count) => mutate(() => setCartQuantity(id, count)),
      remove: (id) => mutate(() => deleteCartItem(id)),
      acknowledge: (items) => mutate(() => acknowledgePrices(items)),
    }),
    [customerId, result, loading, issue, busy, refresh, mutate],
  )
  return value
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('CartProvider is required.')
  return value
}
