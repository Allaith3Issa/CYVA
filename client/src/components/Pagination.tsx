import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PaginationInfo } from '../types'
import { digits } from './display'
export default function Pagination({
  info,
  onPage,
}: {
  info: PaginationInfo
  onPage: (page: number) => void
}) {
  if (info.totalPages < 2) return null
  return (
    <nav className="pagination" aria-label="صفحات النتائج">
      <button
        className="icon-button"
        onClick={() => onPage(info.page - 1)}
        disabled={info.page <= 1}
        aria-label="الصفحة السابقة"
      >
        <ChevronRight size={19} />
      </button>
      <span>
        صفحة {digits(info.page)} من {digits(info.totalPages)}
      </span>
      <button
        className="icon-button"
        onClick={() => onPage(info.page + 1)}
        disabled={info.page >= info.totalPages}
        aria-label="الصفحة التالية"
      >
        <ChevronLeft size={19} />
      </button>
    </nav>
  )
}
