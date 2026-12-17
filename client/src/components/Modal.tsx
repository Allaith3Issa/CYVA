import { useLayoutEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
interface Props {
  title: string
  children: ReactNode
  onClose: () => void
  drawer?: boolean
}
export default function Modal({ title, children, onClose, drawer }: Props) {
  const panel = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const dirty = useRef(false)
  const [discard, setDiscard] = useState(false)
  function dismiss() {
    if (dirty.current) setDiscard(true)
    else onClose()
  }
  useLayoutEffect(() => {
    const dialog = panel.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      onClickCapture={(e) => {
        if (e.target instanceof Element && e.target.closest('.preview button')) dirty.current = true
      }}
      onChange={(event) => {
        if (event.target.closest('form[data-editor]')) dirty.current = true
      }}
      ref={panel}
      className={drawer ? 'dialog drawer' : 'dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        event.stopPropagation()
        dismiss()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect()
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            dismiss()
        }
      }}
    >
      <div className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button className="icon-button" aria-label="إغلاق" onClick={dismiss}>
          <X size={20} />
        </button>
      </div>
      {children}
      {discard && (
        <Modal title="تجاهل التغييرات غير المحفوظة؟" onClose={() => setDiscard(false)}>
          <div className="row">
            <button className="button button-primary" onClick={() => setDiscard(false)}>
              متابعة التعديل
            </button>
            <button className="button danger" onClick={onClose}>
              تجاهل التغييرات
            </button>
          </div>
        </Modal>
      )}
    </dialog>
  )
}
