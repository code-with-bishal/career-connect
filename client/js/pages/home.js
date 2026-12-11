import { buildCollegeCard } from '../components/collegeCard.js';
import { mountFooter } from '../components/footer.js';
import { mountNavbar } from '../components/navbar.js';
import { showToast } from '../components/toast.js';
import { getState, subscribe } from '../core/store.js';
import { resolveAsset, sanitizeHTML } from '../core/utils.js';
import { restoreSession } from '../services/authService.js';
import { getColleges, openCollegeDetailModal, toggleBookmark } from '../services/collegeService.js';
import { getStates, setPreferredState } from '../services/stateService.js';

const HERO_IMAGES = [
  'assets/images/lake-jk.jpg',
  'assets/images/iit-jammu.jpeg',
  'assets/images/iim-jammu.jpg',
  'assets/images/dal-lake.jpg',
  'assets/images/aiims-jammu.jpg',
  'assets/images/boat-jk.jpg'
];

const ALL_STATES_FEATURED_IDS = [
  'indian-institute-of-technology-iit-jammu',
  'indian-institute-of-technology-iit-patna',
  'indian-institute-of-technology-ism-dhanbad',
  'all-india-institute-of-medical-sciences-aiims-patna',
  'birla-institute-of-technology-bit-mesra',
  'national-institute-of-technology-nit-srinagar'
];

function startHeroSlideshow() {
  const banner = document.getElementById('hero-banner');
  if (!banner) return;
  let index = 0;

  const update = () => {
    const imgUrl = resolveAsset(HERO_IMAGES[index]);
    banner.style.backgroundImage = `linear-gradient(120deg, rgba(9, 21, 43, 0.84), rgba(23, 37, 84, 0.56)), url('${imgUrl}')`;
    index = (index + 1) % HERO_IMAGES.length;
  };

  update();
  window.setInterval(update, 5000);
}

function setupHeroSearch() {
  const form = document.getElementById('hero-search-form');
  const input = document.getElementById('hero-search-input');
  const stateSelect = document.getElementById('hero-state-select');
  if (!form || !input || !stateSelect) return;

  stateSelect.value = getState().selectedState || 'all';

  stateSelect.addEventListener('change', () => {
    setPreferredState(stateSelect.value);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    const chosenState = stateSelect.value;
    setPreferredState(chosenState);
    const params = new URLSearchParams();
    if (chosenState && chosenState !== 'all') params.set('state', chosenState);
    if (q) params.set('search', q);
    const target = resolveAsset('pages/colleges.html');
    window.location.href = params.toString() ? `${target}?${params.toString()}` : target;
  });
}

async function initHomePage() {
  mountNavbar('home');
  mountFooter();
  startHeroSlideshow();
  setupHeroSearch();

  await restoreSession();

  const eyebrowEl = document.getElementById('hero-eyebrow');
  const titleEl = document.getElementById('hero-title');
  const subtitleEl = document.getElementById('hero-subtitle');
  const heroStateSelect = document.getElementById('hero-state-select');
  const portalsGrid = document.getElementById('state-portals-grid');
  const featuredContainer = document.getElementById('featured-colleges');
  const featuredSubtitle = document.getElementById('featured-subtitle');

  try {
    const [allColleges, states] = await Promise.all([getColleges(), getStates()]);
    const byId = new Map(allColleges.map((c) => [c.id, c]));
    const stateMap = new Map(states.map((s) => [s.code, s]));

    const renderDynamicHome = () => {
      const { selectedState, bookmarks } = getState();
      if (heroStateSelect) heroStateSelect.value = selectedState;

      const activeStateObj = stateMap.get(selectedState);

      if (activeStateObj) {
        eyebrowEl.textContent = `${activeStateObj.heroTagline} · Board: ${activeStateObj.board}`;
        titleEl.textContent = activeStateObj.heroTitle;
        subtitleEl.textContent = `Discover verified ${activeStateObj.name} colleges, state counselling portals, career roadmaps, and scholarships.`;
        featuredSubtitle.textContent = `Highlighted institutions in ${activeStateObj.name}.`;
      } else {
        eyebrowEl.textContent = 'Jammu & Kashmir · Bihar · Jharkhand';
        titleEl.textContent = 'Career Connect';
        subtitleEl.textContent = 'Empowering students across J&K, Bihar, and Jharkhand with personalized career guidance, verified college directories, counselling portals, and scholarships.';
        featuredSubtitle.textContent = 'Premier central, state, and technical institutes across Jammu & Kashmir, Bihar, and Jharkhand.';
      }

      // Render state counselling portals
      const portalCards = activeStateObj
        ? activeStateObj.counsellingPortals.map((p) => ({ ...p, stateName: activeStateObj.shortName }))
        : states.map((s) => ({ ...s.counsellingPortals[0], stateName: s.shortName }));

      portalsGrid.innerHTML = portalCards
        .map(
          (portal) => `
            <article class="card card-interactive card-body" style="display:flex; flex-direction:column; gap:var(--space-2);">
              <span class="badge badge-primary" style="align-self:flex-start;">${sanitizeHTML(portal.stateName)} Official</span>
              <h3>${sanitizeHTML(portal.name)}</h3>
              <p class="muted" style="font-size:var(--text-sm);">${sanitizeHTML(portal.role)}</p>
              <a href="${sanitizeHTML(portal.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="margin-top:auto; align-self:flex-start;">Open Portal ↗</a>
            </article>
          `
        )
        .join('');

      // Render featured colleges for active state
      const targetIds = activeStateObj ? activeStateObj.featuredCollegeIds : ALL_STATES_FEATURED_IDS;
      const featured = targetIds.map((id) => byId.get(id)).filter(Boolean);
      const list = featured.length ? featured : allColleges.slice(0, 6);

      const frag = document.createDocumentFragment();
      for (const college of list) {
        frag.appendChild(
          buildCollegeCard(college, {
            isBookmarked: bookmarks.includes(college.id),
            showCompare: false
          })
        );
      }
      featuredContainer.replaceChildren(frag);
    };

    featuredContainer.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const college = byId.get(id);
      if (!college) return;

      if (btn.dataset.action === 'bookmark') {
        await toggleBookmark(id);
      } else if (btn.dataset.action === 'details') {
        openCollegeDetailModal(college);
      }
    });

    renderDynamicHome();
    subscribe(renderDynamicHome);
  } catch (err) {
    console.error(err);
    showToast('Unable to load featured data right now.', 'error');
  }
}

initHomePage();
