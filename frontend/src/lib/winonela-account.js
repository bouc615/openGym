import { createClient } from '@supabase/supabase-js'
import { MOBILE } from './mobile.js'

// Auth is proxied through winonela.com/api/app-auth. No service key or Supabase project key ships
// in the App; the proxy adds the public Auth key server-side. The local workout profile stays local.
// Cross-origin preflight requests cannot follow the apex domain redirect.
export const winonelaApiBase = import.meta.env.VITE_WINONELA_API_BASE || (import.meta.env.DEV ? 'http://localhost:3403' : 'https://www.winonela.com')
const accountApiBase = winonelaApiBase
const authUrl = `${accountApiBase}/api/app-auth`
const authKey = 'winonela-app-auth-proxy'

const secureStorage = {
  async getItem(name) {
    const { SecureStorage } = await import('@aparajita/capacitor-secure-storage')
    const value = await SecureStorage.getItem(name)
    return typeof value === 'string' ? value : null
  },
  async setItem(name, value) {
    const { SecureStorage } = await import('@aparajita/capacitor-secure-storage')
    await SecureStorage.setItem(name, value)
  },
  async removeItem(name) {
    const { SecureStorage } = await import('@aparajita/capacitor-secure-storage')
    await SecureStorage.removeItem(name)
  },
}

export const accountConfigured = true
export const supabase = createClient(authUrl, authKey, {
  auth: {
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: MOBILE ? secureStorage : undefined,
  },
})

export const normalizeAccountEmail = email => String(email || '').normalize('NFKC').trim().toLowerCase()

export function accountRedirectUrl() {
  return 'https://www.winonela.com/reset-password'
}

export async function accountApi(action, payload = {}, accessToken) {
  const response = await fetch(`${accountApiBase}/api/app-account`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ action, ...payload }),
  })
  let data = {}
  try { data = await response.json() } catch { /* report a stable API error below */ }
  if (!response.ok) {
    const error = new Error(data.error || 'Winonela account request failed.')
    error.status = response.status
    error.code = data.code
    throw error
  }
  return data
}

export async function registerAccount({ email, password, nickname }) {
  await accountApi('register', { email: normalizeAccountEmail(email), password, nickname: String(nickname || '').trim() })
  return supabase.auth.signInWithPassword({ email: normalizeAccountEmail(email), password })
}

export async function resolveAccountEmail(email) {
  return accountApi('resolve-email', { email: normalizeAccountEmail(email) })
}

export async function setLegacyAccountPassword({ email, password }) {
  await accountApi('set-legacy-password', { email: normalizeAccountEmail(email), password })
  return supabase.auth.signInWithPassword({ email: normalizeAccountEmail(email), password })
}

export async function requestAccountRecovery(email) {
  await accountApi('request-recovery', {
    email: normalizeAccountEmail(email),
    redirect_to: accountRedirectUrl(),
  })
}

export async function getWinonelaAccount() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!session) return { session: null, profile: null }
  const profile = await accountApi('profile', {}, session.access_token)
  return { session, profile }
}

export async function completeAccountRecovery() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!session) throw new Error('The password link expired. Request a new email and try again.')
  return accountApi('complete-recovery', {}, session.access_token)
}

export async function deleteWinonelaAccount() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!session) throw new Error('Sign in again to delete your account.')
  await accountApi('delete-account', {}, session.access_token)
  return session.user.id
}

