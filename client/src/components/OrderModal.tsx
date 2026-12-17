import { useState } from 'react'
import toast from 'react-hot-toast'
import { ApiError, errorMessage, getOrder, changeOrder } from '../api'
import { useResource } from './useResource'
import OrderDetails from './OrderDetails'
import Modal from './Modal'
import Loading from './Loading'
import Notice from './Notice'
interface Props {
  id: number
  onClose: () => void
  onChange: () => void
}
export default function OrderModal({ id, onClose, onChange }: Props) {
  const { data, issue, refresh, loading } = useResource(String(id), () => getOrder(id, true))
  const [action, setAction] = useState<'COMPLETED' | 'CANCELLED'>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function update() {
    if (!action || busy) return
    setBusy(true)
    setError('')
    try {
      await changeOrder(id, action)
      toast.success('تم تحديث حالة الطلب')
      onClose()
      onChange()
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? 'تغيّرت حالة الطلب. راجع الحالة الحالية.'
          : errorMessage(e),
      )
      refresh()
    } finally {
      setAction(undefined)
      setBusy(false)
    }
  }
  return (
    <Modal
      title="تفاصيل الطلب"
      onClose={() => {
        if (!busy) {
          onClose()
          if (error) onChange()
        }
      }}
    >
      <div className="stack">
        {error && <Notice tone="error">{error}</Notice>}
        {loading && <Loading />}
        {!!issue && (
          <Notice tone="error" retry={refresh}>
            {errorMessage(issue)}
          </Notice>
        )}
        {data && <OrderDetails order={data.order} />}
        {data?.order.status === 'CONFIRMED' && (
          <div className="row">
            <button className="button button-primary" onClick={() => setAction('COMPLETED')}>
              إكمال الطلب
            </button>
            <button className="button danger" onClick={() => setAction('CANCELLED')}>
              إلغاء الطلب
            </button>
          </div>
        )}
      </div>
      {action && (
        <Modal
          title={action === 'COMPLETED' ? 'تأكيد إكمال الطلب' : 'تأكيد إلغاء الطلب'}
          onClose={() => {
            if (!busy) setAction(undefined)
          }}
        >
          <p>
            لا يمكن التراجع عن هذا الإجراء. {action === 'CANCELLED' && 'ستعود القطع إلى المخزون.'}
          </p>
          <div className="row">
            <button disabled={busy} className="button button-primary" onClick={() => void update()}>
              تأكيد
            </button>
            <button className="button" disabled={busy} onClick={() => setAction(undefined)}>
              تراجع
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  )
}
