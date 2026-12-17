import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import RequireRole from './components/RequireRole'
import StoreLayout from './layouts/StoreLayout'
import AuthLayout from './layouts/AuthLayout'
import AdminLayout from './layouts/AdminLayout'
import HomePage from './pages/HomePage'
import ShopPage from './pages/ShopPage'
import ProductPage from './pages/ProductPage'
import AuthPage from './pages/AuthPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import OrderPage from './pages/OrderPage'
import Loading from './components/Loading'
import NotFoundPage from './pages/NotFoundPage'

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'))
const InventoryPage = lazy(() => import('./pages/InventoryPage'))

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.getElementById('main-content')?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <>
      <a className="skip-link" href="#main-content">
        انتقل إلى المحتوى
      </a>
      <Routes>
        <Route element={<StoreLayout />}>
          <Route index element={<HomePage />} />
          <Route path="shop" element={<ShopPage />} />
          <Route path="products/:id" element={<ProductPage />} />
          <Route element={<RequireRole role="CUSTOMER" />}>
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderPage />} />
            <Route path="orders/:id/confirmation" element={<OrderPage confirmation />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route element={<AuthLayout />}>
          <Route path="login" element={<AuthPage kind="login" />} />
          <Route path="register" element={<AuthPage kind="register" />} />
          <Route path="admin/login" element={<AuthPage kind="admin" />} />
        </Route>
        <Route element={<RequireRole role="ADMIN" />}>
          <Route element={<AdminLayout />}>
            <Route path="admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route
              path="admin/dashboard"
              element={
                <Suspense fallback={<Loading />}>
                  <AdminDashboardPage />
                </Suspense>
              }
            />
            <Route
              path="admin/inventory"
              element={
                <Suspense fallback={<Loading />}>
                  <InventoryPage />
                </Suspense>
              }
            />
          </Route>
        </Route>
      </Routes>
    </>
  )
}
