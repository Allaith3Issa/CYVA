import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Product, Category } from '../types'
import { categoryName, genders } from './display'
import ImagePicker from './ImagePicker'
import Notice from './Notice'

interface Props {
  product?: Product
  categories: Category[]
  save: (body: FormData) => void
  busy: boolean
}
export default function ProductForm({ product: p, categories, save, busy }: Props) {
  const [images, setImages] = useState(p?.images ?? [])
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '').trim()
    const sku = text('sku').toUpperCase()
    const price = Number(text('price'))
    const discountedPrice = text('discountedPrice') ? Number(text('discountedPrice')) : null
    if (text('name').length < 2 || text('description').length < 10) {
      setError('أدخل اسماً من حرفين ووصفاً من 10 أحرف على الأقل.')
      return
    }
    if (!p && sku && (!/^[A-Z0-9][A-Z0-9_-]*$/.test(sku) || sku.startsWith('CYVA-PRD-'))) {
      setError('استخدم رمزاً يبدأ بحرف إنجليزي أو رقم، دون البادئة المحجوزة CYVA-PRD-.')
      return
    }
    if (discountedPrice !== null && discountedPrice >= price) {
      setError('يجب أن يكون السعر المخفّض أقل من السعر الأصلي.')
      return
    }
    if (!images.length && !files.length) {
      setError('أضف صورة واحدة على الأقل.')
      return
    }
    setError('')
    const body = new FormData()
    body.set(
      'data',
      JSON.stringify({
        name: text('name'),
        description: text('description'),
        categoryId: Number(text('categoryId')),
        gender: text('gender'),
        price,
        discountedPrice,
        stock: Number(text('stock')),
        isActive: form.has('isActive'),
        isFeatured: form.has('isFeatured'),
        brand: text('brand') || null,
        material: text('material') || null,
        color: text('color') || null,
        style: text('style') || null,
        careInstructions: text('careInstructions') || null,
        ...(p
          ? { expectedVersion: p.version, keepImageIds: images.map((i) => i.id) }
          : sku
            ? { sku }
            : {}),
      }),
    )
    files.forEach((file) => body.append('images', file))
    save(body)
  }
  return (
    <form data-editor className="stack" onSubmit={submit}>
      <label>
        اسم المنتج
        <input name="name" required minLength={2} maxLength={120} defaultValue={p?.name} />
      </label>
      <label>
        رمز المنتج {p ? '(ثابت)' : '(اختياري، يُولّد تلقائياً)'}
        <input name="sku" dir="ltr" maxLength={64} readOnly={!!p} defaultValue={p?.sku} />
      </label>
      <label>
        الوصف
        <textarea
          name="description"
          required
          minLength={10}
          maxLength={2000}
          defaultValue={p?.description}
        />
      </label>
      <div className="pair">
        <label>
          المجموعة
          <select required name="categoryId" defaultValue={p?.categoryId ?? ''}>
            <option value="">اختر مجموعة</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {categoryName(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          الفئة
          <select required name="gender" defaultValue={p?.gender ?? 'UNISEX'}>
            {Object.entries(genders).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          السعر (ل.س)
          <input
            type="number"
            required
            min={1}
            max={10000000}
            name="price"
            defaultValue={p?.price}
          />
        </label>
        <label>
          السعر المخفض
          <input
            type="number"
            min={1}
            max={10000000}
            name="discountedPrice"
            defaultValue={p?.discountedPrice ?? ''}
          />
        </label>
        <label>
          المخزون
          <input
            type="number"
            name="stock"
            min={0}
            max={100000}
            required
            defaultValue={p?.stock ?? 0}
          />
        </label>
        {(['brand', 'material', 'color', 'style'] as const).map((field, index) => (
          <label key={field}>
            {['العلامة', 'الخامة', 'اللون', 'الطراز'][index]}
            <input name={field} maxLength={100} defaultValue={p?.[field] ?? ''} />
          </label>
        ))}
      </div>
      <label>
        تعليمات العناية
        <textarea
          name="careInstructions"
          maxLength={1000}
          defaultValue={p?.careInstructions ?? ''}
        />
      </label>
      <div className="row">
        <label className="row">
          <input type="checkbox" name="isActive" defaultChecked={p?.isActive ?? true} />
          نشط
        </label>
        <label className="row">
          <input type="checkbox" name="isFeatured" defaultChecked={p?.isFeatured} />
          مميز
        </label>
      </div>
      <ImagePicker images={images} files={files} setImages={setImages} setFiles={setFiles} />
      {error && <Notice tone="error">{error}</Notice>}
      <button className="button button-primary" disabled={busy}>
        حفظ المنتج
      </button>
    </form>
  )
}
