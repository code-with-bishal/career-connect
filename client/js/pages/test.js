import { buildCollegeCard } from '../components/collegeCard.js';
import { mountFooter } from '../components/footer.js';
import { mountNavbar } from '../components/navbar.js';
import { showToast } from '../components/toast.js';
import { getState, subscribe } from '../core/store.js';
import { resolveAsset, sanitizeHTML } from '../core/utils.js';
import { restoreSession } from '../services/authService.js';
import { getColleges, openCollegeDetailModal, toggleBookmark } from '../services/collegeService.js';
import { getRoadmaps } from '../services/roadmapService.js';
import { getSchemes } from '../services/schemeService.js';
import { computeAptitudeResult, getQuestions, saveTestResult } from '../services/testService.js';

async function initTestPage() {
  mountNavbar('test');
  mountFooter();
  await restoreSession();

  const introEl = document.getElementById('test-intro');
  const wizardEl = document.getElementById('test-wizard');
  const resultsEl = document.getElementById('test-results');

  const startBtn = document.getElementById('start-test-btn');
  const retakeBtn = document.getElementById('retake-test-btn');
  const printBtn = document.getElementById('print-plan-btn');
  const prevBtn = document.getElementById('prev-step-btn');
  const nextBtn = document.getElementById('next-step-btn');

  const sectionBadge = document.getElementById('step-section');
  const counterEl = document.getElementById('step-counter');
  const progressBar = wizardEl.querySelector('[role="progressbar"]');
  const progressFill = document.getElementById('progress-fill');
  const promptEl = document.getElementById('question-prompt');
  const optionsEl = document.getElementById('question-options');

  const headlineEl = document.getElementById('result-headline');
  const scoreBarsEl = document.getElementById('score-bars');
  const actionPlanEl = document.getElementById('action-plan-box');
  const schemesEl = document.getElementById('matched-schemes');
  const roadmapsEl = document.getElementById('matched-roadmaps');
  const collegesEl = document.getElementById('matched-colleges');

  let questions = [];
  let roadmaps = [];
  let colleges = [];
  let schemes = [];
  let collegeMap = new Map();
  let currentStep = 0;
  let selections = [];
  let lastComputedResult = null;

  try {
    [questions, roadmaps, colleges, schemes] = await Promise.all([
      getQuestions(),
      getRoadmaps(),
      getColleges(),
      getSchemes()
    ]);
    collegeMap = new Map(colleges.map((c) => [c.id, c]));
  } catch (err) {
    console.error(err);
    showToast('Failed to load career diagnostic data.', 'error');
    return;
  }

  function showView(view) {
    introEl.classList.toggle('hidden', view !== 'intro');
    wizardEl.classList.toggle('hidden', view !== 'wizard');
    resultsEl.classList.toggle('hidden', view !== 'results');
  }

  function renderStep() {
    const q = questions[currentStep];
    const total = questions.length;
    const pct = Math.round(((currentStep + 1) / total) * 100);

    sectionBadge.textContent = q.section;
    counterEl.textContent = `Question ${currentStep + 1} of ${total}`;
    progressFill.style.width = `${pct}%`;
    progressBar.setAttribute('aria-valuenow', String(pct));
    promptEl.textContent = q.prompt;

    const chosen = selections[currentStep];
    const frag = document.createDocumentFragment();
    q.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-card';
      btn.dataset.optionIndex = String(idx);
      btn.setAttribute('aria-pressed', chosen === idx ? 'true' : 'false');
      btn.textContent = opt.label;
      frag.appendChild(btn);
    });
    optionsEl.replaceChildren(frag);

    prevBtn.disabled = currentStep === 0;
    nextBtn.textContent = currentStep === total - 1 ? 'Generate Action Plan' : 'Next Question';
  }

  function renderMatchedColleges() {
    if (!lastComputedResult) return;
    const { bookmarks } = getState();
    const frag = document.createDocumentFragment();
    for (const college of lastComputedResult.matchedColleges) {
      frag.appendChild(
        buildCollegeCard(college, {
          isBookmarked: bookmarks.includes(college.id),
          showCompare: false
        })
      );
    }
    collegesEl.replaceChildren(frag);
  }

  function renderResultView(result) {
    headlineEl.textContent = `Top Match: ${result.topStream}`;
    scoreBarsEl.innerHTML = result.scores
      .map(
        (item) => `
          <div>
            <div class="score-row-head">
              <span>${sanitizeHTML(item.label)}</span>
              <span>${item.fitPercent}% match (${item.sharePercent}% share)</span>
            </div>
            <div class="score-bar-track">
              <div class="score-bar-fill" style="width:${item.fitPercent}%;"></div>
            </div>
          </div>
        `
      )
      .join('');

    const plan = result.actionPlan;
    actionPlanEl.innerHTML = `
      <div>
        <span class="badge badge-accent">Personalized Plan A + Safe Backup Plan B</span>
        <h3 style="margin-top:var(--space-2);">Your Next 30-Day Admissions Action Plan</h3>
      </div>
      ${plan.eligibilityNote ? `<div class="reality-alert">⚠ ${sanitizeHTML(plan.eligibilityNote)}</div>` : ''}
      <div class="plan-split">
        <div class="plan-box">
          <span class="badge badge-primary">Plan A (Primary Target)</span>
          <p style="margin-top:var(--space-2); font-weight:600;">${sanitizeHTML(plan.planA)}</p>
        </div>
        <div class="plan-box">
          <span class="badge badge-info">Plan B (Smart Backup)</span>
          <p style="margin-top:var(--space-2); font-weight:600;">${sanitizeHTML(plan.planB)}</p>
        </div>
      </div>
      <div>
        <strong>Recommended Immediate Steps</strong>
        <ol class="next-steps-list" style="margin-top:var(--space-2);">
          ${plan.nextSteps.map((step) => `<li>${sanitizeHTML(step)}</li>`).join('')}
        </ol>
      </div>
    `;

    schemesEl.innerHTML = result.matchedSchemes
      .map(
        (sc) => `
          <article class="card card-body">
            <div style="display:flex; gap:var(--space-2); flex-wrap:wrap;">
              <span class="badge badge-accent">${sanitizeHTML(sc.authority)}</span>
              <span class="badge badge-info">${sanitizeHTML(sc.category)}</span>
            </div>
            <h4 style="margin-top:var(--space-2);">${sanitizeHTML(sc.name)}</h4>
            <p class="muted" style="font-size:var(--text-sm); margin-top:var(--space-2);">${sanitizeHTML(sc.benefits)}</p>
            <a href="${sanitizeHTML(sc.officialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="margin-top:var(--space-3); align-self:flex-start;">Official Portal ↗</a>
          </article>
        `
      )
      .join('');

    roadmapsEl.innerHTML = result.matchedRoadmaps
      .map(
        (rm) => `
          <article class="card card-body">
            <span class="badge badge-primary">${sanitizeHTML(rm.stage)} · ${sanitizeHTML(rm.stream)}</span>
            <h4 style="margin-top:var(--space-2);">${sanitizeHTML(rm.title)}</h4>
            <p class="muted" style="margin-top:var(--space-2); font-size:var(--text-sm);">${sanitizeHTML(rm.summary)}</p>
            <a href="${resolveAsset('pages/roadmap.html')}" class="btn btn-outline btn-sm" style="margin-top:var(--space-3); align-self:flex-start;">Track Milestones →</a>
          </article>
        `
      )
      .join('');

    renderMatchedColleges();
    showView('results');
  }

  function finishTest(save = true) {
    const { selectedState } = getState();
    const result = computeAptitudeResult(questions, selections, roadmaps, colleges, selectedState, schemes);
    lastComputedResult = result;
    renderResultView(result);

    if (save) {
      saveTestResult(result)
        .then(() => showToast('Action plan & result saved to your dashboard!', 'success'))
        .catch((err) => {
          console.error(err);
          showToast('Result displayed, though saving failed.', 'warning');
        });
    }
  }

  function startAssessment() {
    currentStep = 0;
    selections = new Array(questions.length).fill(null);
    lastComputedResult = null;
    showView('wizard');
    renderStep();
  }

  startBtn.addEventListener('click', startAssessment);
  retakeBtn.addEventListener('click', startAssessment);
  printBtn.addEventListener('click', () => window.print());

  optionsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-option-index]');
    if (!btn) return;
    selections[currentStep] = Number(btn.dataset.optionIndex);
    renderStep();
  });

  prevBtn.addEventListener('click', () => {
    if (currentStep > 0) {
      currentStep -= 1;
      renderStep();
    }
  });

  nextBtn.addEventListener('click', () => {
    if (selections[currentStep] === null || selections[currentStep] === undefined) {
      showToast('Please select an option before continuing.', 'warning');
      return;
    }
    if (currentStep < questions.length - 1) {
      currentStep += 1;
      renderStep();
    } else {
      finishTest(true);
    }
  });

  collegesEl.addEventListener('click', async (e) => {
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

  subscribe(() => {
    if (lastComputedResult) {
      const { selectedState } = getState();
      lastComputedResult = computeAptitudeResult(questions, selections, roadmaps, colleges, selectedState, schemes);
      renderResultView(lastComputedResult);
    }
  });
}

initTestPage();
