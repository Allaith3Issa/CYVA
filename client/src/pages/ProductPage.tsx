import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ZoomIn } from 'lucide-react'
import { ApiError, errorMessage, getProduct, getRelated } from '../api'
import { useResource } from '../components/useResource'
import { categoryName, genders, money } from '../components/display'
import ProductImage from '../components/ProductImage'
import ProductCard from '../components/ProductCard'
import Modal from '../components/Modal'
import Notice from '../components/Notice'
import Loading from '../components/Loading'
import Purchase from '../components/Purchase'
import NotFoundPage from './NotFoundPage'
import type { Product } from '../types'

function Gallery({ product }: { product: Product }) {
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(false)
  const start = useRef(0)
  const { images } = product
  const image = images[index]
  function move(step: number) {
    if (images.length) setIndex((index + step + images.length) % images.length)
  }
  return (
    <div
      className="stack"
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') move(1)
        if (event.key === 'ArrowRight') move(-1)
      }}
    >
      <button
        className="gallery"
        aria-label="تكبير الصورة"
        disabled={!image}
        onClick={() => setZoom(true)}
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX
        }}
        onTouchEnd={(e) => {
          const delta = e.changedTouches[0].clientX - start.current
          if (Math.abs(delta) > 50) move(Math.sign(delta))
        }}
      >
        <ProductImage src={image?.url} alt={image?.altText ?? product.name} loading="eager" />
        {image && <ZoomIn />}
      </button>
      <div className="row thumbs">
        {images.map((item, i) => (
          <button
            key={item.id}
            aria-pressed={i === index}
            aria-label={'الصورة ' + (i + 1)}
            onClick={() => setIndex(i)}
          >
            <ProductImage src={item.url} alt="" />
          </button>
        ))}
      </div>
      {zoom && (
        <Modal title={product.name} onClose={() => setZoom(false)}>
          <div className="zoom">
            <ProductImage src={image.url} alt={image.altText ?? product.name} />
          </div>
          {images.length > 1 && (
            <div className="split">
              <button className="button" onClick={() => move(-1)}>
                السابقة
              </button>
              <button className="button" onClick={() => move(1)}>
                التالية
              </button>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
export default function ProductPage() {
  const id = Number(useParams().id)
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return <NotFoundPage />
  return <Details key={id} id={id} />
}
function Details({ id }: { id: number }) {
  const { data, loading, issue, refresh } = useResource(String(id), () => getProduct(id))
  const related = useResource(String(id), () => getRelated(id))
  const p = data?.product
  if (issue instanceof ApiError && issue.status === 404) return <NotFoundPage />
  return (
    <section className="container page stack">
      {loading && <Loading />}
      {!!issue && (
        <Notice tone="error" retry={refresh}>
          {errorMessage(issue)}
        </Notice>
      )}
      {p && (
        <>
          <nav className="row muted" aria-label="مسار التنقل">
            <Link to="/">الرئيسية</Link> /{' '}
            <Link to={'/shop?category=' + encodeURIComponent(p.category.slug)}>
              {categoryName(p.category)}
            </Link>{' '}
            / <bdi>{p.name}</bdi>
          </nav>
          <div className="detail-grid">
            <Gallery product={p} />
            <div className="stack">
              <span className="kicker">{categoryName(p.category)}</span>
              <h1>
                <bdi>{p.name}</bdi>
              </h1>
              <div className="product-price">
                <strong>{money(p.effectivePrice)}</strong>
                {p.discountedPrice !== null && (
                  <>
                    <del>{money(p.price)}</del>
                    <span className="badge">خصم {p.discountPercentage}٪</span>
                  </>
                )}
              </div>
              <p dir="auto">{p.description}</p>
              <p>{p.stock ? 'متوفر حالياً' : 'نفد المخزون'}</p>
              <dl>
                {[
                  ['الفئة', genders[p.gender]],
                  ['العلامة', p.brand],
                  ['الخامة', p.material],
                  ['اللون', p.color],
                  ['الطراز', p.style],
                  ['العناية', p.careInstructions],
                ].map(
                  ([key, v]) =>
                    v && (
                      <div className="split rule" key={key}>
                        <dt>{key}</dt>
                        <dd>
                          <bdi>{v}</bdi>
                        </dd>
                      </div>
                    ),
                )}
              </dl>
              <Purchase product={p} />
            </div>
          </div>
          {!!related.issue && (
            <Notice tone="error" retry={related.refresh}>
              {errorMessage(related.issue)}
            </Notice>
          )}
          {!!related.data?.products.length && (
            <div className="section stack">
              <h2>من المجموعة نفسها</h2>
              <div className="product-grid">
                {related.data.products.map((item) => (
                  <ProductCard product={item} key={item.id} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
