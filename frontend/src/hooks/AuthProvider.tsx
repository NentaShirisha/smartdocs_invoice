import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ErrorState, Skeleton } from '../components/ui'
import { getErrorMessage } from '../services/api'
import { authApi, type User } from '../services/auth'
import { clearSession, getToken, setToken, UNAUTHORIZED_EVENT } from '../services/session'
import { AuthContext } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(() => getToken() !== null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    function expired() {
      clearSession()
      setUser(null)
      setChecking(false)
      setNotice('Your session has ended. Please sign in again.')
    }
    window.addEventListener(UNAUTHORIZED_EVENT, expired)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, expired)
  }, [])

  // Restore the session after a page reload.
  useEffect(() => {
    if (!getToken()) return
    let cancelled = false
    authApi
      .me()
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setChecking(false)
      })
      // A 401 is handled by the event above; other failures can be retried.
      .catch((e: unknown) => !cancelled && setError(getErrorMessage(e)))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const start = useCallback((session: { token: string; user: User }) => {
    setToken(session.token)
    setNotice(null)
    setUser(session.user)
  }, [])

  const signIn = useCallback(async (email: string, password: string) => start(await authApi.login(email, password)), [start])
  const signUp = useCallback(
    async (name: string, email: string, password: string) => start(await authApi.register(name, email, password)),
    [start],
  )
  const signOut = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // Sign out on this device even if the server cannot be reached.
    }
    clearSession()
    setNotice(null)
    setUser(null)
    window.location.hash = '#/signin'
  }, [])

  if (checking)
    return (
      <div className="mx-auto mt-24 max-w-md">
        {error
          ? <ErrorState message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1) }} />
          : <Skeleton />}
      </div>
    )

  return <AuthContext.Provider value={{ user, notice, signIn, signUp, signOut }}>{children}</AuthContext.Provider>
}
