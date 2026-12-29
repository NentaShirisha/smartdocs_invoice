import { createContext, useContext } from 'react'
import type { User } from '../services/auth'

export interface AuthStore {
  user: User | null
  /** Why the user was signed out, to show on the sign-in page. */
  notice: string | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthStore | null>(null)

export function useAuth(): AuthStore {
  const store = useContext(AuthContext)
  if (!store) throw new Error('useAuth must be used inside AuthProvider')
  return store
}
