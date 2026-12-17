import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import StoreNavigation from '../components/StoreNavigation'
import Footer from '../components/Footer'
import Modal from '../components/Modal'
import CartContents from '../components/CartContents'
import AssistantWidget from '../components/AssistantWidget'
import { getCategories } from '../api'
import { useResource } from '../components/useResource'
import { useAuth } from '../context/AuthContext'
import type { StoreActions } from '../types'

export default function StoreLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [drawerAt, setDrawerAt] = useState<string>()
  const [assistantAt, setAssistantAt] = useState<number>()
  const customer = user?.role === 'CUSTOMER'
  const checkout = location.pathname === '/checkout'
  useEffect(() => {
    if (location.hash === '#brand') document.getElementById('brand')?.scrollIntoView()
  }, [location.hash])
  function login() {
    navigate('/login', { state: { returnTo: location.pathname + location.search } })
  }
  const collections = useResource('store-categories', getCategories)
  const actions: StoreActions = {
    collections,
    openCart: () => {
      if (customer) setDrawerAt(location.key)
      else if (!user) login()
    },
    openAssistant: () => {
      if (customer) setAssistantAt(user.id)
      else if (!user) login()
    },
  }
  return (
    <div className="store-layout">
      <StoreNavigation cats={collections} key={location.pathname} onBag={actions.openCart} />
      <main id="main-content" tabIndex={-1}>
        <Outlet context={actions} />
      </main>
      <Footer categories={collections.data?.categories ?? []} />
      {customer && drawerAt === location.key && (
        <Modal title="حقيبة التسوق" drawer onClose={() => setDrawerAt(undefined)}>
          <CartContents drawer onNavigate={() => setDrawerAt(undefined)} />
        </Modal>
      )}
      {customer && (
        <AssistantWidget
          key={user.id}
          open={assistantAt === user.id && !checkout}
          onClose={() => setAssistantAt(undefined)}
        />
      )}
      {customer && !checkout && assistantAt !== user.id && (
        <button
          className="assistant-fab"
          aria-label="افتح مساعد التسوق"
          onClick={actions.openAssistant}
        >
          <Sparkles size={25} />
        </button>
      )}
    </div>
  )
}
