// The sign-in token, plus browser data that belongs to the signed-in user.
const TOKEN_KEY = 'smartdocs.token'
export const UNAUTHORIZED_EVENT = 'smartdocs:unauthorized'

export const getToken = () => localStorage.getItem(TOKEN_KEY)

export function setToken(token: string) {
  clearSession()
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearSession() {
  // Cached invoices must not be visible to the next person on this browser.
  for (const key of [TOKEN_KEY, 'smartdocs.uploads', 'smartdocs.reviews']) localStorage.removeItem(key)
}
