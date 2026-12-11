import { mountFooter } from '../components/footer.js';
import { mountNavbar } from '../components/navbar.js';
import { showToast } from '../components/toast.js';
import { getState, subscribe } from '../core/store.js';
import { sanitizeHTML } from '../core/utils.js';
import { restoreSession } from '../services/authService.js';
import { filterRoadmaps, getRoadmaps, toggleMilestone } from '../services/roadmapService.js';

async function initRoadmapPage() {
  mountNavbar('roadmap');
  mountFooter();
  await restoreSession();

  const stageTabs = document.getElementById('stage-tabs');
  const streamSelect = document.getElementById('stream-select');
  const progressLabel = document.getElementById('roadmap-progress-label');
  const progressFill = document.getElementById('roadmap-progress-fill');
  const roadmapList = document.getElementById('roadmap-list');

  let allRoadmaps = [];
  let activeStage = '';
  let activeStream = '';

  try {
    allRoadmaps = await getRoadmaps();
  } catch (err) {
    console.error(err);
    showToast('Unable to load career roadmaps.', 'error');
    return;
  }

  function renderProgress(filtered) {
    const { roadmapProgress } = getState();
    const completedSet = new Set(roadmapProgress);
    const totalMilestones = filtered.reduce((acc, rm) => acc + rm.milestones.length, 0);
    const doneMilestones = filtered.reduce(
      (acc, rm) => acc + rm.milestones.filter((m) => completedSet.has(m.id)).length,
      0
    );
    const pct = totalMilestones ? Math.round((doneMilestones / totalMilestones) * 100) : 0;
    progressLabel.textContent = `${doneMilestones} / ${totalMilestones} Completed (${pct}%)`;
    progressFill.style.width = `${pct}%`;
  }

  function renderRoadmaps() {
    const filtered = filterRoadmaps(allRoadmaps, { stage: activeStage, stream: activeStream });
    const { roadmapProgress } = getState();
    const completedSet = new Set(roadmapProgress);

    renderProgress(filtered);

    if (filtered.length === 0) {
      roadmapList.innerHTML = `
        <div class="empty-state">
          <h3>No roadmaps match this filter</h3>
          <p class="muted" style="margin-top:var(--space-2);">Select "All Stages" or another stream to view available tracks.</p>
        </div>
      `;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const rm of filtered) {
      const doneInRm = rm.milestones.filter((m) => completedSet.has(m.id)).length;
      const card = document.createElement('article');
      card.className = 'card roadmap-card';

      const milestonesHTML = rm.milestones
        .map((m) => {
          const isDone = completedSet.has(m.id);
          return `
            <div class="milestone-item ${isDone ? 'completed' : ''}">
              <label class="milestone-toggle">
                <input type="checkbox" data-milestone-id="${sanitizeHTML(m.id)}" ${isDone ? 'checked' : ''}>
                <div>
                  <strong>${sanitizeHTML(m.title)}</strong>
                  <p class="muted" style="font-size:var(--text-sm); margin-top:0.2rem;">${sanitizeHTML(m.description)}</p>
                  <div class="milestone-tags">
                    ${m.exams.map((ex) => `<span class="badge badge-accent">Exam: ${sanitizeHTML(ex)}</span>`).join('')}
                    ${m.skills.map((sk) => `<span class="badge badge-info">${sanitizeHTML(sk)}</span>`).join('')}
                  </div>
                </div>
              </label>
            </div>
          `;
        })
        .join('');

      card.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:var(--space-3);">
          <div>
            <div style="display:flex; flex-wrap:wrap; gap:var(--space-2); margin-bottom:var(--space-2);">
              <span class="badge badge-primary">${sanitizeHTML(rm.stage)}</span>
              <span class="badge badge-accent">${sanitizeHTML(rm.stream)}</span>
              <span class="badge">⏱ ${sanitizeHTML(rm.duration)}</span>
            </div>
            <h2>${sanitizeHTML(rm.title)}</h2>
            <p class="muted" style="margin-top:var(--space-2);">${sanitizeHTML(rm.summary)}</p>
          </div>
          <span class="badge badge-success">${doneInRm}/${rm.milestones.length} steps</span>
        </div>
        <div class="timeline">${milestonesHTML}</div>
      `;

      frag.appendChild(card);
    }

    roadmapList.replaceChildren(frag);
  }

  stageTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-stage]');
    if (!btn) return;
    activeStage = btn.dataset.stage;
    for (const tab of stageTabs.querySelectorAll('button')) {
      const selected = tab === btn;
      tab.classList.toggle('btn-primary', selected);
      tab.classList.toggle('btn-outline', !selected);
    }
    renderRoadmaps();
  });

  streamSelect.addEventListener('change', () => {
    activeStream = streamSelect.value;
    renderRoadmaps();
  });

  roadmapList.addEventListener('change', async (e) => {
    const checkbox = e.target.closest('input[data-milestone-id]');
    if (!checkbox) return;
    try {
      await toggleMilestone(checkbox.dataset.milestoneId, checkbox.checked);
      showToast(checkbox.checked ? 'Milestone marked complete!' : 'Milestone unchecked.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Could not save milestone progress.', 'error');
    }
  });

  subscribe(renderRoadmaps);
  renderRoadmaps();
}

initRoadmapPage();
