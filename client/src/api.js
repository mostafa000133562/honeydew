const API_BASE = import.meta.env.VITE_API_BASE || '';

export async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let message = 'Request failed';
    try { message = (await res.json()).error || message; } catch (_) {}
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

export const money = (v) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(Number(v || 0));
export const num = (v) => Number(v || 0);
