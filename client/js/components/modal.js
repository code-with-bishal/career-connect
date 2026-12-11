import { sanitizeHTML } from '../core/utils.js';

let activeBackdrop = null;
let previousFocus = null;

function handleKeyDown(e) {
  if (e.key === 'Escape') {
    closeModal();
  }
}

export function closeModal() {
  if (!activeBackdrop) return;
  document.removeEventListener('keydown', handleKeyDown);
  activeBackdrop.remove();
  activeBackdrop = null;
  document.body.style.overflow = '';
  if (previousFocus && typeof previousFocus.focus === 'function') {
    previousFocus.focus();
  }
  previousFocus = null;
}

/**
 * Open an accessible modal dialog.
 * @param {{ title: string, contentHTML: string, footerHTML?: string, onMount?: (dialog: HTMLElement) => void }} config
 */
export function openModal({ title, contentHTML, footerHTML = '', onMount }) {
  closeModal();
  previousFocus = document.activeElement;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
      <div class="modal-header">
        <h2 id="modal-title-heading" style="font-size: var(--text-lg);">${sanitizeHTML(title)}</h2>
        <button type="button" class="icon-btn" data-modal-close aria-label="Close modal">✕</button>
      </div>
      <div class="modal-body">${contentHTML}</div>
      ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
    </div>
  `;

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.body.appendChild(backdrop);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', handleKeyDown);
  activeBackdrop = backdrop;

  const closeBtn = backdrop.querySelector('[data-modal-close]');
  if (closeBtn) closeBtn.focus();

  if (typeof onMount === 'function') {
    onMount(backdrop);
  }
}
