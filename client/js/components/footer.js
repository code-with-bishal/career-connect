import { resolveAsset } from '../core/utils.js';
import { GRADUATION_CAP_LOGO_SVG } from './navbar.js';

export function mountFooter() {
  const footer = document.getElementById('app-footer');
  if (!footer) return;

  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="brand">
            <span class="brand-mark">${GRADUATION_CAP_LOGO_SVG}</span>
            <span>Career Connect</span>
          </div>
          <p class="muted" style="margin-top: var(--space-3); max-width: 48ch; font-size: var(--text-sm);">
            Empowering students across Jammu &amp; Kashmir, Bihar, and Jharkhand with verified institutional directories, aptitude guidance, skill pathways, and government financial support.
          </p>
        </div>

        <div>
          <h3 style="font-size: var(--text-sm); text-transform: uppercase; letter-spacing: 0.05em;">Platform</h3>
          <ul class="footer-links">
            <li><a href="${resolveAsset('pages/colleges.html')}">College Directory</a></li>
            <li><a href="${resolveAsset('pages/test.html')}">Career Aptitude Test</a></li>
            <li><a href="${resolveAsset('pages/roadmap.html')}">Guidance Roadmaps</a></li>
            <li><a href="${resolveAsset('pages/scholarships.html')}">Scholarships &amp; Loans</a></li>
          </ul>
        </div>

        <div>
          <h3 style="font-size: var(--text-sm); text-transform: uppercase; letter-spacing: 0.05em;">Official Portals</h3>
          <ul class="footer-links">
            <li><a href="https://www.jkbopee.gov.in" target="_blank" rel="noopener noreferrer">JKBOPEE (J&amp;K)</a></li>
            <li><a href="https://bceceboard.bihar.gov.in" target="_blank" rel="noopener noreferrer">BCECEB (Bihar)</a></li>
            <li><a href="https://jceceb.jharkhand.gov.in" target="_blank" rel="noopener noreferrer">JCECEB (Jharkhand)</a></li>
            <li><a href="https://scholarships.gov.in/" target="_blank" rel="noopener noreferrer">National Scholarship Portal</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>&copy; 2026 Career Connect. Built for Students of J&amp;K, Bihar &amp; Jharkhand.</span>
        <span>Pure HTML5, CSS3, ES6+ &amp; Zero-Dependency Node.js</span>
      </div>
    </div>
  `;
}
