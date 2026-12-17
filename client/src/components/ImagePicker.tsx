import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import type { ProductImage } from '../types'
import Notice from './Notice'

interface Props {
  images: ProductImage[]
  files: File[]
  setImages: (images: ProductImage[]) => void
  setFiles: (files: File[]) => void
  single?: boolean
}
function Preview({ file }: { file: File }) {
  const preview = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (preview.current) preview.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={preview} alt="معاينة الصورة الجديدة" />
}
function move<T>(items: T[], index: number, step: number) {
  const copy = items.slice()
  copy.splice(index + step, 0, ...copy.splice(index, 1))
  return copy
}
export default function ImagePicker({ images, files, setImages, setFiles, single }: Props) {
  const [error, setError] = useState('')
  function select(added: File[]) {
    if (
      added.some(
        (f) =>
          !['image/jpeg', 'image/webp', 'image/png'].includes(f.type) || f.size > 5 * 1024 * 1024,
      )
    ) {
      setError('اختر صور JPEG أو WebP أو PNG حتى 5 ميغابايت لكل صورة.')
      return
    }
    if (!single && images.length + files.length + added.length > 5) {
      setError('الحد الأقصى 5 صور.')
      return
    }
    if (single) {
      setImages([])
      setFiles(added)
    } else setFiles([...files, ...added])
    setError('')
  }
  return (
    <div className="stack">
      <label className="file-button button button-outline">
        {single ? 'اختيار صورة المجموعة' : 'اختيار صور المنتج'}
        <input
          type="file"
          multiple={!single}
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            if (event.target.files?.length) select(Array.from(event.target.files))
            event.target.value = ''
          }}
        />
      </label>
      <small>
        {single
          ? 'صورة اختيارية'
          : 'من 1 إلى 5 صور. الصورة الأولى رئيسية. تضاف الصور الجديدة بعد المحفوظة ويمكن نقلها إلى البداية بعد الحفظ.'}{' '}
        · 5 ميغابايت لكل صورة
      </small>
      {error && <Notice tone="error">{error}</Notice>}
      {[...images, ...files].map((item, i) => {
        const file = item instanceof File
        const index = file ? i - images.length : i
        const length = file ? files.length : images.length
        function shift(step: number) {
          if (file) setFiles(move(files, index, step))
          else setImages(move(images, index, step))
        }
        return (
          <div className="row preview" key={file ? 'file-' + i : item.id}>
            {file ? <Preview file={item} /> : <img src={item.url} alt="الصورة المحفوظة" />}
            {!single && (
              <>
                {i + 1}
                <button
                  type="button"
                  aria-label="نقل لأعلى"
                  className="icon-button"
                  disabled={!index}
                  onClick={() => shift(-1)}
                >
                  <ArrowUp size={18} />
                </button>
                <button
                  type="button"
                  aria-label="نقل لأسفل"
                  className="icon-button"
                  disabled={index === length - 1}
                  onClick={() => shift(1)}
                >
                  <ArrowDown size={18} />
                </button>
              </>
            )}
            <button
              type="button"
              className="icon-button danger"
              aria-label="إزالة الصورة"
              onClick={() => {
                setError('')
                if (file) setFiles(files.filter((f) => f !== item))
                else setImages(images.filter((p) => p !== item))
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
