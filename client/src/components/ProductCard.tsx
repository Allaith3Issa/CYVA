import Purchase from './Purchase'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { Product } from '../types'
import ProductImage from './ProductImage'
import { categoryName, digits, money } from './display'
export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <Link to={'/products/' + product.id} className="product-picture" aria-label={product.name}>
        <ProductImage
          src={product.images[0]?.url}
          alt={product.images[0]?.altText ?? product.name}
        />
        {product.images[1] && (
          <ProductImage className="secondary-picture" src={product.images[1].url} alt="" />
        )}
        {product.discountPercentage > 0 && (
          <span className="badge discount">خصم {digits(product.discountPercentage)}٪</span>
        )}
      </Link>
      <div className="product-copy">
        <Purchase product={product} compact />
        <span className="kicker">{categoryName(product.category)}</span>
        <h3>
          <Link to={'/products/' + product.id}>
            <bdi>{product.name}</bdi>
          </Link>
        </h3>
        <div className="product-price">
          <strong>{money(product.effectivePrice)}</strong>
          {product.discountedPrice !== null && <del>{money(product.price)}</del>}
        </div>
        <Link to={'/products/' + product.id} className="detail-link">
          {product.stock ? 'عرض التفاصيل' : 'غير متوفر حالياً'} <ArrowLeft size={16} />
        </Link>
      </div>
    </article>
  )
}
