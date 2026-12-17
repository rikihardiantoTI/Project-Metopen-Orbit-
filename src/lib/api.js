export async function apiRequest(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || `Permintaan gagal (${response.status})`)
  }
  return response.json()
}

export const api = {
  summary: () => apiRequest('/summary'),
  model: () => apiRequest('/model/info'),
  reviews: (params = '') => apiRequest(`/reviews${params}`),
  predict: (text) => apiRequest('/predict', { method: 'POST', body: JSON.stringify({ text }) }),
  syncPlayStore: (payload) => apiRequest('/sync/playstore', { method: 'POST', body: JSON.stringify(payload) }),
  syncStatus: () => apiRequest('/sync/status'),
  cancelSync: () => apiRequest('/sync/cancel', { method: 'POST' }),
  evaluation: () => apiRequest('/evaluation'),
  settings: () => apiRequest('/settings'),
  saveSettings: (payload) => apiRequest('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
}
