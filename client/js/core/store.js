function getInitialTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function getInitialStateCode() {
  try {
    const qp = new URLSearchParams(window.location.search);
    const fromUrl = (qp.get('state') || '').trim().toLowerCase();
    if (['all', 'jk', 'br', 'jh'].includes(fromUrl)) return fromUrl;
    const saved = (localStorage.getItem('cc_selected_state') || '').trim().toLowerCase();
    if (['all', 'jk', 'br', 'jh'].includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'all';
}

const state = {
  user: null,
  isGuest: false,
  guestProfile: {
    name: 'Guest Student',
    email: 'Local Browser Session',
    phone: '',
    district: '',
    educationStage: '',
    stream: '',
    board: '',
    category: '',
    careerGoal: ''
  },
  selectedState: getInitialStateCode(),
  bookmarks: [],
  testResults: [],
  roadmapProgress: [],
  documentChecklist: [],
  compareIds: [],
  theme: getInitialTheme(),
  apiMode: null // 'node' | 'static' | null
};

const listeners = new Set();

export function getState() {
  return state;
}

export function setState(patch) {
  Object.assign(state, patch);
  for (const listener of listeners) {
    try {
      listener(state);
    } catch (err) {
      console.error('Store listener error:', err);
    }
  }
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function toggleTheme() {
  const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', nextTheme);
  try {
    localStorage.setItem('cc_theme', nextTheme);
  } catch {
    // ignore storage quota errors
  }
  setState({ theme: nextTheme });
  return nextTheme;
}

export function persistSelectedState(code) {
  const normalized = ['all', 'jk', 'br', 'jh'].includes(code) ? code : 'all';
  try {
    localStorage.setItem('cc_selected_state', normalized);
  } catch {
    // ignore
  }
  setState({ selectedState: normalized });
  return normalized;
}
