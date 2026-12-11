import { openModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';
import { apiRequest, fetchDataset, saveGuestData } from '../core/api.js';
import { getState, setState } from '../core/store.js';
import { resolveAsset, sanitizeHTML } from '../core/utils.js';

export async function getColleges(filters = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v) params.set(k, v);
  }
  return fetchDataset('colleges', params.toString());
}

export function filterAndSortColleges(colleges, { search = '', state = 'all', region = '', city = '', stream = '', type = '', hostelOnly = false, sort = 'name-asc' } = {}) {
  const term = search.trim().toLowerCase();
  const stateCode = (state || 'all').trim().toLowerCase();

  const filtered = colleges.filter((college) => {
    if (stateCode && stateCode !== 'all' && college.stateCode !== stateCode && college.state.toLowerCase() !== stateCode) return false;
    if (region && college.region !== region) return false;
    if (city && college.city !== city) return false;
    if (type && college.type !== type) return false;
    if (hostelOnly && !college.hostelAvailable) return false;
    if (stream && !college.streams.includes(stream)) return false;
    if (term) {
      const hay = [
        college.name,
        college.shortName,
        college.state,
        college.city,
        college.region,
        college.type,
        college.counsellingPortal || '',
        ...college.courses,
        ...college.streams,
        ...college.entranceExams
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'type') {
    sorted.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  } else if (sort === 'streams-desc') {
    sorted.sort((a, b) => b.streams.length - a.streams.length || a.name.localeCompare(b.name));
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
  return sorted;
}

export async function toggleBookmark(collegeId) {
  const { user, bookmarks } = getState();

  if (user) {
    const res = await apiRequest('user/bookmarks', {
      method: 'POST',
      body: { collegeId }
    });
    setState({ bookmarks: res.bookmarks, user: res.user });
    const added = res.bookmarks.includes(collegeId);
    showToast(added ? 'College saved to your shortlist.' : 'Removed from shortlist.', 'success');
    return res.bookmarks;
  }

  const next = bookmarks.includes(collegeId)
    ? bookmarks.filter((id) => id !== collegeId)
    : [...bookmarks, collegeId];

  saveGuestData({ bookmarks: next });
  setState({ bookmarks: next });
  const added = next.includes(collegeId);
  showToast(added ? 'Saved locally. Sign in anytime to sync!' : 'Removed from shortlist.', 'info');
  return next;
}

export function toggleCompare(collegeId) {
  const { compareIds } = getState();
  if (compareIds.includes(collegeId)) {
    const next = compareIds.filter((id) => id !== collegeId);
    setState({ compareIds: next });
    return next;
  }
  if (compareIds.length >= 3) {
    showToast('You can compare up to 3 colleges at a time.', 'warning');
    return compareIds;
  }
  const next = [...compareIds, collegeId];
  setState({ compareIds: next });
  return next;
}

export function clearCompare() {
  setState({ compareIds: [] });
}

export function openCollegeDetailModal(college) {
  if (!college) return;
  const imgUrl = resolveAsset(college.image || 'assets/images/lake-jk.jpg');

  openModal({
    title: college.name,
    contentHTML: `
      <div style="display:grid; gap:var(--space-4);">
        <img src="${sanitizeHTML(imgUrl)}" alt="${sanitizeHTML(college.name)}" style="width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:var(--radius-md);">
        <div style="display:flex; flex-wrap:wrap; gap:var(--space-2);">
          <span class="badge badge-accent">${sanitizeHTML(college.type)} Institution</span>
          <span class="badge badge-primary">📍 ${sanitizeHTML(college.city)}, ${sanitizeHTML(college.state)}</span>
          ${college.hostelAvailable ? '<span class="badge badge-success">🏠 Hostel Available</span>' : ''}
          ${college.streams.map((s) => `<span class="badge badge-info">${sanitizeHTML(s)}</span>`).join('')}
        </div>
        <div class="grid grid-2">
          <div>
            <strong>Courses Offered</strong>
            <p class="muted">${college.courses.map(sanitizeHTML).join(', ')}</p>
          </div>
          <div>
            <strong>Annual Fees</strong>
            <p class="muted">${sanitizeHTML(college.annualFees)}</p>
          </div>
          <div>
            <strong>Entrance Exams</strong>
            <p class="muted">${college.entranceExams.map(sanitizeHTML).join(', ')}</p>
          </div>
          <div>
            <strong>Counselling &amp; Admission</strong>
            <p class="muted">${sanitizeHTML(college.counsellingPortal || college.cutoffInfo)}</p>
          </div>
          <div>
            <strong>Cutoff Info</strong>
            <p class="muted">${sanitizeHTML(college.cutoffInfo)}</p>
          </div>
          <div>
            <strong>Accreditation &amp; Aid</strong>
            <p class="muted">${sanitizeHTML(college.accreditation || 'Approved')} · ${sanitizeHTML(college.financialAidNote || 'NSP Eligible')}</p>
          </div>
        </div>
        <div>
          <strong>Highlights</strong>
          <ul style="margin-top:0.35rem; padding-left:1.2rem;">
            ${college.highlights.map((h) => `<li>${sanitizeHTML(h)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `,
    footerHTML: `
      <button type="button" class="btn btn-outline" data-modal-close>Close</button>
      <a href="${sanitizeHTML(college.website)}" target="_blank" rel="noopener noreferrer" class="btn btn-accent">Official Website ↗</a>
    `
  });
}

export function openCompareModal(colleges) {
  if (!colleges || colleges.length < 2) {
    showToast('Select at least 2 colleges to compare.', 'warning');
    return;
  }

  const rows = [
    { label: 'State & Location', render: (c) => `${sanitizeHTML(c.city)}, ${sanitizeHTML(c.state)}` },
    { label: 'Institution Type', render: (c) => sanitizeHTML(c.type) },
    { label: 'Streams', render: (c) => c.streams.map(sanitizeHTML).join(', ') },
    { label: 'Courses', render: (c) => c.courses.map(sanitizeHTML).join(', ') },
    { label: 'Annual Fees', render: (c) => sanitizeHTML(c.annualFees) },
    { label: 'Entrance Exams', render: (c) => c.entranceExams.map(sanitizeHTML).join(', ') },
    { label: 'Counselling', render: (c) => sanitizeHTML(c.counsellingPortal || c.cutoffInfo) },
    { label: 'Hostel', render: (c) => (c.hostelAvailable ? 'Yes (On-Campus)' : 'Check Institute') },
    { label: 'Financial Aid', render: (c) => sanitizeHTML(c.financialAidNote || 'NSP Eligible') }
  ];

  const headerCells = colleges.map((c) => `<th>${sanitizeHTML(c.shortName)}</th>`).join('');
  const bodyRows = rows
    .map(
      (row) => `
        <tr>
          <th>${row.label}</th>
          ${colleges.map((c) => `<td>${row.render(c)}</td>`).join('')}
        </tr>
      `
    )
    .join('');

  openModal({
    title: 'Side-by-Side College Comparison',
    contentHTML: `
      <div class="compare-table-wrap">
        <table class="compare-table">
          <thead>
            <tr><th>Criteria</th>${headerCells}</tr>
          </thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>
    `,
    footerHTML: `<button type="button" class="btn btn-primary" data-modal-close>Done</button>`
  });
}
