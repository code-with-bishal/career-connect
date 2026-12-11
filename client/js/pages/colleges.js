import { buildCollegeCard } from '../components/collegeCard.js';
import { mountFooter } from '../components/footer.js';
import { mountNavbar } from '../components/navbar.js';
import { showToast } from '../components/toast.js';
import { getState, subscribe } from '../core/store.js';
import { debounce, getQueryParams, sanitizeHTML, syncSearchParams } from '../core/utils.js';
import { restoreSession } from '../services/authService.js';
import {
  clearCompare,
  filterAndSortColleges,
  getColleges,
  openCollegeDetailModal,
  openCompareModal,
  toggleBookmark,
  toggleCompare
} from '../services/collegeService.js';
import { setPreferredState } from '../services/stateService.js';

async function initCollegesPage() {
  mountNavbar('colleges');
  mountFooter();
  await restoreSession();

  const searchInput = document.getElementById('search-input');
  const stateFilter = document.getElementById('state-filter');
  const regionFilter = document.getElementById('region-filter');
  const cityFilter = document.getElementById('city-filter');
  const streamFilter = document.getElementById('stream-filter');
  const typeFilter = document.getElementById('type-filter');
  const hostelFilter = document.getElementById('hostel-filter');
  const sortSelect = document.getElementById('sort-select');
  const resetBtn = document.getElementById('reset-filters-btn');
  const grid = document.getElementById('college-grid');
  const countEl = document.getElementById('results-count');
  const compareTray = document.getElementById('compare-tray');
  const compareCount = document.getElementById('compare-count');
  const compareChips = document.getElementById('compare-chips');
  const clearCompareBtn = document.getElementById('clear-compare-btn');
  const openCompareBtn = document.getElementById('open-compare-btn');

  let allColleges = [];
  let byId = new Map();

  try {
    allColleges = await getColleges();
    byId = new Map(allColleges.map((c) => [c.id, c]));
  } catch (err) {
    console.error(err);
    countEl.textContent = 'Failed to load colleges.';
    showToast('Failed to load college directory.', 'error');
    return;
  }

  function populateCascadingOptions(activeStateCode) {
    const scoped = activeStateCode && activeStateCode !== 'all'
      ? allColleges.filter((c) => c.stateCode === activeStateCode)
      : allColleges;

    const prevRegion = regionFilter.value;
    const prevCity = cityFilter.value;
    const prevStream = streamFilter.value;

    const regions = [...new Set(scoped.map((c) => c.region))].sort();
    const cities = [...new Set(scoped.map((c) => c.city))].sort();
    const streams = [...new Set(scoped.flatMap((c) => c.streams))].sort();

    regionFilter.innerHTML = '<option value="">All Regions</option>';
    for (const r of regions) {
      const opt = document.createElement('option');
      opt.value = r;
      opt.textContent = r;
      regionFilter.appendChild(opt);
    }
    regionFilter.value = regions.includes(prevRegion) ? prevRegion : '';

    cityFilter.innerHTML = '<option value="">All Cities</option>';
    for (const city of cities) {
      const opt = document.createElement('option');
      opt.value = city;
      opt.textContent = city;
      cityFilter.appendChild(opt);
    }
    cityFilter.value = cities.includes(prevCity) ? prevCity : '';

    streamFilter.innerHTML = '<option value="">All Streams</option>';
    for (const stream of streams) {
      const opt = document.createElement('option');
      opt.value = stream;
      opt.textContent = stream;
      streamFilter.appendChild(opt);
    }
    streamFilter.value = streams.includes(prevStream) ? prevStream : '';
  }

  // Initialize from URLSearchParams & global state
  const qp = getQueryParams();
  const initialState = qp.get('state') || getState().selectedState || 'all';
  stateFilter.value = ['all', 'jk', 'br', 'jh'].includes(initialState) ? initialState : 'all';
  if (qp.get('state')) {
    await setPreferredState(stateFilter.value);
  }
  populateCascadingOptions(stateFilter.value);

  searchInput.value = qp.get('search') || '';
  if (qp.get('region')) regionFilter.value = qp.get('region');
  if (qp.get('city')) cityFilter.value = qp.get('city');
  if (qp.get('stream')) streamFilter.value = qp.get('stream');
  typeFilter.value = qp.get('type') || '';
  hostelFilter.checked = qp.get('hostel') === 'true';
  sortSelect.value = qp.get('sort') || 'name-asc';

  const getActiveFilters = () => ({
    search: searchInput.value,
    state: stateFilter.value === 'all' ? '' : stateFilter.value,
    region: regionFilter.value,
    city: cityFilter.value,
    stream: streamFilter.value,
    type: typeFilter.value,
    hostel: hostelFilter.checked ? 'true' : '',
    sort: sortSelect.value
  });

  const renderCompareTray = () => {
    const { compareIds } = getState();
    compareCount.textContent = String(compareIds.length);
    if (compareIds.length === 0) {
      compareTray.classList.add('hidden');
      compareChips.innerHTML = '';
      return;
    }
    compareTray.classList.remove('hidden');
    compareChips.innerHTML = compareIds
      .map((id) => {
        const college = byId.get(id);
        if (!college) return '';
        return `<span class="badge badge-primary">${sanitizeHTML(college.shortName)} <button type="button" data-remove-compare="${sanitizeHTML(id)}" aria-label="Remove ${sanitizeHTML(college.shortName)} from comparison" style="border:none;background:none;padding:0 0.2rem;">✕</button></span>`;
      })
      .join('');
  };

  const renderDirectory = () => {
    const filters = getActiveFilters();
    syncSearchParams(filters);
    const filtered = filterAndSortColleges(allColleges, {
      ...filters,
      state: stateFilter.value,
      hostelOnly: hostelFilter.checked
    });
    const { bookmarks, compareIds } = getState();

    countEl.textContent = `Showing ${filtered.length} of ${allColleges.length} institutions`;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No matching institutions found</h3>
          <p class="muted" style="margin-top: var(--space-2);">Try broadening your search keyword or resetting filters.</p>
        </div>
      `;
      renderCompareTray();
      return;
    }

    const frag = document.createDocumentFragment();
    for (const college of filtered) {
      frag.appendChild(
        buildCollegeCard(college, {
          isBookmarked: bookmarks.includes(college.id),
          isCompared: compareIds.includes(college.id),
          showCompare: true
        })
      );
    }
    grid.replaceChildren(frag);
    renderCompareTray();
  };

  // 250ms debounced search
  searchInput.addEventListener('input', debounce(renderDirectory, 250));

  stateFilter.addEventListener('change', async () => {
    await setPreferredState(stateFilter.value);
    populateCascadingOptions(stateFilter.value);
    renderDirectory();
  });

  for (const control of [regionFilter, cityFilter, streamFilter, typeFilter, hostelFilter, sortSelect]) {
    control.addEventListener('change', renderDirectory);
  }

  resetBtn.addEventListener('click', async () => {
    searchInput.value = '';
    stateFilter.value = 'all';
    await setPreferredState('all');
    populateCascadingOptions('all');
    regionFilter.value = '';
    cityFilter.value = '';
    streamFilter.value = '';
    typeFilter.value = '';
    hostelFilter.checked = false;
    sortSelect.value = 'name-asc';
    renderDirectory();
  });

  // Event delegation on college grid
  grid.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    const college = byId.get(id);
    if (!college) return;

    if (btn.dataset.action === 'bookmark') {
      await toggleBookmark(id);
    } else if (btn.dataset.action === 'details') {
      openCollegeDetailModal(college);
    } else if (btn.dataset.action === 'compare') {
      toggleCompare(id);
    }
  });

  compareChips.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-remove-compare]');
    if (!btn) return;
    toggleCompare(btn.dataset.removeCompare);
  });

  clearCompareBtn.addEventListener('click', clearCompare);
  openCompareBtn.addEventListener('click', () => {
    const { compareIds } = getState();
    const selected = compareIds.map((id) => byId.get(id)).filter(Boolean);
    openCompareModal(selected);
  });

  // Sync if navbar global state dropdown changes
  subscribe((nextState) => {
    if (nextState.selectedState !== stateFilter.value) {
      stateFilter.value = nextState.selectedState;
      populateCascadingOptions(stateFilter.value);
    }
    renderDirectory();
  });

  renderDirectory();
}

initCollegesPage();
