import { useState } from 'react'
import toast from 'react-hot-toast'
import {
  ApiError,
  errorMessage,
  getCategories,
  getProducts,
  getProduct,
  saveProduct,
  deleteProduct,
} from '../api'
import type { Category, Product } from '../types'
import { useResource } from './useResource'
import { useFilters } from './useFilters'
import { money, categoryName, genders } from './display'
import ProductImage from './ProductImage'
import ProductForm from './ProductForm'
import ProductFilters from './ProductFilters'
import Loading from './Loading'
import Notice from './Notice'
import Modal from './Modal'
import Pagination from './Pagination'

const actions = {
  view: 'عرض المنتج',
  edit: 'تعديل',
  stock: 'تحديث المخزون',
  discount: 'إدارة الخصم',
  featured: 'تغيير التمييز',
  active: 'تغيير الظهور',
  remove: 'حذف',
}
type Action = keyof typeof actions
interface Selection {
  action: Action
  product: Product
}
interface Props {
  selection?: Selection
  categories: Category[]
  close: () => void
  reload: () => void
}
function Editor({ selection, categories, close, reload }: Props) {
  const action = selection?.action
  const product = selection?.product
  const full = useResource(String(product?.id), () =>
    product && (action === 'edit' || action === 'view')
      ? getProduct(product.id, true)
      : Promise.resolve(undefined),
  )
  const p = full.data?.product ?? product
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [discount, setDiscount] = useState(String(product?.discountedPrice ?? ''))
  async function submit(body?: Parameters<typeof saveProduct>[0]) {
    if (busy || conflict) return
    setBusy(true)
    setError('')
    try {
      if (p && p.version === undefined) throw new Error('Missing product version')
      if (action === 'remove' && p && p.version !== undefined) await deleteProduct(p.id, p.version)
      else if (body) await saveProduct(body, p?.id)
      else return
      toast.success(action === 'remove' ? 'تم حذف المنتج' : 'حُفظ المنتج')
      close()
      reload()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setConflict(!!p)
        setError(
          !p
            ? 'رمز المنتج مستخدم. اختر رمزاً آخر.'
            : action === 'remove'
              ? 'تغير المنتج أو ارتبط بحقيبة أو طلب. راجع النسخة الحالية ويمكنك تعطيله بدلاً من حذفه.'
              : 'تغيّرت نسخة المنتج. أعد تحميل القائمة وراجع البيانات قبل إعادة التعديل.',
        )
      } else setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={action ? actions[action] : 'إضافة منتج'}
      onClose={() => {
        if (!busy) close()
      }}
    >
      <div className="stack">
        {full.loading ? (
          <Loading />
        ) : full.issue ? (
          <Notice tone="error" retry={full.refresh}>
            {errorMessage(full.issue)}
          </Notice>
        ) : !action || action === 'edit' ? (
          <ProductForm
            product={p}
            categories={categories}
            busy={busy || conflict}
            save={(body) => void submit(body)}
          />
        ) : (
          p && (
            <>
              <strong>
                <bdi>{p.name}</bdi> · <bdi dir="ltr">{p.sku}</bdi>
              </strong>
              {action === 'view' ? (
                <>
                  <div className="row thumbs">
                    {p.images.map((img) => (
                      <ProductImage key={img.id} src={img.url} alt={p.name} />
                    ))}
                  </div>
                  <p>{p.description}</p>
                  <p>
                    {categoryName(p.category)} · {genders[p.gender]} · {money(p.effectivePrice)}
                  </p>
                  <p>
                    المخزون {p.stock} · النسخة {p.version}
                  </p>
                  <p>
                    {[p.brand, p.material, p.color, p.style, p.careInstructions]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </>
              ) : (
                <form
                  data-editor
                  className="stack"
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (p.version === undefined) return
                    if (action === 'remove') {
                      void submit()
                      return
                    }
                    const stock = Number(new FormData(event.currentTarget).get('stock'))
                    const patch = {
                      stock: { stock },
                      discount: { discountedPrice: discount ? Number(discount) : null },
                      featured: { isFeatured: !p.isFeatured },
                      active: { isActive: !p.isActive },
                    }[action]
                    void submit({ ...patch, expectedVersion: p.version })
                  }}
                >
                  {action === 'stock' && (
                    <label>
                      المخزون الجديد
                      <input
                        name="stock"
                        type="number"
                        min={0}
                        max={100000}
                        required
                        defaultValue={p.stock}
                      />
                    </label>
                  )}
                  {action === 'discount' && (
                    <>
                      <p>السعر الأصلي {money(p.price)}</p>
                      <label>
                        السعر المخفّض (اتركه فارغاً لإزالة الخصم)
                        <input
                          type="number"
                          min={1}
                          max={p.price - 1}
                          value={discount}
                          onChange={(event) => setDiscount(event.target.value)}
                        />
                      </label>
                      {Number(discount) > 0 && Number(discount) < p.price && (
                        <p>نسبة الخصم {Math.round(100 * (1 - Number(discount) / p.price))}٪</p>
                      )}
                    </>
                  )}
                  {action === 'active' && (
                    <p>{p.isActive ? 'تعطيل عرض هذا المنتج؟' : 'تنشيط عرض هذا المنتج؟'}</p>
                  )}
                  {action === 'featured' && (
                    <p>
                      {p.isFeatured
                        ? 'إزالة المنتج من القطع المميزة؟'
                        : 'عرض المنتج ضمن القطع المميزة؟'}
                    </p>
                  )}
                  {action === 'remove' && (
                    <p>هل تريد حذف المنتج نهائياً؟ لا يمكن التراجع عن هذا الإجراء.</p>
                  )}
                  <button disabled={busy || conflict} className="button button-primary">
                    تأكيد
                  </button>
                </form>
              )}
            </>
          )
        )}
        {error && <Notice tone="error">{error}</Notice>}
        {conflict && (
          <button
            className="button button-outline"
            onClick={() => {
              close()
              reload()
            }}
          >
            إعادة تحميل القائمة
          </button>
        )}
      </div>
    </Modal>
  )
}

export default function AdminProducts() {
  const { query, onPage } = useFilters()
  const cats = useResource('categories', () => getCategories(true))
  const { data, issue, refresh, loading } = useResource(query.toString(), () =>
    getProducts(query, true),
  )
  const [selection, setSelection] = useState<Selection | 'new'>()
  const stats = data?.inventory
  return (
    <>
      <div className="split">
        <h2>المنتجات</h2>
        <div className="row">
          <button onClick={refresh} className="button button-outline">
            تحديث
          </button>
          <button className="button button-primary" onClick={() => setSelection('new')}>
            إضافة منتج
          </button>
        </div>
      </div>
      {stats && (
        <div className="metrics">
          <article>
            كل المنتجات<strong>{stats.totalProducts}</strong>
          </article>
          <article>
            نشطة<strong>{stats.activeProducts}</strong>
          </article>
          <article>
            مخزون منخفض<strong>{stats.lowStock}</strong>
          </article>
          <article>
            نفد المخزون<strong>{stats.outOfStock}</strong>
          </article>
        </div>
      )}
      {cats.data && <ProductFilters categories={cats.data.categories} admin />}
      {(loading || cats.loading) && <Loading />}
      {!!(issue || cats.issue) && (
        <Notice
          tone="error"
          retry={() => {
            refresh()
            cats.refresh()
          }}
        >
          {errorMessage(issue || cats.issue)}
        </Notice>
      )}
      {data &&
        (!data.products.length ? (
          <Notice>لا توجد منتجات مطابقة.</Notice>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>المنتج</th>
                  <th>المجموعة</th>
                  <th>السعر</th>
                  <th>المخزون</th>
                  <th>الحالة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td data-label="المنتج">
                      <div className="row">
                        <ProductImage src={p.images[0]?.url} alt="" />
                        <div>
                          <bdi>{p.name}</bdi>
                          <small>
                            <bdi dir="ltr">{p.sku}</bdi> · {p.id}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td data-label="المجموعة">{categoryName(p.category)}</td>
                    <td data-label="السعر">
                      {money(p.effectivePrice)}
                      {p.discountedPrice && (
                        <small>
                          <del>{money(p.price)}</del>
                        </small>
                      )}
                    </td>
                    <td data-label="المخزون">{p.stock}</td>
                    <td data-label="الحالة">
                      {p.isActive ? 'نشط' : 'غير نشط'} {p.isFeatured && '· مميز'}
                    </td>
                    <td data-label="الإجراءات">
                      <select
                        value=""
                        aria-label={'إجراءات ' + p.name}
                        onChange={(e) =>
                          setSelection({ product: p, action: e.target.value as Action })
                        }
                      >
                        <option value="" disabled>
                          الإجراءات
                        </option>
                        {Object.entries(actions).map(([key, title]) => (
                          <option key={key} value={key}>
                            {title}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination info={data.pagination} onPage={onPage} />
          </>
        ))}
      {selection && (
        <Editor
          selection={selection === 'new' ? undefined : selection}
          categories={cats.data?.categories ?? []}
          close={() => setSelection(undefined)}
          reload={refresh}
        />
      )}
    </>
  )
}
