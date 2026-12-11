import { getState, subscribe, toggleTheme } from '../core/store.js';
import { resolveAsset, sanitizeHTML } from '../core/utils.js';
import { setPreferredState } from '../services/stateService.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', path: 'index.html' },
  { id: 'colleges', label: 'Colleges', path: 'pages/colleges.html' },
  { id: 'test', label: 'Career Test', path: 'pages/test.html' },
  { id: 'roadmap', label: 'Roadmaps', path: 'pages/roadmap.html' },
  { id: 'scholarships', label: 'Schemes', path: 'pages/scholarships.html' }
];

const STATE_OPTIONS = [
  { code: 'all', label: 'All States' },
  { code: 'jk', label: 'J&K' },
  { code: 'br', label: 'Bihar' },
  { code: 'jh', label: 'Jharkhand' }
];

export const GRADUATION_CAP_LOGO_SVG = `
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M22 10L12 5 2 10l10 5 10-5z"/>
    <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/>
    <path d="M22 10v6"/>
  </svg>
`;

function getThemeIcon(theme) {
  if (theme === 'dark') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`;
  }
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
}

/**
 * Mount shared responsive navbar inside <header id="app-navbar">.
 * @param {'home'|'colleges'|'test'|'roadmap'|'scholarships'|'dashboard'} activePage
 */
export function mountNavbar(activePage) {
  const header = document.getElementById('app-navbar');
  if (!header) return;

  header.className = 'site-header';
  let drawerOpen = false;

  const render = () => {
    const { user, isGuest, guestProfile, theme, selectedState } = getState();
    const firstName = user
      ? user.name.trim().split(' ')[0]
      : isGuest
        ? (guestProfile?.name || 'Guest').trim().split(' ')[0]
        : '';
    const initial = firstName ? firstName.charAt(0).toUpperCase() : '';

    const authMarkup = user || isGuest
      ? `<span class="nav-avatar" aria-hidden="true">${sanitizeHTML(initial)}</span><span class="nav-auth-prefix">${sanitizeHTML(firstName)} · </span>Dashboard`
      : 'Login';

    const linksMarkup = NAV_ITEMS.map((item) => {
      const isActive = item.id === activePage;
      return `<li><a class="nav-link ${isActive ? 'active' : ''}" href="${resolveAsset(item.path)}" ${isActive ? 'aria-current="page"' : ''}>${item.label}</a></li>`;
    }).join('');

    const stateOptionsMarkup = STATE_OPTIONS.map(
      (opt) => `<option value="${opt.code}" ${selectedState === opt.code ? 'selected' : ''}>${opt.label}</option>`
    ).join('');

    header.innerHTML = `
      <nav class="container navbar" aria-label="Primary Navigation">
        <a href="${resolveAsset('index.html')}" class="brand" aria-label="Career Connect Home">
          <span class="brand-mark">${GRADUATION_CAP_LOGO_SVG}</span>
          <span class="brand-stack">
            <span class="brand-text">Career Connect</span>
            <span class="brand-sub">J&amp;K · Bihar · Jharkhand</span>
          </span>
        </a>

        <ul id="nav-drawer" class="nav-links ${drawerOpen ? 'open' : ''}">
          ${linksMarkup}
        </ul>

        <div class="nav-actions">
          <label for="global-state-select" class="sr-only">Active State or UT</label>
          <select id="global-state-select" class="nav-state-select" aria-label="Select State or UT" title="Choose State / UT">
            ${stateOptionsMarkup}
          </select>
          <button type="button" id="theme-toggle-btn" class="icon-btn" aria-label="Toggle color theme" title="Toggle Light/Dark theme">
            ${getThemeIcon(theme)}
          </button>
          <a href="${resolveAsset('pages/dashboard.html')}" class="btn ${activePage === 'dashboard' ? 'btn-primary' : 'btn-accent'} btn-sm">
            ${authMarkup}
          </a>
          <button type="button" id="nav-menu-toggle" class="nav-toggle" aria-expanded="${drawerOpen}" aria-controls="nav-drawer" aria-label="Toggle navigation menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
          </button>
        </div>
      </nav>
    `;
  };

  header.addEventListener('click', (e) => {
    if (e.target.closest('#theme-toggle-btn')) {
      toggleTheme();
      return;
    }
    if (e.target.closest('#nav-menu-toggle')) {
      drawerOpen = !drawerOpen;
      render();
      return;
    }
    if (drawerOpen && e.target.closest('.nav-link')) {
      drawerOpen = false;
      render();
    }
  });

  header.addEventListener('change', (e) => {
    const select = e.target.closest('#global-state-select');
    if (select) {
      setPreferredState(select.value);
    }
  });

  render();
  subscribe(render);
}
