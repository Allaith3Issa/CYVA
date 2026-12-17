export default function Loading({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="loading-line" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
