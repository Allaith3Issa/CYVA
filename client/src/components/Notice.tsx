import type { ReactNode } from 'react'
interface Props {
  children: ReactNode
  tone?: 'neutral' | 'error' | 'warning' | 'success'
  retry?: () => void
}
export default function Notice({ children, tone = 'neutral', retry }: Props) {
  return (
    <div className={'notice notice-' + tone} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
      {retry && (
        <button className="button button-outline" onClick={retry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  )
}
