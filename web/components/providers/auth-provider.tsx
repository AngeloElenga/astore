'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { TwoFactorRequired } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import type { User } from '@/lib/api-types'
import { hasLangCookie, writeLangCookie } from '@/lib/i18n'

export interface RegisterInput {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
  role: 'client' | 'vendeur' | 'livreur'
  accept_whatsapp: boolean
  accept_terms: boolean
  referral_code?: string | null
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  refresh: () => Promise<User | null>
  loginWithCode: (phone: string, code: string) => Promise<User>
  completeTwoFactor: (challenge: string, code: string) => Promise<User>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<User>('/me')
      setUser(me)
      return me
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null)
        return null
      }
      throw error
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh().catch(() => null)

    const onUnauthenticated = () => setUser(null)
    window.addEventListener('astore:unauthenticated', onUnauthenticated)

    return () => window.removeEventListener('astore:unauthenticated', onUnauthenticated)
  }, [refresh])

  // Nouvel appareil : le site reprend la langue du compte (celle de ses notifications)
  useEffect(() => {
    const locale = user?.locale
    if (!locale || locale === 'fr' || hasLangCookie()) return
    writeLangCookie(locale)
    window.location.reload()
  }, [user?.locale])

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<{ user?: User; twoFactorRequired?: boolean; challenge?: string }>('/session/login', { email, password })
    if (data.twoFactorRequired && data.challenge) throw new TwoFactorRequired(data.challenge)
    setUser(data.user!)
    return data.user!
  }, [])

  const completeTwoFactor = useCallback(async (challenge: string, code: string) => {
    const { user } = await api.post<{ user: User }>('/session/twofa', { challenge, code })
    setUser(user)
    return user
  }, [])

  const loginWithCode = useCallback(async (phone: string, code: string) => {
    const { user } = await api.post<{ user: User }>('/session/otp', { phone, code })
    setUser(user)
    return user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const { user } = await api.post<{ user: User }>('/session/register', { ...input })
    setUser(user)
    return user
  }, [])

  const logout = useCallback(async () => {
    // Cet appareil ne doit plus recevoir les notifications de ce compte
    await import('@/lib/push').then((m) => m.unregisterPush()).catch(() => null)
    await api.post('/session/logout').catch(() => null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, loginWithCode, register, logout, refresh, completeTwoFactor }),
    [user, loading, login, loginWithCode, register, logout, refresh, completeTwoFactor],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) throw new Error('useAuth doit être utilisé dans <AuthProvider>.')

  return context
}