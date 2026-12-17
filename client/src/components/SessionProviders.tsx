import type { ReactNode } from 'react'
import { AuthContext, useAuthState } from '../context/AuthContext'
import { CartContext, useCartState } from '../context/CartContext'

interface Props {
  children: ReactNode
}
export default function SessionProviders({ children }: Props) {
  const session = useAuthState()
  // Changing identity discards the previous account's cart, forms and conversation.
  return (
    <AuthContext.Provider value={session}>
      <ShoppingSession key={session.user?.id ?? 'guest'}>{children}</ShoppingSession>
    </AuthContext.Provider>
  )
}
function ShoppingSession({ children }: Props) {
  const cart = useCartState()
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>
}
