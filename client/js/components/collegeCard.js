import { resolveAsset, sanitizeHTML } from '../core/utils.js';

/**
 * Build a sanitized college card element for batch DOM rendering.
 * @param {object} college
 * @param {{ isBookmarked?: boolean, isCompared?: boolean, showCompare?: boolean }} [options]
 * @returns {HTMLElement}
 */
export function buildCollegeCard(college, { isBookmarked = false, isCompared = false, showCompare = true } = {}) {
  const card = document.createElement('article');
  card.className = 'card card-interactive college-card';
  card.dataset.collegeId = college.id;

  const coursesPreview = college.courses.slice(0, 3).map(sanitizeHTML).join(', ');
  const extraCourses = college.courses.length > 3 ? ` +${college.courses.length - 3}` : '';
  const streamsMarkup = college.streams
    .slice(0, 2)
    .map((stream) => `<span class="badge badge-primary">${sanitizeHTML(stream)}</span>`)
    .join('');

  const imgSrc = resolveAsset(college.image || 'assets/images/lake-jk.jpg');

  card.innerHTML = `
    <div class="college-media">
      <img src="${sanitizeHTML(imgSrc)}" alt="${sanitizeHTML(college.name)}" loading="lazy">
      <span class="badge badge-accent college-type-chip">${sanitizeHTML(college.type)}</span>
      <button type="button" class="college-bookmark-btn" data-action="bookmark" data-id="${sanitizeHTML(college.id)}" aria-pressed="${isBookmarked}" aria-label="${isBookmarked ? 'Remove bookmark' : 'Bookmark'} ${sanitizeHTML(college.shortName)}">
        ${isBookmarked ? '★' : '☆'}
      </button>
    </div>
    <div class="college-card-body">
      <h3 class="college-title">${sanitizeHTML(college.name)}</h3>
      <div class="college-meta">
        <span class="badge">📍 ${sanitizeHTML(college.city)}, ${sanitizeHTML(college.state)}</span>
        ${college.hostelAvailable ? '<span class="badge badge-success">Hostel</span>' : ''}
        ${streamsMarkup}
      </div>
      <p class="college-courses"><strong>Courses:</strong> ${coursesPreview}${extraCourses}</p>
      <p class="muted" style="font-size: var(--text-xs);"><strong>Fees:</strong> ${sanitizeHTML(college.annualFees)}</p>
      <div class="college-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="details" data-id="${sanitizeHTML(college.id)}">View Details</button>
        <a href="${sanitizeHTML(college.website)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Website ↗</a>
        ${showCompare ? `
          <button type="button" class="btn ${isCompared ? 'btn-accent' : 'btn-outline'} btn-sm" data-action="compare" data-id="${sanitizeHTML(college.id)}">
            ${isCompared ? '✓ Comparing' : '+ Compare'}
          </button>
        ` : ''}
      </div>
    </div>
  `;

  return card;
}
