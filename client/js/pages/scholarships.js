import { mountFooter } from '../components/footer.js';
import { openModal } from '../components/modal.js';
import { mountNavbar } from '../components/navbar.js';
import { showToast } from '../components/toast.js';
import { getState, subscribe } from '../core/store.js';
import { debounce, formatINR, sanitizeHTML } from '../core/utils.js';
import { restoreSession } from '../services/authService.js';
import { calculateEMI, filterSchemes, getSchemes } from '../services/schemeService.js';
import { REQUIRED_DOCUMENTS, setPreferredState, toggleDocumentCheck } from '../services/stateService.js';

async function initScholarshipsPage() {
  mountNavbar('scholarships');
  mountFooter();
  await restoreSession();

  const searchInput = document.getElementById('scheme-search');
  const stateSelect = document.getElementById('scheme-state');
  const categorySelect = document.getElementById('scheme-category');
  const authoritySelect = document.getElementById('scheme-authority');
  const userCatSelect = document.getElementById('eligibility-category');
  const incomeSelect = document.getElementById('eligibility-income');
  const girlCheckbox = document.getElementById('eligibility-girl');
  const countEl = document.getElementById('schemes-count');
  const grid = document.getElementById('schemes-grid');

  const docsChecklist = document.getElementById('docs-checklist');
  const docsProgressBadge = document.getElementById('docs-progress-badge');

  const emiAmount = document.getElementById('emi-amount');
  const emiRate = document.getElementById('emi-rate');
  const emiTenure = document.getElementById('emi-tenure');
  const emiMonthly = document.getElementById('emi-monthly');
  const emiInterest = document.getElementById('emi-interest');
  const emiTotal = document.getElementById('emi-total');

  let allSchemes = [];
  let byId = new Map();

  try {
    allSchemes = await getSchemes();
    byId = new Map(allSchemes.map((s) => [s.id, s]));
  } catch (err) {
    console.error(err);
    countEl.textContent = 'Failed to load government schemes.';
    showToast('Unable to load schemes.', 'error');
    return;
  }

  stateSelect.value = getState().selectedState || 'all';

  function renderSchemes() {
    const filtered = filterSchemes(allSchemes, {
      search: searchInput.value,
      state: stateSelect.value,
      category: categorySelect.value,
      authority: authoritySelect.value,
      userCategory: userCatSelect.value,
      incomeLakhs: incomeSelect.value,
      girlOnly: girlCheckbox.checked
    });

    countEl.textContent = `Showing ${filtered.length} of ${allSchemes.length} schemes, credit cards & support programs`;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No matching schemes found</h3>
          <p class="muted" style="margin-top:var(--space-2);">Try another keyword or clear state/category/authority filters.</p>
        </div>
      `;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const scheme of filtered) {
      const card = document.createElement('article');
      card.className = 'card card-interactive scheme-card';
      const authBadge = scheme.authority === 'Central Govt' ? 'badge-primary' : 'badge-accent';

      card.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; gap:var(--space-2);">
          <span class="badge ${authBadge}">${sanitizeHTML(scheme.authority)}</span>
          <span class="badge badge-info">${sanitizeHTML(scheme.category)}</span>
        </div>
        <h3>${sanitizeHTML(scheme.name)}</h3>
        <p class="muted" style="font-size:var(--text-sm);">${sanitizeHTML(scheme.description || scheme.benefits)}</p>
        <p style="font-size:var(--text-xs);"><strong>Eligibility:</strong> ${sanitizeHTML(scheme.eligibility)}</p>
        <div class="scheme-card-actions">
          <button type="button" class="btn btn-primary btn-sm" data-scheme-details="${sanitizeHTML(scheme.id)}">View Details</button>
          <a href="${sanitizeHTML(scheme.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Official Portal ↗</a>
        </div>
      `;
      frag.appendChild(card);
    }

    grid.replaceChildren(frag);
  }

  function renderDocsChecklist() {
    const { documentChecklist } = getState();
    const readySet = new Set(documentChecklist);
    const doneCount = REQUIRED_DOCUMENTS.filter((d) => readySet.has(d.id)).length;
    docsProgressBadge.textContent = `${doneCount} / ${REQUIRED_DOCUMENTS.length} Ready`;

    docsChecklist.innerHTML = REQUIRED_DOCUMENTS.map((doc) => {
      const checked = readySet.has(doc.id);
      return `
        <label class="doc-item ${checked ? 'ready' : ''}">
          <input type="checkbox" data-doc-id="${sanitizeHTML(doc.id)}" ${checked ? 'checked' : ''}>
          <div>
            <strong style="font-size:var(--text-sm);">${sanitizeHTML(doc.title)}</strong>
            <p class="muted" style="font-size:var(--text-xs); margin-top:0.2rem;">${sanitizeHTML(doc.detail)}</p>
          </div>
        </label>
      `;
    }).join('');
  }

  function updateEmi() {
    const { monthlyEmi, totalInterest, totalAmount } = calculateEMI(
      emiAmount.value,
      emiRate.value,
      emiTenure.value
    );
    emiMonthly.textContent = formatINR(monthlyEmi);
    emiInterest.textContent = formatINR(totalInterest);
    emiTotal.textContent = formatINR(totalAmount);
  }

  searchInput.addEventListener('input', debounce(renderSchemes, 250));
  stateSelect.addEventListener('change', async () => {
    await setPreferredState(stateSelect.value);
    renderSchemes();
  });
  categorySelect.addEventListener('change', renderSchemes);
  authoritySelect.addEventListener('change', renderSchemes);
  userCatSelect.addEventListener('change', renderSchemes);
  incomeSelect.addEventListener('change', renderSchemes);
  girlCheckbox.addEventListener('change', renderSchemes);

  docsChecklist.addEventListener('change', async (e) => {
    const cb = e.target.closest('input[data-doc-id]');
    if (!cb) return;
    await toggleDocumentCheck(cb.dataset.docId, cb.checked);
    showToast(cb.checked ? 'Document marked ready!' : 'Document unchecked.', 'success');
  });

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-scheme-details]');
    if (!btn) return;
    const scheme = byId.get(btn.dataset.schemeDetails);
    if (!scheme) return;

    openModal({
      title: scheme.name,
      contentHTML: `
        <div style="display:grid; gap:var(--space-4);">
          <div style="display:flex; flex-wrap:wrap; gap:var(--space-2);">
            <span class="badge badge-primary">${sanitizeHTML(scheme.authority)}</span>
            <span class="badge badge-info">${sanitizeHTML(scheme.category)}</span>
            ${scheme.providerType ? `<span class="badge">${sanitizeHTML(scheme.providerType)}</span>` : ''}
          </div>
          ${scheme.provider ? `<div><strong>Provider</strong><p class="muted">${sanitizeHTML(scheme.provider)}</p></div>` : ''}
          <div><strong>Eligibility</strong><p class="muted">${sanitizeHTML(scheme.eligibility)}</p></div>
          <div><strong>Key Benefits</strong><p class="muted">${sanitizeHTML(scheme.benefits)}</p></div>
          <div><strong>Application Mode &amp; Window</strong><p class="muted">${sanitizeHTML(scheme.applicationMode)}</p></div>
          ${scheme.interestRate ? `
            <div class="grid grid-3">
              <div><strong>Interest Rate</strong><p class="muted">${sanitizeHTML(scheme.interestRate)}</p></div>
              <div><strong>Max Amount</strong><p class="muted">${sanitizeHTML(scheme.maxAmount || 'As per norms')}</p></div>
              <div><strong>Tenure</strong><p class="muted">${sanitizeHTML(scheme.repaymentTenure || 'Flexible')}</p></div>
            </div>
          ` : ''}
        </div>
      `,
      footerHTML: `
        <button type="button" class="btn btn-outline" data-modal-close>Close</button>
        <a href="${sanitizeHTML(scheme.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-accent">Apply on Official Portal ↗</a>
      `
    });
  });

  for (const input of [emiAmount, emiRate, emiTenure]) {
    input.addEventListener('input', updateEmi);
  }

  subscribe((nextState) => {
    if (nextState.selectedState !== stateSelect.value) {
      stateSelect.value = nextState.selectedState;
      renderSchemes();
    }
    renderDocsChecklist();
  });

  renderSchemes();
  renderDocsChecklist();
  updateEmi();
}

initScholarshipsPage();
