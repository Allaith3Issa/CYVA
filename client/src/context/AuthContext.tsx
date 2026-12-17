import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ApiError, getUser, register, signIn, signOut } from '../api'
import type { User } from '../types'

interface AuthState {
  user: User | null
  loading: boolean
  issue: unknown
  refresh: () => Promise<void>
  login: (email: string, password: string, admin?: boolean) => Promise<User>
  createAccount: (name: string, email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}
export const AuthContext = createContext<AuthState | null>(null)

export function useAuthState() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [issue, setIssue] = useState<unknown>(null)
  const revision = useRef(0)
  const refresh = useCallback(async () => {
    const current = ++revision.current
    setLoading(true)
    setIssue(null)
    try {
      const session = await getUser()
      if (current === revision.current) setUser(session.user)
    } catch (error) {
      if (current === revision.current) {
        setUser(null)
        if (!(error instanceof ApiError && error.status === 401)) setIssue(error)
      }
    } finally {
      if (current === revision.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void refresh()
    })
    const expire = () => {
      active = false
      toast.error('انتهت الجلسة. سجّل الدخول من جديد.', { id: 'expired' })
      revision.current++
      setUser(null)
      setLoading(false)
      setIssue(null)
    }
    window.addEventListener('cyva:session-expired', expire)
    return () => {
      active = false
      window.removeEventListener('cyva:session-expired', expire)
    }
  }, [refresh])

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      issue,
      refresh,
      async login(email, password, admin = false) {
        const session = await signIn(email, password, admin)
        revision.current++
        setUser(session.user)
        setIssue(null)
        setLoading(false)
        return session.user
      },
      async createAccount(name, email, password) {
        const session = await register(name, email, password)
        revision.current++
        setUser(session.user)
        setIssue(null)
        setLoading(false)
        return session.user
      },
      async logout() {
        await signOut()
        revision.current++
        setUser(null)
        setIssue(null)
        setLoading(false)
      },
    }),
    [user, loading, issue, refresh],
  )
  return value
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required.')
  return value
}
