import { useEffect, useEffectEvent, useState } from 'react'
export function useResource<T>(key: string, load: () => Promise<T>) {
  const [revision, setRevision] = useState(0)
  const [record, setRecord] = useState<{ key: string; data?: T; error?: unknown }>()
  const fetchLatest = useEffectEvent(load)
  const requestKey = key + ':' + revision
  useEffect(() => {
    let cancelled = false
    void fetchLatest().then(
      (data) => {
        if (!cancelled) setRecord({ key: requestKey, data })
      },
      (error: unknown) => {
        if (!cancelled) setRecord({ key: requestKey, error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [requestKey])
  const current = record?.key === requestKey ? record : undefined
  return {
    data: current?.data,
    issue: current?.error,
    loading: current === undefined,
    refresh: () => setRevision((value) => value + 1),
  }
}
