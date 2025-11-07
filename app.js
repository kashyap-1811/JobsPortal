const DATA_FILES = {
  companies: 'top_50_companies_internships_2026.json',
  timeline: 'internship_timeline_preparation_2026.json',
  portals: 'top_job_portals_india_2026.json',
};

const state = {
  allCompanies: [],
  categories: [],
  search: '',
  activeCategories: new Set(),
};

document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  hydratePage();
});

async function hydratePage() {
  try {
    const [companyData, timelineData, portalData] = await Promise.all([
      fetchJson(DATA_FILES.companies),
      fetchJson(DATA_FILES.timeline),
      fetchJson(DATA_FILES.portals),
    ]);

    renderHeroStats(companyData?.metadata, timelineData?.metadata, portalData?.metadata);
    renderOverview(companyData, timelineData, portalData);
    renderDirectory(companyData);
    renderTimeline(timelineData);
    renderJobPortals(portalData);
  } catch (error) {
    console.error('Failed to load data', error);
    showErrorToast('Unable to load datasets. Please run a local server.');
  }
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

function setupNavigation() {
  const nav = document.querySelector('.nav');
  const toggle = document.querySelector('.nav__toggle');
  const links = document.querySelectorAll('.nav__links a');

  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    nav.classList.toggle('is-open');
  });

  links.forEach((link) =>
    link.addEventListener('click', () => {
      nav.classList.remove('is-open');
    }),
  );
}

function renderHeroStats(companyMeta = {}, timelineMeta = {}, portalMeta = {}) {
  const statsContainer = document.getElementById('hero-stats');
  if (!statsContainer) return;

  const stats = [
    {
      label: 'Companies Covered',
      value: formatNumber(companyMeta.total_companies),
    },
    {
      label: 'Dataset Sources',
      value: companyMeta.data_sources?.length ? `${companyMeta.data_sources.length}+ sources` : '',
    },
    {
      label: 'Timeline Coverage',
      value: timelineMeta.title ? 'Full Year · 2026' : '',
    },
    {
      label: 'Job Portals Listed',
      value: formatNumber(portalMeta.total_portals),
    },
    {
      label: 'Last Updated',
      value: companyMeta.last_updated || timelineMeta.last_updated,
    },
  ].filter((stat) => stat.value);

  statsContainer.innerHTML = stats
    .map(
      (stat) => `
        <div class="stat-card">
          <strong>${stat.value}</strong>
          <span>${stat.label}</span>
        </div>
      `,
    )
    .join('');
}

function renderOverview(companyData = {}, timelineData = {}, portalData = {}) {
  const metadataTarget = document.getElementById('metadata-card');
  const insightsTarget = document.getElementById('insights-list');
  const timelineTarget = document.getElementById('timeline-card');

  if (metadataTarget) {
    const { metadata = {} } = companyData;
    const pills = [
      { label: 'Title', value: metadata.title },
      { label: 'Last Updated', value: metadata.last_updated },
      { label: 'Period', value: metadata.period },
      { label: 'Total Companies', value: formatNumber(metadata.total_companies) },
    ]
      .filter((item) => item.value)
      .map(
        (item) => `
          <div class="legend-pill">
            <span></span>
            <div>
              <strong>${item.label}</strong>
              <p>${item.value}</p>
            </div>
          </div>
        `,
      )
      .join('');

    metadataTarget.innerHTML = `
      <h4>Dataset Signals</h4>
      <div class="tier__legend">${pills}</div>
    `;
  }

  if (insightsTarget) {
    const insights = [
      'Curated Top 50 internship companies across India',
      'Includes stipend ranges, programs, and application windows',
      '20 verified job portals covering internships to experienced roles',
      'Paired with a month-by-month preparation timeline for 2026',
    ];
    insightsTarget.innerHTML = insights.map((i) => `<li>${i}</li>`).join('');
  }

  if (timelineTarget) {
    const peakMonths = timelineData?.peak_months?.highest_priority || [];
    timelineTarget.innerHTML = `
      <h4>Peak months to watch</h4>
      <p>${timelineData?.peak_months?.description || ''}</p>
      <div class="timeline__pills">
        ${peakMonths.map((month) => `<span class="pill">${capitalizeWords(month)}</span>`).join('')}
      </div>
      <p><strong>Strategy:</strong> ${timelineData?.peak_months?.strategy || 'Be ready ahead of peak season.'}</p>
    `;
  }
}

function renderDirectory(companyData = {}) {
  const directoryTarget = document.getElementById('company-directory');
  if (!directoryTarget) return;

  state.allCompanies = Array.isArray(companyData.companies) ? companyData.companies : [];
  state.categories = Array.from(
    new Set(state.allCompanies.map((c) => c.category).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  renderFilters();
  renderCompanyCards(state.allCompanies);
  setupSearch();
}

function renderFilters() {
  const filterTarget = document.getElementById('category-filters');
  if (!filterTarget) return;

  filterTarget.innerHTML = state.categories
    .map((category) => `<button class="chip" data-category="${category}">${category}</button>`)
    .join('');

  filterTarget.addEventListener('click', (event) => {
    const target = event.target.closest('.chip');
    if (!target) return;

    const category = target.dataset.category;
    if (state.activeCategories.has(category)) {
      state.activeCategories.delete(category);
      target.classList.remove('is-active');
    } else {
      state.activeCategories.add(category);
      target.classList.add('is-active');
    }

    applyFilters();
  });
}

function setupSearch() {
  const input = document.getElementById('search');
  const clearBtn = document.getElementById('clear-filters');
  if (!input) return;

  input.addEventListener('input', (event) => {
    state.search = event.target.value.trim().toLowerCase();
    applyFilters();
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.search = '';
      state.activeCategories.clear();
      document.getElementById('search').value = '';
      document.querySelectorAll('.chip.is-active').forEach((el) => el.classList.remove('is-active'));
      applyFilters();
    });
  }
}

function applyFilters() {
  const activeCategories = Array.from(state.activeCategories);
  const filtered = state.allCompanies.filter((c) => {
    const matchesCategory = !activeCategories.length || activeCategories.includes(c.category);
    const s = state.search;
    const matchesSearch = !s
      || (c.name || '').toLowerCase().includes(s)
      || (c.category || '').toLowerCase().includes(s)
      || (c.description || '').toLowerCase().includes(s)
      || (Array.isArray(c.locations) && c.locations.join(', ').toLowerCase().includes(s));
    return matchesCategory && matchesSearch;
  });

  renderCompanyCards(filtered);
}

function renderCompanyCards(companies) {
  const directoryTarget = document.getElementById('company-directory');
  const emptyState = document.getElementById('empty-state');
  if (!directoryTarget || !emptyState) return;

  if (!companies.length) {
    directoryTarget.innerHTML = '';
    emptyState.hidden = false;
    updateResultCount(0);
    return;
  }

  emptyState.hidden = true;
  directoryTarget.innerHTML = companies
    .map((company) => createCompanyCard(company))
    .join('');
  updateResultCount(companies.length);
}

function createCompanyCard(company) {
  const chips = [
    company.category,
    company.duration ? `Duration: ${company.duration}` : '',
    company.application_period ? `Apply: ${company.application_period}` : '',
  ].filter(Boolean);

  const locations = Array.isArray(company.locations) ? company.locations.join(', ') : '';
  const stipend = extractStipend(company.stipend);

  return `
    <article class="company-card">
      <header>
        <h4>${company.name}</h4>
        <div class="company-card__meta">
          ${locations ? `<span>${locations}</span>` : ''}
          ${stipend ? `<span>Stipend: ${stipend}</span>` : ''}
        </div>
      </header>
      ${company.description ? `<p>${company.description}</p>` : ''}
      ${company.internship_programs?.length ? `<p><strong>Programs:</strong> ${company.internship_programs.join(', ')}</p>` : ''}
      ${chips.length ? `<div class="company-card__chips">${chips
        .map((chip) => `<span class="tag">${chip}</span>`)
        .join('')}</div>` : ''}
      <footer class="company-card__footer">
        <div class="company-card__actions">
          ${company.website ? linkButton('Website', company.website) : ''}
          ${company.careers_page ? linkButton('Careers', company.careers_page) : ''}
        </div>
      </footer>
    </article>
  `;
}

function renderTimeline(timelineData = {}) {
  const gridTarget = document.getElementById('timeline-grid');
  const panelsTarget = document.getElementById('timeline-panels');
  if (!gridTarget || !panelsTarget) return;

  const order = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];

  const months = order
    .map((key) => timelineData.monthly_timeline?.[key])
    .filter(Boolean);

  gridTarget.innerHTML = months
    .map((month) => createTimelineCard(month))
    .join('');

  panelsTarget.innerHTML = createTimelinePanels(timelineData);
}

function createTimelineCard(month) {
  const companyList = (month.companies || [])
    .map((company) => renderTimelineCompany(company))
    .join('');

  const actions = (month.action_items || []).map((item) => `<li>${item}</li>`).join('');
  const focus = (month.preparation_focus || []).map((item) => `<span class="pill">${item}</span>`).join('');

  return `
    <article class="timeline-card">
      <header>
        <h4>${month.month}</h4>
        <div class="timeline-card__meta">
          ${month.importance ? `<span class="tag tag--importance">${month.importance}</span>` : ''}
          ${month.total_opportunities !== undefined ? `<span class="tag">${month.total_opportunities} opportunities</span>` : ''}
        </div>
      </header>
      <p>${month.description || ''}</p>
      ${companyList ? `<ul class="timeline-card__companies">${companyList}</ul>` : ''}
      ${actions ? `<div class="timeline-card__actions"><h5>Action items</h5><ul>${actions}</ul></div>` : ''}
      ${focus ? `<div class="timeline-card__focus">${focus}</div>` : ''}
    </article>
  `;
}

function renderTimelineCompany(company = {}) {
  const badges = [];
  if (company.program) badges.push(company.program);
  if (Array.isArray(company.programs)) badges.push(...company.programs);
  if (company.stipend) badges.push(company.stipend);
  if (company.priority) badges.push(`Priority: ${company.priority}`);

  const lines = [];
  const pushLine = (label, value) => {
    if (!value) return;
    lines.push(`<span><strong>${label}:</strong> ${value}</span>`);
  };

  pushLine('Application window', company.application_window || company.application_starts || company.registration_starts);
  pushLine('Apply by', company.apply_by || company.deadline);
  pushLine('Duration', company.duration || company.internship_period);
  pushLine('Format', company.format);
  pushLine('Target', company.target);
  pushLine('Eligibility', formatEligibility(company.eligibility));
  if (Array.isArray(company.locations)) {
    pushLine('Locations', company.locations.join(', '));
  }
  if (Array.isArray(company.process)) {
    pushLine('Process', company.process.join(' → '));
  }
  if (Array.isArray(company.benefits)) {
    pushLine('Benefits', company.benefits.join(', '));
  }
  if (company.timeline && typeof company.timeline === 'object') {
    pushLine('Timeline', formatObjectList(company.timeline));
  }

  const links = [
    company.website ? linkButton('Website', company.website) : '',
    company.apply_link ? linkButton('Apply', company.apply_link) : '',
    company.portal ? linkButton('Portal', company.portal) : '',
    company.careers_page ? linkButton('Careers', company.careers_page) : '',
  ].filter(Boolean);

  return `
    <li>
      <strong>${company.name || 'Company'}</strong>
      ${badges.length ? `<div class="timeline-card__company-badges">${badges
        .map((badge) => `<span class="pill">${badge}</span>`)
        .join('')}</div>` : ''}
      ${lines.length ? `<div class="timeline-card__company-meta">${lines.join('')}</div>` : ''}
      ${links.length ? `<div class="timeline-card__company-links">${links.join('')}</div>` : ''}
    </li>
  `;
}

function createTimelinePanels(data) {
  const panels = [];

  const prep = data.comprehensive_preparation_guide || {};
  const critical = prep.critical_requirements?.before_applying || {};
  const strategy = prep.application_strategy;
  const interviews = prep.interview_preparation;
  const resources = prep.resources;

  const prepBlocks = [
    renderPrepBlock('Resume', critical.resume),
    renderPrepBlock('Projects', critical.projects),
    renderPrepBlock('DSA Preparation', critical.dsa_preparation),
    renderPrepBlock('Fundamentals', critical.technical_fundamentals),
    renderPrepBlock('Soft Skills', critical.soft_skills),
    renderPrepBlock('Online Presence', critical.online_presence),
  ].filter(Boolean);

  if (prepBlocks.length) {
    panels.push(`
      <article class="timeline-panel">
        <h4>Preparation essentials</h4>
        <div class="timeline-panel__grid">
          ${prepBlocks.join('')}
        </div>
      </article>
    `);
  }

  if (strategy) {
    panels.push(`
      <article class="timeline-panel">
        <h4>Application strategy</h4>
        <ul>
          ${renderKeyValueList(strategy.timing)}
          ${renderKeyValueList(strategy.quantity)}
          ${renderKeyValueList(strategy.referrals)}
          ${renderKeyValueList(strategy.follow_up)}
          ${renderKeyValueList(strategy.platform_restrictions)}
        </ul>
      </article>
    `);
  }

  const interviewBlocks = [
    renderInterviewBlock('Coding rounds', interviews?.coding_rounds),
    renderInterviewBlock('Technical rounds', interviews?.technical_rounds),
    renderInterviewBlock('Behavioral', interviews?.behavioral_rounds),
    renderInterviewBlock('System design', interviews?.system_design),
  ].filter(Boolean);

  if (interviewBlocks.length) {
    panels.push(`
      <article class="timeline-panel">
        <h4>Interview preparation</h4>
        <div class="timeline-panel__split">
          ${interviewBlocks.join('')}
        </div>
      </article>
    `);
  }

  const resourceBlocks = [
    renderResourceList('Coding practice', resources?.coding_practice),
    renderResourceList('Interview prep', resources?.interview_prep),
    renderResourceList('Learning platforms', resources?.learning_platforms),
  ].filter(Boolean);

  if (resourceBlocks.length) {
    panels.push(`
      <article class="timeline-panel">
        <h4>Go-to resources</h4>
        <div class="timeline-panel__grid">
          ${resourceBlocks.join('')}
        </div>
      </article>
    `);
  }

  if (Array.isArray(data.success_tips) && data.success_tips.length) {
    panels.push(`
      <article class="timeline-panel">
        <h4>Success tips</h4>
        <ul class="timeline-panel__bullets">
          ${data.success_tips.map((tip) => `<li>${tip}</li>`).join('')}
        </ul>
      </article>
    `);
  }

  if (Array.isArray(data.common_mistakes_to_avoid) && data.common_mistakes_to_avoid.length) {
    panels.push(`
      <article class="timeline-panel">
        <h4>Common mistakes to avoid</h4>
        <ul class="timeline-panel__bullets timeline-panel__bullets--alert">
          ${data.common_mistakes_to_avoid.map((tip) => `<li>${tip}</li>`).join('')}
        </ul>
      </article>
    `);
  }

  return panels.join('');
}

function renderPrepBlock(title, data) {
  if (!data) return '';

  const segments = [];
  const handled = new Set();

  if (typeof data.format === 'string') {
    segments.push(`<p><strong>Format:</strong> ${data.format}</p>`);
    handled.add('format');
  }
  if (typeof data.minimum_required === 'string') {
    segments.push(`<p><strong>Minimum:</strong> ${data.minimum_required}</p>`);
    handled.add('minimum_required');
  }
  if (typeof data.platform === 'string') {
    segments.push(`<p><strong>Platform:</strong> ${data.platform}</p>`);
    handled.add('platform');
  }
  if (typeof data.problems_required === 'string') {
    segments.push(`<p><strong>Target:</strong> ${data.problems_required}</p>`);
    handled.add('problems_required');
  }
  if (data.mock_interviews) {
    segments.push(`<p><strong>Mock interviews:</strong> ${data.mock_interviews}</p>`);
    handled.add('mock_interviews');
  }
  if (data.time_allocation) {
    segments.push(`<p><strong>Time allocation:</strong> ${data.time_allocation}</p>`);
    handled.add('time_allocation');
  }

  if (Array.isArray(data.sections)) {
    segments.push(`<strong>Sections</strong><ul>${data.sections.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('sections');
  }
  if (Array.isArray(data.tips)) {
    segments.push(`<strong>Tips</strong><ul>${data.tips.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('tips');
  }
  if (Array.isArray(data.tools)) {
    segments.push(`<strong>Tools</strong><ul>${data.tools.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('tools');
  }
  if (Array.isArray(data.must_have)) {
    segments.push(`<strong>Must have</strong><ul>${data.must_have.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('must_have');
  }
  if (Array.isArray(data.project_ideas)) {
    segments.push(`<strong>Ideas</strong><ul>${data.project_ideas.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('project_ideas');
  }
  if (Array.isArray(data.requirements)) {
    segments.push(`<ul>${data.requirements.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('requirements');
  }
  if (Array.isArray(data.topics)) {
    segments.push(`<strong>Topics</strong><div class="timeline__pills">${data.topics
      .map((item) => `<span class="pill">${item}</span>`)
      .join('')}</div>`);
    handled.add('topics');
  }
  if (Array.isArray(data.must_know)) {
    segments.push(`<strong>Must know</strong><div class="timeline__pills">${data.must_know
      .map((item) => `<span class="pill">${item}</span>`)
      .join('')}</div>`);
    handled.add('must_know');
  }

  if (data.github?.requirements) {
    segments.push(`<strong>GitHub</strong><ul>${data.github.requirements.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('github');
  }

  if (data.linkedin?.requirements) {
    segments.push(`<strong>LinkedIn</strong><ul>${data.linkedin.requirements.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    handled.add('linkedin');
  }

  const stringEntries = Object.entries(data)
    .filter(([key, value]) => typeof value === 'string' && !handled.has(key))
    .map(([key, value]) => `<li><strong>${startCase(key)}:</strong> ${value}</li>`);

  if (stringEntries.length) {
    segments.push(`<ul>${stringEntries.join('')}</ul>`);
  }

  const objectEntries = Object.entries(data)
    .filter(([key, value]) => typeof value === 'object' && !handled.has(key) && !Array.isArray(value))
    .map(([key, value]) => `<li><strong>${startCase(key)}:</strong> ${formatObjectList(value)}</li>`);

  if (objectEntries.length) {
    segments.push(`<ul>${objectEntries.join('')}</ul>`);
  }

  if (!segments.length) return '';

  return `
    <div class="timeline-panel__block">
      <h5>${title}</h5>
      ${segments.join('')}
    </div>
  `;
}

function renderKeyValueList(section) {
  if (!section) return '';
  return Object.entries(section)
    .map(([key, value]) => `<li><strong>${startCase(key)}:</strong> ${value}</li>`)
    .join('');
}

function renderInterviewBlock(title, section) {
  if (!section) return '';

  const pieces = [];

  if (section.duration) {
    pieces.push(`<p><strong>Duration:</strong> ${section.duration}</p>`);
  }
  if (section.problems) {
    pieces.push(`<p><strong>Problems:</strong> ${section.problems}</p>`);
  }
  if (Array.isArray(section.tips)) {
    pieces.push(`<strong>Tips</strong><ul>${section.tips.map((tip) => `<li>${tip}</li>`).join('')}</ul>`);
  }
  if (Array.isArray(section.topics)) {
    pieces.push(`<strong>Focus areas</strong><div class="timeline__pills">${section.topics
      .map((topic) => `<span class="pill">${topic}</span>`)
      .join('')}</div>`);
  }

  if (!pieces.length) return '';

  return `
    <div class="timeline-panel__block">
      <h5>${title}</h5>
      ${pieces.join('')}
    </div>
  `;
}

function renderResourceList(title, list) {
  if (!Array.isArray(list) || !list.length) return '';
  return `
    <div class="timeline-panel__block">
      <h5>${title}</h5>
      <ul>
        ${list
          .map((item) => `<li>${item.url ? `<a href="${item.url}" target="_blank" rel="noopener">${item.name}</a>` : item.name}${item.focus ? ` · ${item.focus}` : ''}</li>`)
          .join('')}
      </ul>
    </div>
  `;
}

function renderJobPortals(data = {}) {
  const gridTarget = document.getElementById('portal-grid');
  const tipsTarget = document.getElementById('portal-tips');
  const quickGuideTarget = document.getElementById('portal-quick-guide');
  if (!gridTarget) return;

  const portals = Array.isArray(data.portals) ? data.portals : [];
  const sorted = portals.sort((a, b) => a.name.localeCompare(b.name));
  gridTarget.innerHTML = sorted.map((portal) => createPortalCard(portal)).join('');

  if (quickGuideTarget) {
    const metadata = data.metadata || {};
    const categories = metadata.categories || [];
    quickGuideTarget.innerHTML = `
      <h4>How to use these platforms</h4>
      <p><strong>Total portals:</strong> ${formatNumber(metadata.total_portals)}</p>
      ${categories.length ? `<div class="timeline__pills">${categories
        .map((category) => `<span class="pill">${category}</span>`)
        .join('')}</div>` : ''}
      ${renderPortalGuide(data.quick_guide)}
    `;
  }

  if (tipsTarget) {
    const tips = Array.isArray(data.tips) ? data.tips : [];
    tipsTarget.innerHTML = tips.length
      ? `
        <h4>Tips to maximise portals</h4>
        <ul class="timeline-panel__bullets">
          ${tips.map((tip) => `<li>${tip}</li>`).join('')}
        </ul>
      `
      : '';
  }
}

function createPortalCard(portal) {
  const tags = [portal.category, portal.trust_score ? `Trust: ${portal.trust_score}` : '', portal.rating ? `Rating: ${portal.rating}` : '']
    .filter(Boolean)
    .map((tag) => `<span class="pill pill--soft">${tag}</span>`) || [];

  const keyFeatures = Array.isArray(portal.key_features)
    ? portal.key_features.slice(0, 4).map((feature) => `<li>${feature}</li>`).join('')
    : '';

  return `
    <article class="portal-card">
      <header>
        <h4>${portal.name}</h4>
        <div class="portal-card__meta">
          ${portal.description ? `<span>${portal.description}</span>` : ''}
          ${portal.best_for ? `<span><strong>Best for:</strong> ${portal.best_for}</span>` : ''}
          ${portal.monthly_users ? `<span><strong>Monthly users:</strong> ${portal.monthly_users}</span>` : ''}
          ${portal.total_listings ? `<span><strong>Listings:</strong> ${portal.total_listings}</span>` : ''}
          ${portal.pricing ? `<span><strong>Pricing:</strong> ${portal.pricing}</span>` : ''}
        </div>
      </header>
      ${tags.length ? `<div class="portal-card__tags">${tags.join('')}</div>` : ''}
      ${portal.specialization ? `<p class="portal-card__note">${portal.specialization}</p>` : ''}
      ${keyFeatures ? `<div class="portal-card__features"><strong>Key features</strong><ul>${keyFeatures}</ul></div>` : ''}
      <footer class="portal-card__footer">
        ${portal.trust_score ? `<span class="portal-card__trust">${portal.trust_score} trust score</span>` : ''}
        ${portal.url ? linkButton('Visit', portal.url) : ''}
      </footer>
    </article>
  `;
}

function renderPortalGuide(guide) {
  if (!guide) return '';
  const sections = Object.entries(guide)
    .map(([title, list]) => {
      if (!Array.isArray(list) || !list.length) return '';
      return `
        <div class="portal-guide__block">
          <strong>${startCase(title.replace(/best_for_/i, 'Best for '))}</strong>
          <ul>
            ${list.map((item) => `<li>${item}</li>`).join('')}
          </ul>
        </div>
      `;
    })
    .filter(Boolean)
    .join('');

  return `
    <div class="portal-guide">
      ${sections}
    </div>
  `;
}

function updateResultCount(count) {
  const el = document.getElementById('result-count');
  if (el) el.textContent = `${count} result${count === 1 ? '' : 's'}`;
}

function linkButton(label, url) {
  return `
    <a class="link-button" href="${url}" target="_blank" rel="noopener">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.7" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5H19.5V10.5" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 4.5L12 12" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 6.75H5.25C4.42157 6.75 3.75 7.42157 3.75 8.25V18.75C3.75 19.5784 4.42157 20.25 5.25 20.25H15.75C16.5784 20.25 17.25 19.5784 17.25 18.75V15.75" />
      </svg>
      ${label}
    </a>
  `;
}

function extractStipend(stipend) {
  if (!stipend) return '';
  if (typeof stipend === 'string') return stipend;
  if (typeof stipend === 'number') return `₹${formatNumber(stipend)}`;
  if (typeof stipend === 'object') {
    if ('min' in stipend && 'max' in stipend) {
      return `₹${formatNumber(stipend.min)} - ₹${formatNumber(stipend.max)}${stipend.period ? `/${stipend.period}` : ''}`;
    }
  }
  return '';
}

function formatNumber(value) {
  if (value === undefined || value === null || value === '') return '';
  const number = Number(value.toString().replace(/[^\d.-]/g, ''));
  if (Number.isNaN(number)) return value;
  return new Intl.NumberFormat('en-IN').format(number);
}

function capitalizeWords(text = '') {
  return text.replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function startCase(text = '') {
  return text
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function formatObjectList(obj) {
  if (!obj || typeof obj !== 'object') return '';
  return Object.entries(obj)
    .map(([key, value]) => `${startCase(key)}: ${value}`)
    .join(' · ');
}

function formatEligibility(eligibility) {
  if (!eligibility) return '';
  if (typeof eligibility === 'string') return eligibility;
  if (Array.isArray(eligibility)) return eligibility.join(', ');
  if (typeof eligibility === 'object') {
    return Object.entries(eligibility)
      .map(([key, value]) => `${startCase(key)}: ${value}`)
      .join(' · ');
  }
  return '';
}

function showErrorToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('is-visible');
  setTimeout(() => toast.classList.remove('is-visible'), 5000);
}

const toastStyle = document.createElement('style');
toastStyle.textContent = `
  .toast {
    position: fixed;
    inset: auto 1.5rem 1.5rem auto;
    background: rgba(255, 77, 106, 0.92);
    color: #fff;
    padding: 0.9rem 1.4rem;
    border-radius: 0.9rem;
    box-shadow: 0 18px 40px rgba(255, 77, 106, 0.35);
    opacity: 0;
    transform: translateY(12px);
    transition: opacity 240ms ease, transform 240ms ease;
    font-weight: 600;
    pointer-events: none;
    z-index: 9999;
  }
  .toast.is-visible {
    opacity: 1;
    transform: translateY(0);
  }
`;
document.head.appendChild(toastStyle);

