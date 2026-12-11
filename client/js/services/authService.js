import { apiRequest, getGuestData, saveGuestData } from '../core/api.js';
import { getState, persistSelectedState, setState } from '../core/store.js';

const GUEST_FLAG_KEY = 'cc_guest_active';

export async function restoreSession() {
  try {
    const res = await apiRequest('auth/me', { method: 'GET' });
    if (res?.authenticated && res.user) {
      setState({
        user: res.user,
        isGuest: false,
        selectedState: res.user.preferredState && res.user.preferredState !== 'all' ? res.user.preferredState : getState().selectedState,
        bookmarks: res.user.bookmarks || [],
        testResults: res.user.testResults || [],
        roadmapProgress: res.user.roadmapProgress || [],
        documentChecklist: res.user.documentChecklist || []
      });
      return res.user;
    }
  } catch (err) {
    console.warn('Session check fallback:', err.message);
  }

  const isGuest = localStorage.getItem(GUEST_FLAG_KEY) === '1';
  const guestData = getGuestData();
  setState({
    user: null,
    isGuest,
    guestProfile: guestData.profile || getState().guestProfile,
    bookmarks: guestData.bookmarks || [],
    testResults: guestData.testResults || [],
    roadmapProgress: guestData.roadmapProgress || [],
    documentChecklist: guestData.documentChecklist || []
  });
  return null;
}

export async function login(email, password) {
  const data = await apiRequest('auth/login', {
    method: 'POST',
    body: { email, password }
  });
  localStorage.removeItem(GUEST_FLAG_KEY);
  setState({
    user: data.user,
    isGuest: false,
    selectedState: data.user.preferredState && data.user.preferredState !== 'all' ? data.user.preferredState : getState().selectedState,
    bookmarks: data.user.bookmarks || [],
    testResults: data.user.testResults || [],
    roadmapProgress: data.user.roadmapProgress || [],
    documentChecklist: data.user.documentChecklist || []
  });
  return data.user;
}

export async function register(name, email, password) {
  const guestData = getGuestData();
  const data = await apiRequest('auth/register', {
    method: 'POST',
    body: { name, email, password, preferredState: getState().selectedState }
  });
  localStorage.removeItem(GUEST_FLAG_KEY);

  // Sync any pre-existing guest bookmarks, test results & progress into the newly created account
  let user = data.user;
  if (guestData.bookmarks?.length) {
    const bm = await apiRequest('user/bookmarks', {
      method: 'POST',
      body: { bookmarks: guestData.bookmarks }
    });
    user = bm.user;
  }
  if (guestData.testResults?.length) {
    for (const tr of [...guestData.testResults].reverse()) {
      const saved = await apiRequest('user/test-results', {
        method: 'POST',
        body: {
          topStream: tr.topStream,
          scores: tr.scores,
          recommendations: tr.recommendations,
          matchedCollegeIds: tr.matchedCollegeIds
        }
      });
      user = saved.user;
    }
  }
  if (guestData.roadmapProgress?.length) {
    const rm = await apiRequest('user/roadmap-progress', {
      method: 'POST',
      body: { completedMilestones: guestData.roadmapProgress }
    });
    user = rm.user;
  }
  if (guestData.documentChecklist?.length) {
    const dc = await apiRequest('user/documents', {
      method: 'POST',
      body: { completedDocuments: guestData.documentChecklist }
    });
    user = dc.user;
  }
  saveGuestData({ bookmarks: [], testResults: [], roadmapProgress: [], documentChecklist: [] });

  setState({
    user,
    isGuest: false,
    bookmarks: user.bookmarks || [],
    testResults: user.testResults || [],
    roadmapProgress: user.roadmapProgress || [],
    documentChecklist: user.documentChecklist || []
  });
  return user;
}

export async function logout() {
  await apiRequest('auth/logout', { method: 'POST' });
  localStorage.removeItem(GUEST_FLAG_KEY);
  const guestData = getGuestData();
  setState({
    user: null,
    isGuest: false,
    bookmarks: guestData.bookmarks || [],
    testResults: guestData.testResults || [],
    roadmapProgress: guestData.roadmapProgress || [],
    documentChecklist: guestData.documentChecklist || []
  });
}

export function enterGuestMode() {
  localStorage.setItem(GUEST_FLAG_KEY, '1');
  const guestData = getGuestData();
  setState({
    user: null,
    isGuest: true,
    guestProfile: guestData.profile || getState().guestProfile,
    bookmarks: guestData.bookmarks || [],
    testResults: guestData.testResults || [],
    roadmapProgress: guestData.roadmapProgress || [],
    documentChecklist: guestData.documentChecklist || []
  });
  return getState();
}

export async function updateProfile(fields) {
  const { user, guestProfile } = getState();
  if (fields.preferredState) {
    persistSelectedState(fields.preferredState);
  }

  if (user) {
    const res = await apiRequest('user/profile', {
      method: 'POST',
      body: fields
    });
    setState({ user: res.user });
    return res.user;
  }

  const nextProfile = { ...guestProfile, ...fields };
  saveGuestData({ profile: nextProfile });
  setState({ guestProfile: nextProfile });
  return nextProfile;
}
