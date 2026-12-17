import { useRef } from 'react'
import { ArrowLeft, ArrowUpLeft, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { errorMessage, getProducts } from '../api'
import type { StoreActions } from '../types'
import { useAuth } from '../context/AuthContext'
import { categoryImage, categoryName } from '../components/display'
import { useResource } from '../components/useResource'
import ProductCard from '../components/ProductCard'
import Loading from '../components/Loading'
import Notice from '../components/Notice'

const collectionOrder = ['watches', 'necklaces', 'belts', 'prayer-beads']
function position(slug: string) {
  const index = collectionOrder.indexOf(slug)
  return index < 0 ? collectionOrder.length : index
}
export default function HomePage() {
  const reduced = useReducedMotion()
  const carousel = useRef<HTMLDivElement>(null)
  function scroll(step: number) {
    const row = carousel.current
    if (row)
      row.scrollBy({
        left: step * row.clientWidth * 0.85,
        behavior: reduced ? 'instant' : 'smooth',
      })
  }
  const { openAssistant, collections: categories } = useOutletContext<StoreActions>()
  const { user, loading, issue } = useAuth()
  const featured = useResource('home-featured', () =>
    getProducts(new URLSearchParams({ featured: 'true', limit: '12' })),
  )
  const arrivals = useResource('home-arrivals', () =>
    getProducts(new URLSearchParams({ sort: 'newest', limit: '4' })),
  )
  return (
    <>
      <section className="hero">
        <img className="hero-image" src="/images/hero.webp" alt="" fetchPriority="high" />
        <div className="hero-shade" />
        <motion.div
          className="container hero-inner"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <span className="hero-eyebrow">
            <span /> ساعات وإكسسوارات
          </span>
          <h1>
            تفاصيل تليق
            <br />
            بأسلوبك.
          </h1>
          <p>من ساعة ترافقك كل يوم إلى قطعة تُهدى في مناسبة خاصة. اكتشف مجموعات CYVA المختارة.</p>
          <div className="hero-actions">
            <Link className="button button-gold" to="/shop">
              تسوّق الآن <ArrowLeft size={19} />
            </Link>
            <a className="button button-glass" href="#collections">
              استكشف المجموعات
            </a>
          </div>
        </motion.div>
      </section>
      <section className="container section" id="collections">
        <div className="section-heading">
          <div>
            <p className="kicker">مجموعات CYVA</p>
            <h2>اختر مجموعتك</h2>
          </div>
          <Link className="text-link" to="/shop">
            عرض الكل <ArrowLeft size={18} />
          </Link>
        </div>
        {categories.loading && <Loading />}
        {!!categories.issue && (
          <Notice tone="error" retry={categories.refresh}>
            {errorMessage(categories.issue)}
          </Notice>
        )}
        {categories.data?.categories.length === 0 && <Notice>لا توجد مجموعات متاحة حالياً.</Notice>}
        <div className="collections-grid">
          {categories.data?.categories
            .slice()
            .sort((a, b) => position(a.slug) - position(b.slug))
            .map((category) => (
              <Link
                className="collection-tile"
                key={category.id}
                to={'/shop?' + new URLSearchParams({ category: category.slug })}
              >
                <img
                  src={
                    categoryImage[category.slug] ?? category.imageUrl ?? '/images/logo-circle.png'
                  }
                  alt=""
                  loading="lazy"
                />
                <span>
                  <bdi>{categoryName(category)}</bdi>
                  <span className="tile-arrow">
                    <ArrowUpLeft size={21} />
                  </span>
                </span>
              </Link>
            ))}
        </div>
      </section>
      <section className="featured-section">
        <div className="container section">
          <div className="section-heading">
            <div>
              <p className="kicker">اختيارات CYVA</p>
              <h2>قطع مميزة</h2>
            </div>
            <div className="row">
              <Link className="text-link" to="/shop?featured=true">
                عرض القطع المميزة <ArrowLeft size={18} />
              </Link>
              {!!featured.data?.products.length && (
                <>
                  <button
                    className="icon-button"
                    aria-label="القطع السابقة"
                    onClick={() => scroll(1)}
                  >
                    <ChevronRight />
                  </button>
                  <button
                    className="icon-button"
                    aria-label="القطع التالية"
                    onClick={() => scroll(-1)}
                  >
                    <ChevronLeft />
                  </button>
                </>
              )}
            </div>
          </div>
          {featured.loading && <Loading />}
          {!!featured.issue && (
            <Notice tone="error" retry={featured.refresh}>
              {errorMessage(featured.issue)}
            </Notice>
          )}
          {featured.data?.products.length === 0 && <Notice>لا توجد قطع مميزة حالياً.</Notice>}
          <div ref={carousel} className="carousel" aria-label="القطع المميزة" tabIndex={0}>
            {featured.data?.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>
      <section id="brand" className="container section">
        <div className="editorial">
          <img src="/images/brand-statement.webp" alt="" loading="lazy" />
          <div>
            <span className="kicker">عن CYVA</span>
            <h2>الأناقة في التفاصيل</h2>
            <p>
              نختار ساعات وإكسسوارات تمنح إطلالتك لمسة شخصية، سواء كنت تبحث عن رفيق لكل يوم أو عن
              هدية لمناسبة مميزة.
            </p>
            <Link className="button button-outline" to="/shop">
              تعرّف على المجموعات <ArrowLeft size={19} />
            </Link>
          </div>
        </div>
      </section>
      <section className="container section has-top-rule">
        <div className="section-heading">
          <div>
            <p className="kicker">وصل حديثاً</p>
            <h2>أحدث الإضافات</h2>
          </div>
          <Link className="text-link" to="/shop?sort=newest">
            عرض الكل <ArrowLeft size={18} />
          </Link>
        </div>
        {arrivals.loading && <Loading />}
        {!!arrivals.issue && (
          <Notice tone="error" retry={arrivals.refresh}>
            {errorMessage(arrivals.issue)}
          </Notice>
        )}
        {arrivals.data?.products.length === 0 && <Notice>لا توجد منتجات متاحة حالياً.</Notice>}
        <div className="product-grid">
          {arrivals.data?.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
      {!loading && !issue && user?.role !== 'ADMIN' && (
        <section className="concierge-promo">
          <div className="container">
            <Sparkles size={30} />
            <div>
              <h2>تحتاج مساعدة في الاختيار؟</h2>
              <p>أخبر مساعد التسوق بمناسبتك أو ميزانيتك ليقترح قطعاً من الكتالوج.</p>
            </div>
            <button className="button button-gold" onClick={openAssistant}>
              تحدث مع المساعد <ArrowLeft size={18} />
            </button>
          </div>
        </section>
      )}
    </>
  )
}
