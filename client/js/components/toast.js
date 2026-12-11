let toastRegion = null;

function ensureToastRegion() {
  if (toastRegion && document.body.contains(toastRegion)) return toastRegion;
  toastRegion = document.createElement('div');
  toastRegion.className = 'toast-region';
  toastRegion.setAttribute('aria-live', 'polite');
  toastRegion.setAttribute('aria-atomic', 'false');
  document.body.appendChild(toastRegion);
  return toastRegion;
}

/**
 * Display a non-blocking toast notification.
 * @param {string} message
 * @param {'info' | 'success' | 'error' | 'warning'} [type='info']
 * @param {number} [durationMs=3200]
 */
export function showToast(message, type = 'info', durationMs = 3200) {
  const region = ensureToastRegion();
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'status');
  toast.textContent = String(message || '');

  region.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    window.setTimeout(() => toast.remove(), 200);
  }, durationMs);
}
