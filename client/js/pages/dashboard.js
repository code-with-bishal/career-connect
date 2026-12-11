import { buildCollegeCard } from '../components/collegeCard.js';
import { mountFooter } from '../components/footer.js';
import { mountNavbar } from '../components/navbar.js';
import { showToast } from '../components/toast.js';
import { getState, subscribe } from '../core/store.js';
import { formatDate, resolveAsset, sanitizeHTML } from '../core/utils.js';
import {
  enterGuestMode,
  login,
  logout,
  register,
  restoreSession,
  updateProfile
} from '../services/authService.js';
import { getColleges, openCollegeDetailModal, toggleBookmark } from '../services/collegeService.js';
import { getRoadmaps } from '../services/roadmapService.js';
import { REQUIRED_DOCUMENTS } from '../services/stateService.js';

const STATE_NAMES = {
  all: 'All States (J&K, Bihar & Jharkhand)',
  jk: 'Jammu & Kashmir',
  br: 'Bihar',
  jh: 'Jharkhand'
};

async function initDashboardPage() {
  mountNavbar('dashboard');
  mountFooter();
  await restoreSession();

  const authView = document.getElementById('auth-view');
  const dashboardView = document.getElementById('dashboard-view');

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const guestBtn = document.getElementById('guest-mode-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const printBtn = document.getElementById('print-report-btn');

  const profileAvatar = document.getElementById('profile-avatar');
  const accountBadge = document.getElementById('account-badge');
  const welcomeHeading = document.getElementById('welcome-heading');
  const welcomeSubtitle = document.getElementById('welcome-subtitle');

  const toggleEditBtnTop = document.getElementById('toggle-edit-profile-btn');
  const editProfileBtn = document.getElementById('edit-profile-btn');
  const profileViewGrid = document.getElementById('profile-view-grid');
  const profileEditForm = document.getElementById('profile-edit-form');

  const statBookmarks = document.getElementById('stat-bookmarks');
  const statTests = document.getElementById('stat-tests');
  const statMilestones = document.getElementById('stat-milestones');
  const statDocs = document.getElementById('stat-docs');

  const savedCollegesGrid = document.getElementById('saved-colleges-grid');
  const testHistoryList = document.getElementById('test-history-list');
  const roadmapSummaryList = document.getElementById('roadmap-summary-list');
  const docsSummaryCard = document.getElementById('docs-summary-card');

  let colleges = [];
  let roadmaps = [];
  let collegeMap = new Map();
  let isEditingProfile = false;

  try {
    [colleges, roadmaps] = await Promise.all([getColleges(), getRoadmaps()]);
    collegeMap = new Map(colleges.map((c) => [c.id, c]));
  } catch (err) {
    console.error(err);
    showToast('Some dashboard datasets failed to load.', 'warning');
  }

  function switchAuthTab(tab) {
    const isLogin = tab === 'login';
    tabLogin.classList.toggle('active', isLogin);
    tabRegister.classList.toggle('active', !isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    loginForm.classList.toggle('hidden', !isLogin);
    registerForm.classList.toggle('hidden', isLogin);
  }

  function getActiveProfile() {
    const { user, guestProfile, selectedState } = getState();
    const src = user || guestProfile || {};
    return {
      name: src.name || 'Guest Student',
      email: user ? user.email : 'Local Browser Session',
      phone: src.phone || '',
      preferredState: (user ? user.preferredState : selectedState) || selectedState || 'all',
      district: src.district || '',
      educationStage: src.educationStage || '',
      stream: src.stream || '',
      board: src.board || '',
      category: src.category || '',
      careerGoal: src.careerGoal || '',
      createdAt: user?.createdAt || ''
    };
  }

  function renderEditForm(p) {
    const opts = (arr, current, placeholder) => [
      placeholder ? `<option value="">${placeholder}</option>` : '',
      ...arr.map((v) => {
        const val = typeof v === 'string' ? v : v.val;
        const lbl = typeof v === 'string' ? v : v.lbl;
        return `<option value="${sanitizeHTML(val)}" ${current === val ? 'selected' : ''}>${sanitizeHTML(lbl)}</option>`;
      })
    ].join('');

    profileEditForm.innerHTML = `
      <div class="grid grid-3">
        <div class="form-group">
          <label for="prof-name" class="form-label">Full Name</label>
          <input id="prof-name" type="text" class="form-control" required minlength="2" maxlength="80" value="${sanitizeHTML(p.name)}">
        </div>
        <div class="form-group">
          <label for="prof-phone" class="form-label">Phone Number</label>
          <input id="prof-phone" type="tel" class="form-control" placeholder="+91 98765 43210" value="${sanitizeHTML(p.phone)}">
        </div>
        <div class="form-group">
          <label for="prof-state" class="form-label">Preferred State / UT</label>
          <select id="prof-state" class="form-control">${opts([{ val: 'all', lbl: 'All States' }, { val: 'jk', lbl: 'Jammu & Kashmir' }, { val: 'br', lbl: 'Bihar' }, { val: 'jh', lbl: 'Jharkhand' }], p.preferredState)}</select>
        </div>
        <div class="form-group">
          <label for="prof-district" class="form-label">District / City</label>
          <input id="prof-district" type="text" class="form-control" placeholder="e.g., Jammu, Patna, Ranchi" value="${sanitizeHTML(p.district)}">
        </div>
        <div class="form-group">
          <label for="prof-stage" class="form-label">Education Stage</label>
          <select id="prof-stage" class="form-control">${opts(['Class 9-10', 'Class 11-12', 'Polytechnic / ITI', 'Undergraduate', 'Graduate'], p.educationStage, 'Select Stage')}</select>
        </div>
        <div class="form-group">
          <label for="prof-stream" class="form-label">Stream / Track</label>
          <select id="prof-stream" class="form-control">${opts(['Science (PCM)', 'Science (PCB)', 'Science (PCMB)', 'Commerce', 'Arts / Humanities', 'Polytechnic / Skill'], p.stream, 'Select Stream')}</select>
        </div>
        <div class="form-group">
          <label for="prof-board" class="form-label">Board / University</label>
          <select id="prof-board" class="form-control">${opts(['JKBOSE', 'BSEB (Bihar)', 'JAC (Jharkhand)', 'CBSE', 'ICSE / ISC', 'State / Central Univ'], p.board, 'Select Board')}</select>
        </div>
        <div class="form-group">
          <label for="prof-category" class="form-label">Category</label>
          <select id="prof-category" class="form-control">${opts(['General', 'EWS', 'OBC / BC / EBC', 'SC', 'ST', 'Minority'], p.category, 'Select Category')}</select>
        </div>
        <div class="form-group">
          <label for="prof-goal" class="form-label">Career Goal</label>
          <input id="prof-goal" type="text" class="form-control" maxlength="200" placeholder="e.g., B.Tech CSE at IIT/NIT or MBBS" value="${sanitizeHTML(p.careerGoal)}">
        </div>
      </div>
      <div style="display:flex; gap:var(--space-2); justify-content:flex-end; margin-top:var(--space-4);">
        <button id="cancel-profile-btn" type="button" class="btn btn-outline btn-sm">Cancel</button>
        <button type="submit" class="btn btn-accent btn-sm">Save Profile Changes</button>
      </div>
    `;
  }

  function setEditMode(editing) {
    isEditingProfile = editing;
    profileViewGrid.classList.toggle('hidden', editing);
    profileEditForm.classList.toggle('hidden', !editing);
    editProfileBtn.textContent = editing ? 'Editing...' : 'Edit Details';
    editProfileBtn.disabled = editing;

    if (editing) {
      renderEditForm(getActiveProfile());
      profileEditForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function renderProfileDetails() {
    const p = getActiveProfile();
    const fields = [
      { label: 'Full Name', value: p.name },
      { label: 'Email Address', value: p.email },
      { label: 'Phone Number', value: p.phone || 'Not added yet' },
      { label: 'State / UT', value: STATE_NAMES[p.preferredState] || STATE_NAMES.all },
      { label: 'District / City', value: p.district || 'Not specified' },
      { label: 'Education Stage', value: p.educationStage || 'Not specified' },
      { label: 'Academic Stream', value: p.stream || 'Not specified' },
      { label: 'Board / University', value: p.board || 'Not specified' },
      { label: 'Category', value: p.category || 'Not specified' },
      { label: 'Career Goal', value: p.careerGoal || 'Click Edit Details to set your goal' }
    ];

    profileViewGrid.innerHTML = fields
      .map(
        (f) => `
          <div class="profile-field">
            <span class="profile-field-label">${sanitizeHTML(f.label)}</span>
            <span class="profile-field-value">${sanitizeHTML(f.value)}</span>
          </div>
        `
      )
      .join('');
  }

  function renderDashboard() {
    const {
      user,
      isGuest,
      selectedState,
      bookmarks,
      testResults,
      roadmapProgress,
      documentChecklist,
      apiMode
    } = getState();

    if (!user && !isGuest) {
      authView.classList.remove('hidden');
      dashboardView.classList.add('hidden');
      return;
    }

    authView.classList.add('hidden');
    dashboardView.classList.remove('hidden');

    const profile = getActiveProfile();
    const activeStateLabel = STATE_NAMES[selectedState] || STATE_NAMES.all;
    profileAvatar.textContent = profile.name.trim().charAt(0).toUpperCase() || 'S';

    if (user) {
      accountBadge.textContent = apiMode === 'node' ? 'Verified Student Account' : 'Saved Account';
      welcomeHeading.textContent = `Welcome back, ${profile.name}!`;
      welcomeSubtitle.textContent = `${profile.email} · Preferred State: ${activeStateLabel}`;
      logoutBtn.textContent = 'Logout';
    } else {
      accountBadge.textContent = 'Guest Mode (Local Storage)';
      welcomeHeading.textContent = `Welcome, ${profile.name}`;
      welcomeSubtitle.textContent = `Active Focus: ${activeStateLabel} · Stored locally in browser.`;
      logoutBtn.textContent = 'Exit Guest / Sign In';
    }

    renderProfileDetails();

    statBookmarks.textContent = String(bookmarks.length);
    statTests.textContent = String(testResults.length);
    statMilestones.textContent = String(roadmapProgress.length);

    const readyDocsCount = REQUIRED_DOCUMENTS.filter((d) => documentChecklist.includes(d.id)).length;
    statDocs.textContent = `${readyDocsCount}/${REQUIRED_DOCUMENTS.length}`;

    // 1. Shortlisted colleges
    const bookmarkedColleges = bookmarks.map((id) => collegeMap.get(id)).filter(Boolean);
    if (bookmarkedColleges.length === 0) {
      savedCollegesGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <p class="muted">You haven't shortlisted any colleges yet.</p>
          <a href="${resolveAsset('pages/colleges.html')}" class="btn btn-primary btn-sm" style="margin-top:var(--space-3);">Explore Colleges</a>
        </div>
      `;
    } else {
      const frag = document.createDocumentFragment();
      for (const college of bookmarkedColleges) {
        frag.appendChild(
          buildCollegeCard(college, {
            isBookmarked: true,
            showCompare: false
          })
        );
      }
      savedCollegesGrid.replaceChildren(frag);
    }

    // 2. Test history
    if (testResults.length === 0) {
      testHistoryList.innerHTML = `
        <div class="empty-state">
          <p class="muted">No aptitude test results recorded yet.</p>
          <a href="${resolveAsset('pages/test.html')}" class="btn btn-accent btn-sm" style="margin-top:var(--space-3);">Start Career Test</a>
        </div>
      `;
    } else {
      testHistoryList.innerHTML = testResults
        .map((tr) => {
          const topScores = Array.isArray(tr.scores)
            ? tr.scores.slice(0, 3).map((s) => `${sanitizeHTML(s.label)}: ${s.fitPercent}%`).join(' · ')
            : '';
          return `
            <div class="history-item">
              <div>
                <strong>Top Match: ${sanitizeHTML(tr.topStream)}</strong>
                <p class="muted" style="font-size:var(--text-xs); margin-top:0.2rem;">${formatDate(tr.createdAt)}${topScores ? ` · ${topScores}` : ''}</p>
              </div>
              <a href="${resolveAsset('pages/test.html')}" class="btn btn-outline btn-sm">Retake Test</a>
            </div>
          `;
        })
        .join('');
    }

    // 3. Roadmap progress summary
    const doneSet = new Set(roadmapProgress);
    const activeRoadmaps = roadmaps
      .map((rm) => {
        const done = rm.milestones.filter((m) => doneSet.has(m.id)).length;
        return { rm, done, total: rm.milestones.length };
      })
      .filter((item) => item.done > 0);

    if (activeRoadmaps.length === 0) {
      roadmapSummaryList.innerHTML = `
        <div class="empty-state">
          <p class="muted">Check off milestones in Career Roadmaps to track your journey here.</p>
          <a href="${resolveAsset('pages/roadmap.html')}" class="btn btn-outline btn-sm" style="margin-top:var(--space-3);">Open Roadmaps</a>
        </div>
      `;
    } else {
      roadmapSummaryList.innerHTML = activeRoadmaps
        .map(({ rm, done, total }) => {
          const pct = Math.round((done / total) * 100);
          return `
            <div class="history-item" style="display:block;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:var(--space-2);">
                <strong>${sanitizeHTML(rm.title)}</strong>
                <span class="badge badge-success">${done}/${total} (${pct}%)</span>
              </div>
              <div class="progress-track" style="margin-top:var(--space-2); margin-bottom:0; height:8px;">
                <div class="progress-fill" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // 4. Document Readiness Summary
    const docPct = Math.round((readyDocsCount / REQUIRED_DOCUMENTS.length) * 100);
    const missingDocs = REQUIRED_DOCUMENTS.filter((d) => !documentChecklist.includes(d.id));
    docsSummaryCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:var(--space-2);">
        <strong>${readyDocsCount} of ${REQUIRED_DOCUMENTS.length} essential documents verified</strong>
        <span class="badge badge-success">${docPct}%</span>
      </div>
      <div class="progress-track" style="margin-top:var(--space-2); margin-bottom:var(--space-3); height:8px;">
        <div class="progress-fill" style="width:${docPct}%;"></div>
      </div>
      ${missingDocs.length
        ? `<p class="muted" style="font-size:var(--text-sm);">Pending: ${missingDocs.map((d) => sanitizeHTML(d.title)).join(', ')}</p>`
        : '<p class="muted" style="font-size:var(--text-sm);">All 7 admission & scholarship documents are ready!</p>'}
    `;
  }

  tabLogin.addEventListener('click', () => switchAuthTab('login'));
  tabRegister.addEventListener('click', () => switchAuthTab('register'));

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    try {
      await login(email, password);
      setEditMode(false);
      showToast('Signed in successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    try {
      await register(name, email, password);
      setEditMode(false);
      showToast('Account created! Welcome to Career Connect.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  guestBtn.addEventListener('click', () => {
    enterGuestMode();
    setEditMode(false);
    showToast('Entered Guest mode.', 'info');
  });

  logoutBtn.addEventListener('click', async () => {
    setEditMode(false);
    await logout();
    showToast('Signed out.', 'info');
  });

  toggleEditBtnTop.addEventListener('click', () => setEditMode(!isEditingProfile));
  editProfileBtn.addEventListener('click', () => setEditMode(true));
  profileEditForm.addEventListener('click', (e) => {
    if (e.target.closest('#cancel-profile-btn')) setEditMode(false);
  });

  profileEditForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await updateProfile({
        name: document.getElementById('prof-name').value.trim(),
        phone: document.getElementById('prof-phone').value.trim(),
        preferredState: document.getElementById('prof-state').value,
        district: document.getElementById('prof-district').value.trim(),
        educationStage: document.getElementById('prof-stage').value,
        stream: document.getElementById('prof-stream').value,
        board: document.getElementById('prof-board').value,
        category: document.getElementById('prof-category').value,
        careerGoal: document.getElementById('prof-goal').value.trim()
      });
      setEditMode(false);
      showToast('Student profile updated successfully!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  printBtn.addEventListener('click', () => window.print());

  savedCollegesGrid.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const college = collegeMap.get(btn.dataset.id);
    if (!college) return;
    if (btn.dataset.action === 'bookmark') {
      await toggleBookmark(college.id);
    } else if (btn.dataset.action === 'details') {
      openCollegeDetailModal(college);
    }
  });

  subscribe(renderDashboard);
  renderDashboard();
}

initDashboardPage();
