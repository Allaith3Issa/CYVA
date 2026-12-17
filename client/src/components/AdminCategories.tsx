import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ApiError, errorMessage, getCategories, saveCategory, deleteCategory } from '../api'
import type { Category, ProductImage } from '../types'
import { useResource } from './useResource'
import { categoryName, categoryImage } from './display'
import ImagePicker from './ImagePicker'
import Loading from './Loading'
import Modal from './Modal'
import Notice from './Notice'

interface Selection {
  category?: Category
  remove?: boolean
}
function CategoryEditor({
  selection,
  close,
  refresh,
}: {
  selection: Selection
  close: () => void
  refresh: () => void
}) {
  const { category: c, remove } = selection
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [images, setImages] = useState<ProductImage[]>(
    c?.imageUrl ? [{ id: c.id, url: c.imageUrl, sortOrder: 0 }] : [],
  )
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (remove && c) await deleteCategory(c.id)
      else {
        const body = new FormData()
        const name = String(form.get('name') ?? '').trim()
        if (name.length < 2) {
          setError('اختر اسماً من حرفين على الأقل.')
          return
        }
        body.set(
          'data',
          JSON.stringify({
            name,
            description: String(form.get('description') ?? '').trim() || null,
            removeImage: !!c?.imageUrl && !images.length && !files.length,
          }),
        )
        if (files[0]) body.append('image', files[0])
        await saveCategory(body, c?.id)
      }
      toast.success(remove ? 'حُذفت المجموعة' : 'حُفظت المجموعة')
      close()
      refresh()
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? remove
            ? 'المجموعة مرتبطة بمنتجات ولا يمكن حذفها.'
            : 'اسم المجموعة مستخدم بالفعل.'
          : errorMessage(e),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={remove ? 'حذف المجموعة' : c ? 'تعديل المجموعة' : 'إضافة مجموعة'}
      onClose={() => {
        if (!busy) close()
      }}
    >
      <form data-editor className="stack" onSubmit={submit}>
        {remove && c ? (
          <p>
            {c.productCount
              ? 'لا يمكن حذف مجموعة تضم منتجات نشطة أو غير نشطة.'
              : 'هل تريد حذف مجموعة ' + categoryName(c) + '؟'}
          </p>
        ) : (
          <>
            <label>
              اسم المجموعة
              <input name="name" required minLength={2} maxLength={60} defaultValue={c?.name} />
            </label>
            {c && (
              <p>
                المعرّف الثابت <bdi dir="ltr">{c.slug}</bdi>
              </p>
            )}
            <label>
              الوصف
              <textarea name="description" maxLength={500} defaultValue={c?.description ?? ''} />
            </label>
            <ImagePicker
              single
              images={images}
              files={files}
              setImages={setImages}
              setFiles={setFiles}
            />
          </>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <button className="button button-primary" disabled={busy || !!(remove && c?.productCount)}>
          {remove ? 'تأكيد الحذف' : 'حفظ المجموعة'}
        </button>
      </form>
    </Modal>
  )
}
export default function AdminCategories() {
  const { data, loading, issue, refresh } = useResource('categories', () => getCategories(true))
  const [selection, setSelection] = useState<Selection>()
  return (
    <>
      <div className="split">
        <h2>المجموعات</h2>
        <button className="button button-primary" onClick={() => setSelection({})}>
          إضافة مجموعة
        </button>
      </div>
      {loading && <Loading />}
      {!!issue && (
        <Notice tone="error" retry={refresh}>
          {errorMessage(issue)}
        </Notice>
      )}
      {data && !data.categories.length && <Notice>لا توجد مجموعات.</Notice>}
      <div className="category-grid">
        {data?.categories.map((c) => (
          <article key={c.id} className="panel stack">
            <img
              src={c.imageUrl ?? categoryImage[c.slug] ?? '/images/logo-circle.png'}
              alt={categoryName(c)}
            />
            <div>
              <h3>
                <bdi>{categoryName(c)}</bdi>
              </h3>
              <small>
                {c.id} · <bdi dir="ltr">{c.slug}</bdi>
              </small>
              <p dir="auto">{c.description}</p>
            </div>
            <Link className="text-link" to={'?tab=products&categoryId=' + c.id}>
              عرض المنتجات ({c.productCount})
            </Link>
            <div className="row">
              <button
                className="button button-outline"
                onClick={() => setSelection({ category: c })}
              >
                تعديل
              </button>
              <button
                className="button danger"
                onClick={() => setSelection({ category: c, remove: true })}
              >
                حذف
              </button>
            </div>
          </article>
        ))}
      </div>
      {selection && (
        <CategoryEditor
          selection={selection}
          close={() => setSelection(undefined)}
          refresh={refresh}
        />
      )}
    </>
  )
}
