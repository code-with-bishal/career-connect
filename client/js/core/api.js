import { setState } from './store.js';
import { resolveAsset } from './utils.js';

const STORAGE_KEYS = {
  users: 'cc_static_users',
  session: 'cc_static_session',
  guest: 'cc_guest_state'
};

let probePromise = null;
const datasetCache = new Map();

/**
 * Probe /api/health once and cache whether the Node backend is active.
 * @returns {Promise<'node' | 'static'>}
 */
export async function detectBackendMode() {
  if (probePromise) return probePromise;

  probePromise = (async () => {
    if (window.location.protocol === 'file:') {
      setState({ apiMode: 'static' });
      return 'static';
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const res = await fetch(resolveAsset('api/health'), {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.ok) {
          setState({ apiMode: 'node' });
          return 'node';
        }
      }
    } catch {
      // Fallback to static mode
    } finally {
      clearTimeout(timer);
    }
    setState({ apiMode: 'static' });
    return 'static';
  })();

  return probePromise;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {})
    },
    ...options
  });
  const payload = await res.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
  if (!res.ok || payload.ok === false) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload;
}

/* ---------- Static / localStorage Fallback Helpers ---------- */
function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function getGuestData() {
  return readLocalJson(STORAGE_KEYS.guest, {
    profile: {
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
    bookmarks: [],
    testResults: [],
    roadmapProgress: [],
    documentChecklist: []
  });
}

export function saveGuestData(patch) {
  const current = getGuestData();
  const next = { ...current, ...patch };
  writeLocalJson(STORAGE_KEYS.guest, next);
  return next;
}

/* ---------- Public API Gateway ---------- */
export async function fetchDataset(name, query = '') {
  const mode = await detectBackendMode();
  const cacheKey = `${name}:${query}`;
  if (!query && datasetCache.has(cacheKey)) {
    return datasetCache.get(cacheKey);
  }

  let data;
  if (mode === 'node') {
    const suffix = query ? `?${query}` : '';
    const res = await fetchJson(resolveAsset(`api/${name}${suffix}`));
    data = res.data;
  } else {
    data = await fetch(resolveAsset(`data/${name}.json`)).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${name}.json`);
      return r.json();
    });
  }

  if (!query) {
    datasetCache.set(cacheKey, data);
  }
  return data;
}

export async function apiRequest(endpoint, { method = 'GET', body } = {}) {
  const mode = await detectBackendMode();

  if (mode === 'node') {
    const res = await fetchJson(resolveAsset(`api/${endpoint}`), {
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    return res.data;
  }

  // Static localStorage fallback for auth & user endpoints
  return handleStaticEndpoint(endpoint, method, body);
}

function handleStaticEndpoint(endpoint, method, body = {}) {
  const users = readLocalJson(STORAGE_KEYS.users, []);
  const sessionEmail = readLocalJson(STORAGE_KEYS.session, null);
  const currentUser = sessionEmail ? users.find((u) => u.email === sessionEmail) || null : null;

  if (endpoint === 'auth/me' && method === 'GET') {
    if (!currentUser) return { authenticated: false, user: null };
    return { authenticated: true, user: stripPassword(currentUser) };
  }

  if (endpoint === 'auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const password = String(body.password || '');
    if (name.length < 2) throw new Error('Name must be at least 2 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (users.some((u) => u.email === email)) throw new Error('An account with this email already exists.');

    const newUser = {
      id: crypto.randomUUID ? crypto.randomUUID() : `u_${Date.now()}`,
      name,
      email,
      password,
      createdAt: new Date().toISOString(),
      preferredState: body.preferredState || 'all',
      phone: String(body.phone || '').trim(),
      district: String(body.district || '').trim(),
      educationStage: String(body.educationStage || '').trim(),
      stream: String(body.stream || '').trim(),
      board: String(body.board || '').trim(),
      category: String(body.category || '').trim(),
      careerGoal: String(body.careerGoal || '').trim(),
      bookmarks: [],
      testResults: [],
      roadmapProgress: [],
      documentChecklist: []
    };
    users.push(newUser);
    writeLocalJson(STORAGE_KEYS.users, users);
    writeLocalJson(STORAGE_KEYS.session, email);
    return { user: stripPassword(newUser) };
  }

  if (endpoint === 'auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const match = users.find((u) => u.email === email && u.password === password);
    if (!match) throw new Error('Invalid email or password.');
    writeLocalJson(STORAGE_KEYS.session, email);
    return { user: stripPassword(match) };
  }

  if (endpoint === 'auth/logout' && method === 'POST') {
    writeLocalJson(STORAGE_KEYS.session, null);
    return { loggedOut: true };
  }

  if (!currentUser) throw new Error('Authentication required');

  if (endpoint === 'user/profile' && method === 'GET') {
    return { user: stripPassword(currentUser) };
  }

  if (endpoint === 'user/profile' && (method === 'POST' || method === 'PUT')) {
    const nextName = body.name !== undefined ? String(body.name).trim() : currentUser.name;
    if (nextName.length < 2) throw new Error('Full name must be at least 2 characters.');
    currentUser.name = nextName;
    if (body.preferredState !== undefined) currentUser.preferredState = body.preferredState;
    if (body.phone !== undefined) currentUser.phone = String(body.phone).trim();
    if (body.district !== undefined) currentUser.district = String(body.district).trim();
    if (body.educationStage !== undefined) currentUser.educationStage = String(body.educationStage).trim();
    if (body.stream !== undefined) currentUser.stream = String(body.stream).trim();
    if (body.board !== undefined) currentUser.board = String(body.board).trim();
    if (body.category !== undefined) currentUser.category = String(body.category).trim();
    if (body.careerGoal !== undefined) currentUser.careerGoal = String(body.careerGoal).trim();
    writeLocalJson(STORAGE_KEYS.users, users);
    return { user: stripPassword(currentUser) };
  }

  if (endpoint === 'user/bookmarks' && method === 'POST') {
    if (Array.isArray(body.bookmarks)) {
      currentUser.bookmarks = [...new Set(body.bookmarks)];
    } else if (body.collegeId) {
      const idx = currentUser.bookmarks.indexOf(body.collegeId);
      if (idx === -1) currentUser.bookmarks.push(body.collegeId);
      else currentUser.bookmarks.splice(idx, 1);
    }
    writeLocalJson(STORAGE_KEYS.users, users);
    return { bookmarks: currentUser.bookmarks, user: stripPassword(currentUser) };
  }

  if (endpoint === 'user/test-results' && method === 'POST') {
    const entry = {
      id: `tr_${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...body
    };
    currentUser.testResults.unshift(entry);
    writeLocalJson(STORAGE_KEYS.users, users);
    return { result: entry, testResults: currentUser.testResults, user: stripPassword(currentUser) };
  }

  if (endpoint === 'user/roadmap-progress' && method === 'POST') {
    if (Array.isArray(body.completedMilestones)) {
      currentUser.roadmapProgress = [...new Set(body.completedMilestones)];
    } else if (body.milestoneId) {
      const shouldComplete = typeof body.completed === 'boolean'
        ? body.completed
        : !currentUser.roadmapProgress.includes(body.milestoneId);
      if (shouldComplete && !currentUser.roadmapProgress.includes(body.milestoneId)) {
        currentUser.roadmapProgress.push(body.milestoneId);
      } else if (!shouldComplete) {
        currentUser.roadmapProgress = currentUser.roadmapProgress.filter((id) => id !== body.milestoneId);
      }
    }
    writeLocalJson(STORAGE_KEYS.users, users);
    return { roadmapProgress: currentUser.roadmapProgress, user: stripPassword(currentUser) };
  }

  if (endpoint === 'user/preferences' && method === 'POST') {
    currentUser.preferredState = body.preferredState || 'all';
    writeLocalJson(STORAGE_KEYS.users, users);
    return { preferredState: currentUser.preferredState, user: stripPassword(currentUser) };
  }

  if (endpoint === 'user/documents' && method === 'POST') {
    if (!Array.isArray(currentUser.documentChecklist)) currentUser.documentChecklist = [];
    if (Array.isArray(body.completedDocuments)) {
      currentUser.documentChecklist = [...new Set(body.completedDocuments)];
    } else if (body.documentId) {
      const shouldComplete = typeof body.completed === 'boolean'
        ? body.completed
        : !currentUser.documentChecklist.includes(body.documentId);
      if (shouldComplete && !currentUser.documentChecklist.includes(body.documentId)) {
        currentUser.documentChecklist.push(body.documentId);
      } else if (!shouldComplete) {
        currentUser.documentChecklist = currentUser.documentChecklist.filter((id) => id !== body.documentId);
      }
    }
    writeLocalJson(STORAGE_KEYS.users, users);
    return { documentChecklist: currentUser.documentChecklist, user: stripPassword(currentUser) };
  }

  throw new Error(`Unsupported endpoint: ${endpoint}`);
}

function stripPassword(user) {
  const { password, ...rest } = user;
  return rest;
}
