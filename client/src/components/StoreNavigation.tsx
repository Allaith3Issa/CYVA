import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import type { Collections } from '../types'
import { errorMessage, getProducts } from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import Modal from './Modal'
import Notice from './Notice'
import Loading from './Loading'
import ProductImage from './ProductImage'
import { categoryImage, categoryName, digits, money } from './display'
import { useResource } from './useResource'

export default function StoreNavigation({ cats, onBag }: { cats: Collections; onBag: () => void }) {
  const { user, logout, loading, issue } = useAuth()
  const { cart } = useCart()
  const [panel, setPanel] = useState<'menu' | 'search' | null>(null)
  const [term, setTerm] = useState('')
  const [debounced, setDebounced] = useState('')
  const [scrolled, setScrolled] = useState(window.scrollY > 24)
  const collections = useRef<HTMLDetailsElement>(null)
  const account = useRef<HTMLDetailsElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const results = useResource('search:' + debounced, () =>
    debounced
      ? getProducts(new URLSearchParams({ search: debounced, limit: '5' })).then(
          ({ products }) => products,
        )
      : Promise.resolve([]),
  )
  const count = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(term.trim()), 400)
    return () => window.clearTimeout(timeout)
  }, [term])
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !account.current?.contains(event.target) &&
        !collections.current?.contains(event.target)
      ) {
        if (account.current) account.current.open = false
        if (collections.current) collections.current.open = false
      }
    }
    document.addEventListener('pointerdown', outside)
    function scroll() {
      setScrolled(window.scrollY > 24)
    }
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', scroll)
      document.removeEventListener('pointerdown', outside)
    }
  }, [])
  function close() {
    setPanel(null)
    if (collections.current) collections.current.open = false
    if (account.current) account.current.open = false
  }
  async function leave() {
    try {
      await logout()
      close()
      navigate('/')
      toast.success('تم تسجيل الخروج')
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }
  const shop = (slug: string) => '/shop?' + new URLSearchParams({ category: slug })
  const pathname = location.pathname + location.search
  const loggedInLinks =
    user?.role === 'ADMIN' ? (
      <Link to="/admin/dashboard" onClick={close}>
        لوحة الإدارة
      </Link>
    ) : (
      <Link to="/orders" onClick={close}>
        طلباتي
      </Link>
    )
  return (
    <header
      className={
        'site-header' + (scrolled || location.pathname !== '/' ? ' site-header-solid' : '')
      }
    >
      <nav className="nav-shell" aria-label="التنقل الرئيسي">
        <button
          className="icon-button mobile-menu"
          aria-label="القائمة"
          onClick={() => setPanel('menu')}
        >
          <Menu size={23} />
        </button>
        <Link to="/" className="brand-link" aria-label="CYVA، الرئيسية" onClick={close}>
          <img src="/images/logo-light.png" alt="CYVA" />
        </Link>
        <div className="nav-links">
          <NavLink to="/" onClick={close}>
            الرئيسية
          </NavLink>
          <NavLink to="/shop" onClick={close}>
            المتجر
          </NavLink>
          <details
            name="nav-menu"
            ref={collections}
            className="nav-dropdown"
            onKeyDown={(event) => {
              if (event.key === 'Escape') close()
            }}
          >
            <summary>
              المجموعات <ChevronDown size={15} />
            </summary>
            <div className="collection-menu">
              {cats.loading && <Loading />}
              {!!cats.issue && (
                <Notice tone="error" retry={cats.refresh}>
                  {errorMessage(cats.issue)}
                </Notice>
              )}
              {cats.data?.categories.map((category) => (
                <Link key={category.id} to={shop(category.slug)} onClick={close}>
                  <img
                    src={
                      category.imageUrl ?? categoryImage[category.slug] ?? '/images/logo-circle.png'
                    }
                    alt=""
                  />
                  <bdi>{categoryName(category)}</bdi>
                </Link>
              ))}
            </div>
          </details>
        </div>
        <div className="nav-actions">
          <button
            className="icon-button"
            aria-label="البحث"
            onClick={() => {
              setTerm('')
              setDebounced('')
              setPanel('search')
            }}
          >
            <Search size={20} />
          </button>
          <details
            name="nav-menu"
            ref={account}
            className="nav-dropdown account"
            onKeyDown={(event) => {
              if (event.key === 'Escape') close()
            }}
          >
            <summary className="icon-button" aria-label="الحساب">
              <UserRound size={20} />
            </summary>
            <div className="account-menu">
              {user ? (
                <>
                  <bdi>{user.fullName}</bdi>
                  {loggedInLinks}
                  <button onClick={() => void leave()}>تسجيل الخروج</button>
                </>
              ) : (
                <>
                  <Link to="/login" state={{ returnTo: pathname }} onClick={close}>
                    تسجيل الدخول
                  </Link>
                  <Link to="/register" state={{ returnTo: pathname }} onClick={close}>
                    إنشاء حساب
                  </Link>
                </>
              )}
            </div>
          </details>
          {!loading && !issue && user?.role !== 'ADMIN' && (
            <button
              className="icon-button bag-icon"
              aria-label={count ? 'حقيبة التسوق، ' + digits(count) : 'حقيبة التسوق'}
              onClick={onBag}
            >
              <ShoppingBag size={21} />
              {count > 0 && <span>{digits(count)}</span>}
            </button>
          )}
        </div>
      </nav>
      {panel === 'menu' && (
        <Modal title="التنقل" drawer onClose={close}>
          <div className="mobile-links">
            <Link to="/" onClick={close}>
              الرئيسية
            </Link>
            <Link to="/shop" onClick={close}>
              المتجر
            </Link>
            {cats.data?.categories.map((category) => (
              <Link key={category.id} to={shop(category.slug)} onClick={close}>
                {categoryName(category)}
              </Link>
            ))}
            {user ? (
              <>
                {loggedInLinks}
                <button onClick={() => void leave()}>تسجيل الخروج</button>
              </>
            ) : (
              <Link to="/login" onClick={close}>
                تسجيل الدخول
              </Link>
            )}
          </div>
        </Modal>
      )}
      {panel === 'search' && (
        <Modal title="ابحث في مجموعات CYVA" onClose={close}>
          <form
            className="search-form"
            onSubmit={(event) => {
              event.preventDefault()
              if (term.trim()) {
                navigate('/shop?' + new URLSearchParams({ search: term.trim() }))
                close()
              }
            }}
          >
            <input
              autoFocus
              aria-label="ابحث عن منتج"
              placeholder="ابحث عن منتج..."
              value={term}
              maxLength={120}
              onChange={(event) => setTerm(event.target.value)}
            />
            {!!term && (
              <button
                type="button"
                className="icon-button"
                aria-label="امسح البحث"
                onClick={() => setTerm('')}
              >
                <X size={17} />
              </button>
            )}
            <button className="button button-primary">
              <Search size={18} />
              <span>بحث</span>
            </button>
          </form>
          <nav className="tabs" aria-label="اختصارات البحث">
            {cats.data?.categories.map((c) => (
              <Link key={c.id} to={shop(c.slug)} onClick={close}>
                {categoryName(c)}
              </Link>
            ))}
          </nav>
          {term.trim() && (
            <Link
              className="text-link"
              to={'/shop?' + new URLSearchParams({ search: term.trim() })}
              onClick={close}
            >
              عرض كل النتائج
            </Link>
          )}
          {term.trim() && (results.loading || debounced !== term.trim()) && <Loading />}
          {debounced &&
            debounced === term.trim() &&
            !results.loading &&
            (results.issue ? (
              <Notice tone="error" retry={results.refresh}>
                {errorMessage(results.issue)}
              </Notice>
            ) : (
              <div className="search-results">
                {results.data?.length ? (
                  results.data.map((product) => (
                    <Link key={product.id} to={'/products/' + product.id} onClick={close}>
                      <ProductImage src={product.images[0]?.url} alt="" />
                      <span>
                        <bdi>{product.name}</bdi>
                        <small>{money(product.effectivePrice)}</small>
                      </span>
                      <ArrowLeft size={17} />
                    </Link>
                  ))
                ) : (
                  <Notice>لا توجد نتائج مطابقة.</Notice>
                )}
              </div>
            ))}
        </Modal>
      )}
    </header>
  )
}
