const CLIENT_ROOT_URL = new URL('../../', import.meta.url);

/**
 * Resolve a path relative to the client root directory (works on index.html and pages/*.html).
 * @param {string} relativePath
 * @returns {string}
 */
export function resolveAsset(relativePath) {
  const clean = String(relativePath || '').replace(/^\/+/, '');
  return new URL(clean, CLIENT_ROOT_URL).href;
}

/**
 * Escape HTML special characters to prevent XSS.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Debounce a callback by wait milliseconds.
 * @template {(...args: any[]) => void} T
 * @param {T} fn
 * @param {number} wait
 * @returns {T}
 */
export function debounce(fn, wait = 250) {
  let timerId = null;
  return function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn.apply(this, args), wait);
  };
}

/**
 * Synchronize non-empty filter params into the browser URL without reloading.
 * @param {Record<string, string>} paramsObj
 */
export function syncSearchParams(paramsObj) {
  const url = new URL(window.location.href);
  url.search = '';
  for (const [key, value] of Object.entries(paramsObj)) {
    const trimmed = String(value || '').trim();
    if (trimmed) {
      url.searchParams.set(key, trimmed);
    }
  }
  window.history.replaceState(null, '', url.toString());
}

export function getQueryParams() {
  return new URLSearchParams(window.location.search);
}

export function formatINR(amount) {
  const rounded = Math.round(Number(amount) || 0);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function formatDate(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
