export async function apiRequest(token, url, options = {}) {
  const response = await fetch(url, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } })
  const text = await response.text()
  let data = text.trim() || null
  try { if (data) data = JSON.parse(text) } catch { /* Preserve plain-text backend errors. */ }
  if (!response.ok) {
    // Development exception pages can contain request headers and credentials.
    // Keep those diagnostics out of the user interface.
    if (response.status >= 500) {
      throw new Error(`HTTP ${response.status}: The server could not complete this request. Please check the API terminal for details and try again after the issue is corrected.`)
    }
    const validation = data?.errors && typeof data.errors === 'object' ? Object.values(data.errors).flat().filter(item => typeof item === 'string').join('; ') : ''
    const message = typeof data === 'string' ? data : data?.detail || data?.message || data?.Message || validation || data?.title
    throw new Error(`HTTP ${response.status}: ${typeof message === 'string' ? message : 'The server returned no error details.'}`)
  }
  return data
}
