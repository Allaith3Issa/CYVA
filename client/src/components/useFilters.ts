import { useSearchParams } from 'react-router-dom'
import type { FormEvent } from 'react'

export function useFilters() {
  const [params, setParams] = useSearchParams()
  const query = new URLSearchParams(params)
  query.delete('tab')
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new URLSearchParams(params)
    next.delete('page')
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === 'string' && value.trim()) next.set(key, value.trim())
      else next.delete(key)
    }
    setParams(next)
  }
  const reset = () => setParams(params.has('tab') ? { tab: params.get('tab') ?? '' } : {})
  return {
    query,
    change,
    submit,
    reset,
    onPage: (page: number) => {
      change('page', String(page))
      window.scrollTo(0, 0)
    },
  }
}
