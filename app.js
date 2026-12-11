/**
 * EDULINKERS — Main Frontend Application Controller
 * Handles routing, authentication, Student/Company/Faculty dashboards,
 * skill matching UI, application validation, and live notifications.
 */
(function () {
  const { loadState, saveState, resetState, isoDateOffset } = window.EduData;
  const {
    evaluateSkillMatch,
    matchOpportunitiesForStudent,
    validateApplicationSubmission,
    isDeadlineOpen
  } = window.EduMatcher;

  let state = loadState();

  const uiState = {
    activeTab: null, // Determined dynamically per role
    filters: {
      query: '',
      type: 'all',
      location: 'all',
      company: 'all',
      onlyMatched: false,
      onlyOpen: false,
      onlyEndorsed: false
    },
    companyAppFilterOpp: 'all',
    companyAppFilterStatus: 'all',
    authMode: 'login',
    authRole: 'student',
    selectedOppId: null
  };

  const DEMO_CREDENTIALS = {
    student: { email: 'kabilan@student.edu', pass: 'Edu@2026' },
    company: { email: 'hr@zoholabs.in', pass: 'Edu@2026' },
    faculty: { email: 'faculty@college.edu', pass: 'Edu@2026' }
  };

  const POPULAR_SKILLS = [
    'HTML', 'CSS', 'JavaScript', 'Python', 'Flask', 'MySQL',
    'React', 'Node.js', 'REST APIs', 'Java', 'Git', 'Docker', 'Figma', 'Testing'
  ];

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCurrentUser() {
    if (!state.currentUserId) return null;
    return state.users.find((u) => u.id === state.currentUserId) || null;
  }

  function getDefaultTabForRole(role) {
    if (role === 'student') return 'explore';
    if (role === 'company') return 'listings';
    if (role === 'faculty') return 'overview';
    return 'home';
  }

  function persist() {
    saveState(state);
  }

  function pushNotification(userId, title, body) {
    state.notifications.unshift({
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      title,
      body,
      time: 'Just now',
      read: false
    });
  }

  function showToast(message, type = 'info') {
    const stack = document.getElementById('toast-stack');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
  }

  function getInitials(name) {
    const parts = String(name || 'U').trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'U';
  }

  function getOpportunityAvailability(opp) {
    if (opp.status !== 'active') {
      return { open: false, label: 'Closed', badgeClass: 'badge-closed' };
    }
    if (!isDeadlineOpen(opp.deadline)) {
      return { open: false, label: 'Deadline Passed', badgeClass: 'badge-expired' };
    }
    return { open: true, label: 'Active', badgeClass: 'badge-open' };
  }

  function getMatchBadgeClass(score) {
    if (score >= 70) return 'match-high';
    if (score >= 35) return 'match-mid';
    return 'match-low';
  }

  function getStatusClass(status) {
    return 'status-' + String(status || 'applied').toLowerCase().replace(/\s+/g, '-');
  }

  /* ------------------------------------------------------------------------
     Form Validation Helpers (Name, Email / Gmail, Password, Skills, URL)
     ------------------------------------------------------------------------ */
  const EMAIL_REGEX =
    /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  const GMAIL_TYPO_DOMAINS = new Set([
    'gamil.com',
    'gmial.com',
    'gnail.com',
    'gmai.com',
    'gmal.com',
    'gmail.con',
    'gmail.co',
    'gmail.cm',
    'gmail.om'
  ]);

  function clearFieldError(inputEl) {
    if (!inputEl) return;
    inputEl.classList.remove('is-invalid');
    inputEl.removeAttribute('aria-invalid');
    const container = inputEl.closest('.form-group') || inputEl.parentElement;
    container?.querySelectorAll('.field-error').forEach((el) => el.remove());
  }

  function clearFormErrors(formEl, summaryBoxId) {
    if (!formEl) return;
    formEl.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
      el.removeAttribute('aria-invalid');
    });
    formEl.querySelectorAll('.field-error').forEach((el) => el.remove());
    if (summaryBoxId) {
      const box = document.getElementById(summaryBoxId);
      if (box) box.hidden = true;
    }
  }

  function setFieldError(inputId, message) {
    const inputEl = document.getElementById(inputId);
    if (!inputEl) return;
    clearFieldError(inputEl);
    inputEl.classList.add('is-invalid');
    inputEl.setAttribute('aria-invalid', 'true');
    const err = document.createElement('span');
    err.className = 'field-error';
    err.textContent = message;
    const wrapper =
      inputEl.closest('.input-icon-wrap') ||
      inputEl.closest('.password-wrap') ||
      inputEl;
    wrapper.insertAdjacentElement('afterend', err);
  }

  function bindAutoClearErrors(formEl, summaryBoxId) {
    if (!formEl) return;
    const handler = (e) => {
      if (e.target.matches('input, textarea, select')) {
        clearFieldError(e.target);
        if (summaryBoxId) {
          const box = document.getElementById(summaryBoxId);
          if (box) box.hidden = true;
        }
      }
    };
    formEl.addEventListener('input', handler);
    formEl.addEventListener('change', handler);
  }

  function validateEmailInput(rawEmail) {
    const email = String(rawEmail || '').trim().toLowerCase();
    if (!email) {
      return { valid: false, message: 'Email address is required (e.g. name@gmail.com).' };
    }
    if (/\s/.test(email)) {
      return { valid: false, message: 'Email address cannot contain spaces.' };
    }
    if (!EMAIL_REGEX.test(email)) {
      return {
        valid: false,
        message: 'Enter a valid email address with a domain (e.g. yourname@gmail.com).'
      };
    }
    const domain = email.split('@')[1];
    if (GMAIL_TYPO_DOMAINS.has(domain)) {
      return {
        valid: false,
        message: `Did you mean "${email.split('@')[0]}@gmail.com"? Please fix the Gmail domain.`
      };
    }
    return { valid: true, value: email };
  }

  function validateNameInput(rawName, role = 'student') {
    const clean = String(rawName || '').trim().replace(/\s+/g, ' ');
    if (!clean) {
      return {
        valid: false,
        message:
          role === 'company' ? 'Company / organization name is required.' : 'Full name is required.'
      };
    }
    if (clean.length < 2 || clean.length > (role === 'company' ? 80 : 60)) {
      return {
        valid: false,
        message:
          role === 'company'
            ? 'Company name must be between 2 and 80 characters.'
            : 'Full name must be between 2 and 60 characters.'
      };
    }
    if (role === 'company') {
      if (!/^(?=.*[A-Za-z].*[A-Za-z])[A-Za-z0-9][A-Za-z0-9\s.&'()/-]{1,79}$/.test(clean)) {
        return {
          valid: false,
          message: 'Company name must contain letters and only valid punctuation.'
        };
      }
    } else if (!/^[A-Za-z][A-Za-z\s.'-]{1,59}$/.test(clean) || (clean.match(/[A-Za-z]/g) || []).length < 2) {
      return {
        valid: false,
        message: 'Name must use letters only (spaces, dots, hyphens allowed; no numbers or symbols).'
      };
    }
    return { valid: true, value: clean };
  }

  function evaluatePasswordStrength(rawPass) {
    const pass = String(rawPass || '');
    const rules = {
      length: pass.length >= 8 && pass.length <= 64,
      upper: /[A-Z]/.test(pass),
      lower: /[a-z]/.test(pass),
      number: /[0-9]/.test(pass),
      special: /[^A-Za-z0-9\s]/.test(pass)
    };
    const metCount = Object.values(rules).filter(Boolean).length;
    return { rules, metCount };
  }

  function updatePasswordStrengthUI(rawPass) {
    const box = document.getElementById('password-strength-box');
    const fill = document.getElementById('strength-fill');
    const label = document.getElementById('strength-label');
    if (!box || !fill || !label) return;

    const { rules, metCount } = evaluatePasswordStrength(rawPass);
    document.querySelectorAll('#strength-rules li[data-rule]').forEach((li) => {
      li.classList.toggle('met', Boolean(rules[li.dataset.rule]));
    });

    fill.className = 'strength-fill';
    label.className = 'strength-label';

    if (!rawPass) {
      label.textContent = 'Too weak';
      return;
    }

    let level = 1;
    let text = 'Weak';
    if (metCount === 5) {
      level = 4;
      text = 'Strong';
    } else if (metCount >= 4) {
      level = 3;
      text = 'Good';
    } else if (metCount >= 2) {
      level = 2;
      text = 'Fair';
    }
    fill.classList.add(`level-${level}`);
    label.classList.add(`level-${level}`);
    label.textContent = text;
  }

  function validatePasswordInput(rawPass) {
    const pass = String(rawPass || '');
    if (!pass) {
      return { valid: false, message: 'Password is required.' };
    }
    if (/\s/.test(pass)) {
      return { valid: false, message: 'Password cannot contain spaces.' };
    }
    if (pass.length < 8 || pass.length > 64) {
      return { valid: false, message: 'Password must be 8 to 64 characters long.' };
    }
    const { rules } = evaluatePasswordStrength(pass);
    const missing = [];
    if (!rules.upper) missing.push('1 uppercase letter (A-Z)');
    if (!rules.lower) missing.push('1 lowercase letter (a-z)');
    if (!rules.number) missing.push('1 number (0-9)');
    if (!rules.special) missing.push('1 special symbol (e.g. @ # $ !)');
    if (missing.length > 0) {
      return {
        valid: false,
        message: `Strong password required: add ${missing.join(', ')}.`
      };
    }
    return { valid: true, value: pass };
  }

  function validateTextField(rawVal, label, { required = true, min = 2, max = 120, mustHaveLetter = true } = {}) {
    const val = String(rawVal || '').trim().replace(/\s+/g, ' ');
    if (!val) {
      return required ? { valid: false, message: `${label} is required.` } : { valid: true, value: '' };
    }
    if (val.length < min || val.length > max) {
      return { valid: false, message: `${label} must be between ${min} and ${max} characters.` };
    }
    if (mustHaveLetter && !/[A-Za-z]/.test(val)) {
      return { valid: false, message: `${label} must include letters.` };
    }
    return { valid: true, value: val };
  }

  function validateOptionalUrl(rawUrl, label = 'Website') {
    const val = String(rawUrl || '').trim();
    if (!val) return { valid: true, value: '' };
    if (/\s/.test(val) || !/^(https?:\/\/)?[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[^\s]*)?$/.test(val)) {
      return {
        valid: false,
        message: `Enter a valid ${label.toLowerCase()} (e.g. github.com/username or https://example.com).`
      };
    }
    return { valid: true, value: val };
  }

  function parseAndValidateSkills(rawSkills, { required = false } = {}) {
    const parts = String(rawSkills || '')
      .split(',')
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean);

    const seen = new Set();
    const skills = [];
    for (const sk of parts) {
      if (sk.length > 35 || !/[A-Za-z0-9]/.test(sk) || !/^[A-Za-z0-9+#.\s/_-]+$/.test(sk)) {
        return {
          valid: false,
          message: `Invalid skill "${sk}". Use 1–35 letters/numbers (e.g. HTML, C++, Node.js).`
        };
      }
      const key = sk.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        skills.push(sk);
      }
    }

    if (required && skills.length === 0) {
      return {
        valid: false,
        message: 'Please enter or select at least one skill (e.g. HTML, Python).'
      };
    }
    return { valid: true, value: skills };
  }

  function showLoginView() {
    document.body.classList.add('login-page');
    document.getElementById('login-view').hidden = false;
    document.getElementById('portal-view').hidden = true;
    syncAuthUI();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function showPortalView() {
    document.body.classList.remove('login-page');
    document.getElementById('login-view').hidden = true;
    document.getElementById('portal-view').hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ------------------------------------------------------------------------
     Render Navbar
     ------------------------------------------------------------------------ */
  function renderNavbar() {
    const user = getCurrentUser();
    const navLinks = document.getElementById('nav-links');
    const navActions = document.getElementById('nav-actions');

    if (!user) {
      navLinks.innerHTML = '';
      navActions.innerHTML = '';
      return;
    }

    if (!uiState.activeTab) {
      uiState.activeTab = getDefaultTabForRole(user.role);
    }

    let tabs = [];
    if (user.role === 'student') {
      const appCount = state.applications.filter((a) => a.studentId === user.id).length;
      const openOppsCount = state.opportunities.filter((o) => getOpportunityAvailability(o).open).length;
      const companyCount = state.users.filter((u) => u.role === 'company').length;
      tabs = [
        { id: 'explore', label: 'Opportunities', count: openOppsCount },
        { id: 'companies', label: 'Companies', count: companyCount },
        { id: 'applications', label: 'Applications', count: appCount },
        { id: 'profile', label: 'Profile', count: (user.skills || []).length }
      ];
    } else if (user.role === 'company') {
      const myOpps = state.opportunities.filter((o) => o.companyId === user.id);
      const myOppIds = new Set(myOpps.map((o) => o.id));
      const applicantCount = state.applications.filter((a) => myOppIds.has(a.opportunityId)).length;
      tabs = [
        { id: 'listings', label: 'My Postings', count: myOpps.length },
        { id: 'candidates', label: 'Applicants', count: applicantCount },
        { id: 'company-profile', label: 'Company Profile' }
      ];
    } else {
      tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'directory', label: 'Opportunities', count: state.opportunities.length },
        { id: 'activity', label: 'Student Activity', count: state.applications.length }
      ];
    }

    navLinks.innerHTML = tabs
      .map(
        (t) => `
        <button type="button" class="nav-tab ${uiState.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
          ${escapeHtml(t.label)}
          ${typeof t.count === 'number' ? `<span class="nav-count">${t.count}</span>` : ''}
        </button>`
      )
      .join('');

    navLinks.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.activeTab = btn.dataset.tab;
        renderApp();
      });
    });

    const unreadCount = state.notifications.filter((n) => n.userId === user.id && !n.read).length;

    navActions.innerHTML = `
      <button type="button" class="icon-btn" id="btn-open-notif" aria-label="Open notifications">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        ${unreadCount > 0 ? `<span class="notif-dot">${unreadCount}</span>` : ''}
      </button>
      <div class="user-chip">
        <span class="user-avatar">${escapeHtml(getInitials(user.name))}</span>
        <span>${escapeHtml(user.name)}</span>
        <span class="role-badge ${escapeHtml(user.role)}">${escapeHtml(user.role)}</span>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="btn-logout">Sign Out</button>
    `;

    document.getElementById('btn-open-notif').addEventListener('click', openNotificationsDrawer);
    document.getElementById('btn-logout').addEventListener('click', () => {
      state.currentUserId = null;
      uiState.activeTab = null;
      persist();
      document.getElementById('auth-form')?.reset();
      showToast('Signed out of EDULINKERS.');
      renderApp();
    });
  }

  /* ------------------------------------------------------------------------
     Opportunity Card Renderer
     ------------------------------------------------------------------------ */
  function renderOpportunityCard(opp, studentUser) {
    const avail = getOpportunityAvailability(opp);
    const match = studentUser
      ? evaluateSkillMatch(studentUser.skills, opp.requiredSkills)
      : null;

    const existingApp = studentUser
      ? state.applications.find((a) => a.opportunityId === opp.id && a.studentId === studentUser.id)
      : null;

    const skillsHtml = opp.requiredSkills
      .map((skill) => {
        if (!match) {
          return `<span class="skill-chip">${escapeHtml(skill)}</span>`;
        }
        const isMatched = match.matchedSkills.includes(skill);
        return `<span class="skill-chip ${isMatched ? 'matched' : 'missing'}">${isMatched ? '✓ ' : ''}${escapeHtml(skill)}</span>`;
      })
      .join('');

    return `
      <article class="opp-card ${!avail.open ? 'is-unavailable' : ''}">
        <div>
          <div class="opp-card-top">
            <div class="opp-meta-badges">
              <span class="badge badge-type">${escapeHtml(opp.type)}</span>
              <span class="badge ${avail.badgeClass}">${escapeHtml(avail.label)}</span>
              ${opp.endorsedByFaculty ? '<span class="badge badge-endorsed">★ Faculty Endorsed</span>' : ''}
              ${existingApp ? `<span class="badge badge-applied">${escapeHtml(existingApp.status)}</span>` : ''}
            </div>
            ${
              match
                ? `<span class="match-pill ${getMatchBadgeClass(match.matchScore)}" title="${match.matchedSkills.length} of ${opp.requiredSkills.length} skills matched">${match.matchScore}% Match</span>`
                : ''
            }
          </div>

          <h3 class="opp-title">${escapeHtml(opp.title)}</h3>
          <div class="opp-company">${escapeHtml(opp.companyName)} · ${escapeHtml(opp.location)}</div>

          <div class="opp-details-row" style="margin-top: 8px;">
            <span>${escapeHtml(opp.compensation || 'Unpaid / Credit')}</span>
          </div>

          <p class="opp-desc" style="margin-top: 10px;">${escapeHtml(opp.description)}</p>

          <div class="skill-chip-list" style="margin-top: 12px;">
            ${skillsHtml}
          </div>
        </div>

        <div class="opp-card-footer">
          <span class="deadline-text ${!isDeadlineOpen(opp.deadline) ? 'overdue' : ''}">
            Deadline: ${escapeHtml(opp.deadline)}
          </span>
          <button type="button" class="btn ${existingApp ? 'btn-secondary' : 'btn-primary'} btn-sm" data-view-opp="${escapeHtml(opp.id)}">
            ${existingApp ? 'View Status' : 'View & Apply'}
          </button>
        </div>
      </article>
    `;
  }

  function bindOpportunityCardEvents() {
    document.querySelectorAll('[data-view-opp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openOpportunityDetailModal(btn.dataset.viewOpp);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Student Dashboard Views
     ------------------------------------------------------------------------ */
  function renderStudentDashboard(user) {
    if (uiState.activeTab === 'companies') {
      return renderStudentCompaniesTab(user);
    }
    if (uiState.activeTab === 'applications') {
      return renderStudentApplicationsTab(user);
    }
    if (uiState.activeTab === 'profile') {
      return renderStudentProfileTab(user);
    }
    return renderStudentExploreTab(user);
  }

  function renderStudentExploreTab(user) {
    const matchedResults = matchOpportunitiesForStudent(user.skills || [], state.opportunities);
    const locations = [...new Set(state.opportunities.map((o) => o.location))].sort();
    const companies = [...new Set(state.opportunities.map((o) => o.companyName))].sort();
    const q = uiState.filters.query.trim().toLowerCase();

    const filtered = matchedResults
      .filter(({ opportunity, isMatch }) => {
        if (uiState.filters.type !== 'all' && opportunity.type !== uiState.filters.type) return false;
        if (uiState.filters.location !== 'all' && opportunity.location !== uiState.filters.location) return false;
        if (uiState.filters.company !== 'all' && opportunity.companyName !== uiState.filters.company) return false;
        if (uiState.filters.onlyMatched && !isMatch) return false;
        if (uiState.filters.onlyEndorsed && !opportunity.endorsedByFaculty) return false;
        if (uiState.filters.onlyOpen) {
          const avail = getOpportunityAvailability(opportunity);
          if (!avail.open) return false;
        }
        if (q) {
          const haystack = [
            opportunity.title,
            opportunity.companyName,
            opportunity.location,
            opportunity.type,
            ...opportunity.requiredSkills
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aOpen = getOpportunityAvailability(a.opportunity).open ? 1 : 0;
        const bOpen = getOpportunityAvailability(b.opportunity).open ? 1 : 0;
        if (aOpen !== bOpen) return bOpen - aOpen;
        return b.matchScore - a.matchScore;
      });

    const totalOpen = state.opportunities.filter((o) => getOpportunityAvailability(o).open).length;
    const totalMatchedOpen = matchedResults.filter(
      (r) => r.isMatch && getOpportunityAvailability(r.opportunity).open
    ).length;
    const myApps = state.applications.filter((a) => a.studentId === user.id);

    const activePreset =
      uiState.filters.onlyMatched
        ? 'matched'
        : uiState.filters.onlyEndorsed
        ? 'endorsed'
        : uiState.filters.type !== 'all'
        ? uiState.filters.type
        : 'all';

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Available Opportunities</h1>
            <p class="page-subtitle">Matched against your profile skills and sorted by best fit.</p>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="btn-goto-companies">Companies (${companies.length})</button>
            <button type="button" class="btn btn-primary" id="btn-goto-skills">My Skills (${(user.skills || []).length})</button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Skill-Matched Open Roles</div>
            <div class="kpi-value">${totalMatchedOpen}</div>
            <div class="kpi-note">Out of ${totalOpen} active opportunities</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Active Profile Skills</div>
            <div class="kpi-value">${(user.skills || []).length}</div>
            <div class="kpi-note">Used in live matching</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Applications Submitted</div>
            <div class="kpi-value">${myApps.length}</div>
            <div class="kpi-note">${myApps.filter((a) => a.status === 'Shortlisted' || a.status === 'Accepted').length} shortlisted/accepted</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Best Match Score</div>
            <div class="kpi-value">${matchedResults.length ? Math.max(...matchedResults.map((r) => r.matchScore)) : 0}%</div>
            <div class="kpi-note">Across current portal listings</div>
          </div>
        </div>

        <div class="skill-banner">
          <div style="flex: 1; min-width: 240px;">
            <strong style="font-size: 0.88rem; display: block; margin-bottom: 6px;">Your Skills:</strong>
            <div class="skill-chip-list">
              ${
                (user.skills || []).length
                  ? user.skills
                      .map(
                        (s, idx) => `
                        <span class="skill-chip editable">
                          ${escapeHtml(s)}
                          <button type="button" class="skill-remove" data-remove-skill="${idx}" aria-label="Remove ${escapeHtml(s)}">&times;</button>
                        </span>`
                      )
                      .join('')
                  : '<span class="text-muted text-xs">No skills added yet. Add a skill on the right to see live matches!</span>'
              }
            </div>
          </div>
          <form id="inline-skill-form" class="quick-skill-inline">
            <input type="text" id="inline-skill-input" class="form-input" placeholder="Add a skill (e.g. React)..." />
            <button type="submit" class="btn btn-primary btn-sm">+ Add</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-banner-skills">Edit Skills</button>
          </form>
        </div>

        <div class="quick-view-pills" role="group" aria-label="Quick opportunity views">
          <button type="button" class="view-pill ${activePreset === 'all' ? 'active' : ''}" data-view-preset="all">All Opportunities (${state.opportunities.length})</button>
          <button type="button" class="view-pill ${activePreset === 'matched' ? 'active' : ''}" data-view-preset="matched">Skill Matched Only</button>
          <button type="button" class="view-pill ${activePreset === 'Internship' ? 'active' : ''}" data-view-preset="Internship">Internships</button>
          <button type="button" class="view-pill ${activePreset === 'Project' ? 'active' : ''}" data-view-preset="Project">Industry Projects</button>
          <button type="button" class="view-pill ${activePreset === 'Job' ? 'active' : ''}" data-view-preset="Job">Full-Time Jobs</button>
          <button type="button" class="view-pill ${activePreset === 'endorsed' ? 'active' : ''}" data-view-preset="endorsed">★ Faculty Endorsed</button>
        </div>

        <div class="filter-panel">
          <div class="filter-row">
            <div class="search-box">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input type="text" id="filter-query" class="form-input" placeholder="Search by skill (e.g. Python), company, or role..." value="${escapeHtml(uiState.filters.query)}" />
            </div>
            <select id="filter-type" class="form-input" aria-label="Filter by opportunity type">
              <option value="all" ${uiState.filters.type === 'all' ? 'selected' : ''}>All Types</option>
              <option value="Internship" ${uiState.filters.type === 'Internship' ? 'selected' : ''}>Internships</option>
              <option value="Project" ${uiState.filters.type === 'Project' ? 'selected' : ''}>Industry Projects</option>
              <option value="Job" ${uiState.filters.type === 'Job' ? 'selected' : ''}>Full-Time Jobs</option>
            </select>
            <select id="filter-location" class="form-input" aria-label="Filter by location">
              <option value="all">All Locations</option>
              ${locations
                .map((loc) => `<option value="${escapeHtml(loc)}" ${uiState.filters.location === loc ? 'selected' : ''}>${escapeHtml(loc)}</option>`)
                .join('')}
            </select>
            <select id="filter-company" class="form-input" aria-label="Filter by company">
              <option value="all">All Companies</option>
              ${companies
                .map((comp) => `<option value="${escapeHtml(comp)}" ${uiState.filters.company === comp ? 'selected' : ''}>${escapeHtml(comp)}</option>`)
                .join('')}
            </select>
            <button type="button" class="btn btn-secondary" id="btn-clear-filters">Reset</button>
          </div>

          <div class="filter-toggles">
            <div class="toggle-group">
              <label class="checkbox-label">
                <input type="checkbox" id="filter-only-matched" ${uiState.filters.onlyMatched ? 'checked' : ''} />
                Show only skill-matched opportunities
              </label>
              <label class="checkbox-label">
                <input type="checkbox" id="filter-only-open" ${uiState.filters.onlyOpen ? 'checked' : ''} />
                Hide closed / expired listings
              </label>
            </div>
            <span class="text-xs text-muted">Showing <strong>${filtered.length}</strong> of ${state.opportunities.length} opportunities</span>
          </div>
        </div>

        ${
          filtered.length > 0
            ? `<div class="opp-grid">${filtered.map((item) => renderOpportunityCard(item.opportunity, user)).join('')}</div>`
            : `<div class="empty-state">
                <h3>No matching opportunities found</h3>
                <p>No opportunities matched your current filters or skill criteria. Try clearing search filters or adding more skills to your student profile.</p>
                <button type="button" class="btn btn-primary btn-sm" id="btn-empty-reset">Clear Filters</button>
              </div>`
        }
      </div>
    `;
  }

  function renderStudentCompaniesTab(user) {
    const companies = state.users.filter((u) => u.role === 'company');

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Companies (${companies.length})</h1>
            <p class="page-subtitle">Browse companies and view the opportunities each company has posted.</p>
          </div>
          <button type="button" class="btn btn-secondary" id="btn-back-explore">All Opportunities</button>
        </div>

        <div class="company-grid">
          ${companies
            .map((comp) => {
              const compOpps = state.opportunities.filter((o) => o.companyId === comp.id);
              const openCount = compOpps.filter((o) => getOpportunityAvailability(o).open).length;
              return `
                <article class="company-card">
                  <div class="company-card-head">
                    <div class="company-head-left">
                      <div class="company-avatar">${escapeHtml(getInitials(comp.name))}</div>
                      <div>
                        <h2 style="font-size:1.12rem;">${escapeHtml(comp.name)}</h2>
                        <div class="text-xs text-muted">${escapeHtml(comp.industry || comp.extra || 'Industry Partner')} · ${escapeHtml(comp.location || 'India')}</div>
                      </div>
                    </div>
                    <span class="badge ${openCount > 0 ? 'badge-open' : 'badge-closed'}">${openCount} Open</span>
                  </div>

                  <p class="lead-sm" style="font-size:0.86rem;">
                    ${escapeHtml(comp.bio || 'Collaborating with EDULINKERS to offer internships, industry projects, and early-career jobs.')}
                  </p>

                  ${
                    comp.website
                      ? `<div class="text-xs text-muted">Website: <strong>${escapeHtml(comp.website)}</strong></div>`
                      : ''
                  }

                  <div class="company-opp-list">
                    ${
                      compOpps.length === 0
                        ? '<div class="text-xs text-muted">No opportunities posted by this company yet.</div>'
                        : compOpps
                            .map((opp) => {
                              const avail = getOpportunityAvailability(opp);
                              const match = evaluateSkillMatch(user.skills || [], opp.requiredSkills);
                              return `
                                <div class="company-opp-item">
                                  <div>
                                    <strong>${escapeHtml(opp.title)}</strong>
                                    <div class="company-opp-meta">
                                      ${escapeHtml(opp.type)} · ${escapeHtml(opp.compensation || 'Standard')} · Deadline ${escapeHtml(opp.deadline)}
                                    </div>
                                    <div class="opp-meta-badges" style="margin-top:6px; margin-bottom:0;">
                                      <span class="badge ${avail.badgeClass}">${escapeHtml(avail.label)}</span>
                                      <span class="match-pill ${getMatchBadgeClass(match.matchScore)}">${match.matchScore}% Match</span>
                                    </div>
                                  </div>
                                  <button type="button" class="btn btn-primary btn-sm" data-view-opp="${escapeHtml(opp.id)}">View</button>
                                </div>
                              `;
                            })
                            .join('')
                    }
                  </div>

                  <div style="display:flex; justify-content:flex-end;">
                    <button type="button" class="btn btn-secondary btn-sm" data-filter-by-company="${escapeHtml(comp.name)}">
                      Filter in Explore (${compOpps.length}) →
                    </button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderStudentApplicationsTab(user) {
    const myApps = state.applications
      .filter((a) => a.studentId === user.id)
      .slice()
      .reverse();

    const stages = ['Applied', 'Under Review', 'Shortlisted', 'Accepted'];

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>My Applications (${myApps.length})</h1>
            <p class="page-subtitle">Check the status of opportunities you have applied for.</p>
          </div>
          <button type="button" class="btn btn-primary" id="btn-back-explore">Browse Opportunities</button>
        </div>

        ${
          myApps.length === 0
            ? `<div class="empty-state">
                <h3>You haven't applied to any opportunities yet</h3>
                <p>Explore matched internships, industry projects, and jobs to submit your first application.</p>
                <button type="button" class="btn btn-primary" id="btn-empty-explore">Explore Opportunities</button>
              </div>`
            : `<div class="app-list">
                ${myApps
                  .map((app) => {
                    const opp = state.opportunities.find((o) => o.id === app.opportunityId);
                    if (!opp) return '';
                    const isRejected = app.status === 'Rejected';
                    const currentIdx = stages.indexOf(app.status);

                    return `
                      <article class="app-card">
                        <div class="app-card-head">
                          <div>
                            <div class="opp-meta-badges">
                              <span class="badge badge-type">${escapeHtml(opp.type)}</span>
                              <span class="status-pill ${getStatusClass(app.status)}">${escapeHtml(app.status)}</span>
                              <span class="match-pill ${getMatchBadgeClass(app.matchScore)}">${app.matchScore}% Match</span>
                            </div>
                            <h3 style="font-size: 1.08rem;">${escapeHtml(opp.title)}</h3>
                            <div class="opp-company">${escapeHtml(opp.companyName)} · ${escapeHtml(opp.location)}</div>
                          </div>
                          <div style="text-align: right;">
                            <div class="deadline-text">Applied: ${escapeHtml(app.submittedAt)}</div>
                            <div class="deadline-text">Updated: ${escapeHtml(app.updatedAt)}</div>
                            <button type="button" class="btn btn-secondary btn-sm" style="margin-top: 8px;" data-view-opp="${escapeHtml(opp.id)}">View Opportunity</button>
                          </div>
                        </div>

                        ${
                          app.note
                            ? `<div class="text-xs text-muted" style="background: var(--surface-subtle); padding: 8px 12px; border-radius: 6px;">
                                <strong>Your Note:</strong> ${escapeHtml(app.note)}
                              </div>`
                            : ''
                        }

                        <div class="progress-steps">
                          ${stages
                            .map((stage, idx) => {
                              let cls = 'progress-step';
                              if (isRejected && idx === 0) cls += ' done';
                              else if (isRejected && idx === 3) cls += ' rejected';
                              else if (!isRejected && idx <= currentIdx) {
                                cls += stage === 'Accepted' ? ' accepted' : ' done';
                              }
                              const label = isRejected && idx === 3 ? 'Not Selected' : stage;
                              return `<div class="${cls}">${escapeHtml(label)}</div>`;
                            })
                            .join('')}
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  }

  function renderStudentProfileTab(user) {
    const userSkills = user.skills || [];
    const availableSuggestions = POPULAR_SKILLS.filter(
      (s) => !userSkills.some((us) => us.toLowerCase() === s.toLowerCase())
    );

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Profile &amp; Skills</h1>
            <p class="page-subtitle">Update your details and skills to get better opportunity matches.</p>
          </div>
        </div>

        <div class="split-layout">
          <div class="card">
            <div class="card-header">
              <h2>Personal &amp; Academic Details</h2>
            </div>
            <form id="student-profile-form" novalidate>
              <div class="form-group">
                <label class="form-label" for="stu-name">Full Name *</label>
                <input type="text" id="stu-name" class="form-input" value="${escapeHtml(user.name)}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="stu-extra">Register Number &amp; Department *</label>
                <input type="text" id="stu-extra" class="form-input" value="${escapeHtml(user.extra || '')}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="stu-portfolio">GitHub / Portfolio Link</label>
                <input type="text" id="stu-portfolio" class="form-input" value="${escapeHtml(user.portfolio || '')}" placeholder="github.com/username" />
              </div>
              <div class="form-group">
                <label class="form-label" for="stu-bio">Bio &amp; Career Objective</label>
                <textarea id="stu-bio" class="form-input" rows="3">${escapeHtml(user.bio || '')}</textarea>
              </div>
              <div class="form-error" id="stu-profile-error" hidden></div>
              <button type="submit" class="btn btn-primary">Save Profile Details</button>
            </form>
          </div>

          <div class="card">
            <div class="card-header">
              <h2>My Skills (${userSkills.length})</h2>
            </div>
            <p class="text-muted text-xs" style="margin-bottom: 12px;">
              Add or remove skills below. Every change updates your match percentage across all internships, projects, and jobs.
            </p>

            <form id="add-skill-form" class="skill-input-row" style="margin-bottom: 14px;">
              <input type="text" id="new-skill-input" class="form-input" placeholder="Add a skill (e.g. React, Docker, SQL)..." />
              <button type="submit" class="btn btn-primary">Add</button>
            </form>

            <div class="skill-chip-list" style="margin-bottom: 16px;">
              ${
                userSkills.length
                  ? userSkills
                      .map(
                        (s, idx) => `
                        <span class="skill-chip editable">
                          ${escapeHtml(s)}
                          <button type="button" class="skill-remove" data-remove-skill="${idx}" aria-label="Remove ${escapeHtml(s)}">&times;</button>
                        </span>`
                      )
                      .join('')
                  : '<span class="text-muted text-xs">No skills added yet.</span>'
              }
            </div>

            ${
              availableSuggestions.length
                ? `<div>
                    <span class="form-label">Quick-Add Common Industry Skills:</span>
                    <div class="suggested-skills">
                      ${availableSuggestions
                        .slice(0, 8)
                        .map((s) => `<button type="button" class="suggest-btn" data-add-suggested="${escapeHtml(s)}">+ ${escapeHtml(s)}</button>`)
                        .join('')}
                    </div>
                  </div>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }

  function bindStudentEvents(user) {
    document.getElementById('btn-goto-skills')?.addEventListener('click', () => {
      uiState.activeTab = 'profile';
      renderApp();
    });
    document.getElementById('btn-goto-companies')?.addEventListener('click', () => {
      uiState.activeTab = 'companies';
      renderApp();
    });
    document.getElementById('btn-banner-skills')?.addEventListener('click', () => {
      uiState.activeTab = 'profile';
      renderApp();
    });
    document.getElementById('btn-back-explore')?.addEventListener('click', () => {
      uiState.activeTab = 'explore';
      renderApp();
    });
    document.getElementById('btn-empty-explore')?.addEventListener('click', () => {
      uiState.activeTab = 'explore';
      renderApp();
    });

    document.querySelectorAll('[data-filter-by-company]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.filters.company = btn.dataset.filterByCompany;
        uiState.activeTab = 'explore';
        renderApp();
      });
    });

    document.querySelectorAll('[data-view-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.viewPreset;
        uiState.filters.type = 'all';
        uiState.filters.onlyMatched = false;
        uiState.filters.onlyEndorsed = false;
        if (preset === 'matched') uiState.filters.onlyMatched = true;
        else if (preset === 'endorsed') uiState.filters.onlyEndorsed = true;
        else if (preset !== 'all') uiState.filters.type = preset;
        renderApp();
      });
    });

    // Explore filters
    const queryEl = document.getElementById('filter-query');
    if (queryEl) {
      queryEl.addEventListener('input', (e) => {
        uiState.filters.query = e.target.value;
        renderApp();
        const restored = document.getElementById('filter-query');
        if (restored) {
          restored.focus();
          restored.setSelectionRange(restored.value.length, restored.value.length);
        }
      });
    }
    document.getElementById('filter-type')?.addEventListener('change', (e) => {
      uiState.filters.type = e.target.value;
      renderApp();
    });
    document.getElementById('filter-location')?.addEventListener('change', (e) => {
      uiState.filters.location = e.target.value;
      renderApp();
    });
    document.getElementById('filter-company')?.addEventListener('change', (e) => {
      uiState.filters.company = e.target.value;
      renderApp();
    });
    document.getElementById('filter-only-matched')?.addEventListener('change', (e) => {
      uiState.filters.onlyMatched = e.target.checked;
      renderApp();
    });
    document.getElementById('filter-only-open')?.addEventListener('change', (e) => {
      uiState.filters.onlyOpen = e.target.checked;
      renderApp();
    });

    const resetFilters = () => {
      uiState.filters = {
        query: '',
        type: 'all',
        location: 'all',
        company: 'all',
        onlyMatched: false,
        onlyOpen: false,
        onlyEndorsed: false
      };
      renderApp();
    };
    document.getElementById('btn-clear-filters')?.addEventListener('click', resetFilters);
    document.getElementById('btn-empty-reset')?.addEventListener('click', resetFilters);

    // Profile form
    const stuProfileForm = document.getElementById('student-profile-form');
    bindAutoClearErrors(stuProfileForm, 'stu-profile-error');
    stuProfileForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      clearFormErrors(stuProfileForm, 'stu-profile-error');

      const nameRes = validateNameInput(document.getElementById('stu-name').value, 'student');
      const extraRes = validateTextField(document.getElementById('stu-extra').value, 'Register number & department', {
        min: 2,
        max: 80
      });
      const portfolioRes = validateOptionalUrl(document.getElementById('stu-portfolio').value, 'Portfolio link');
      const bioRes = validateTextField(document.getElementById('stu-bio').value, 'Bio', {
        required: false,
        min: 2,
        max: 400,
        mustHaveLetter: false
      });

      const errors = [];
      if (!nameRes.valid) {
        setFieldError('stu-name', nameRes.message);
        errors.push(nameRes.message);
      }
      if (!extraRes.valid) {
        setFieldError('stu-extra', extraRes.message);
        errors.push(extraRes.message);
      }
      if (!portfolioRes.valid) {
        setFieldError('stu-portfolio', portfolioRes.message);
        errors.push(portfolioRes.message);
      }
      if (!bioRes.valid) {
        setFieldError('stu-bio', bioRes.message);
        errors.push(bioRes.message);
      }

      if (errors.length > 0) {
        const errBox = document.getElementById('stu-profile-error');
        errBox.textContent = errors[0];
        errBox.hidden = false;
        stuProfileForm.querySelector('.is-invalid')?.focus();
        return;
      }

      user.name = nameRes.value;
      user.extra = extraRes.value;
      user.portfolio = portfolioRes.value;
      user.bio = bioRes.value;
      persist();
      showToast('Student profile saved.', 'success');
      renderApp();
    });

    const addSkill = (raw, inputId) => {
      const parsed = parseAndValidateSkills(raw, { required: true });
      if (!parsed.valid) {
        if (inputId) setFieldError(inputId, parsed.message);
        showToast(parsed.message, 'error');
        return;
      }
      user.skills = user.skills || [];
      let addedCount = 0;
      for (const skill of parsed.value) {
        if (!user.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
          user.skills.push(skill);
          addedCount += 1;
        }
      }
      if (addedCount === 0) {
        showToast(`"${parsed.value.join(', ')}" is already in your skill list.`, 'warning');
        return;
      }
      persist();
      showToast(`Added ${parsed.value.join(', ')} — skill matches updated!`, 'success');
      renderApp();
    };

    document.getElementById('add-skill-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      addSkill(document.getElementById('new-skill-input').value, 'new-skill-input');
    });

    document.getElementById('inline-skill-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      addSkill(document.getElementById('inline-skill-input').value, 'inline-skill-input');
    });

    document.querySelectorAll('[data-remove-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.removeSkill);
        const removed = user.skills.splice(idx, 1);
        persist();
        showToast(`Removed "${removed[0]}" from skills.`);
        renderApp();
      });
    });

    document.querySelectorAll('[data-add-suggested]').forEach((btn) => {
      btn.addEventListener('click', () => addSkill(btn.dataset.addSuggested));
    });

    bindOpportunityCardEvents();
  }

  /* ------------------------------------------------------------------------
     Company Dashboard Views
     ------------------------------------------------------------------------ */
  function renderCompanyDashboard(user) {
    if (uiState.activeTab === 'candidates') {
      return renderCompanyCandidatesTab(user);
    }
    if (uiState.activeTab === 'company-profile') {
      return renderCompanyProfileTab(user);
    }
    return renderCompanyListingsTab(user);
  }

  function renderCompanyListingsTab(user) {
    const myOpps = state.opportunities.filter((o) => o.companyId === user.id);
    const myOppIds = new Set(myOpps.map((o) => o.id));
    const myApps = state.applications.filter((a) => myOppIds.has(a.opportunityId));
    const activeCount = myOpps.filter((o) => getOpportunityAvailability(o).open).length;
    const shortlistedCount = myApps.filter((a) => a.status === 'Shortlisted' || a.status === 'Accepted').length;

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>My Postings</h1>
            <p class="page-subtitle">Post internships, projects, or jobs and manage deadlines.</p>
          </div>
          <button type="button" class="btn btn-primary" id="btn-new-opp">+ Post Opportunity</button>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Posted Opportunities</div>
            <div class="kpi-value">${myOpps.length}</div>
            <div class="kpi-note">${activeCount} currently active &amp; open</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Total Applications</div>
            <div class="kpi-value">${myApps.length}</div>
            <div class="kpi-note">Across your listings</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Shortlisted / Accepted</div>
            <div class="kpi-value">${shortlistedCount}</div>
            <div class="kpi-note">Ready for onboarding</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Avg Candidate Match</div>
            <div class="kpi-value">${myApps.length ? Math.round(myApps.reduce((s, a) => s + a.matchScore, 0) / myApps.length) : 0}%</div>
            <div class="kpi-note">Based on required skills</div>
          </div>
        </div>

        ${
          myOpps.length === 0
            ? `<div class="empty-state">
                <h3>No opportunities posted yet</h3>
                <p>Publish your first internship, industry project, or entry-level job to connect with skilled students.</p>
                <button type="button" class="btn btn-primary" id="btn-empty-new-opp">+ Post First Opportunity</button>
              </div>`
            : `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Opportunity</th>
                      <th>Type &amp; Location</th>
                      <th>Required Skills</th>
                      <th>Deadline</th>
                      <th>Status</th>
                      <th>Applicants</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${myOpps
                      .map((opp) => {
                        const avail = getOpportunityAvailability(opp);
                        const count = state.applications.filter((a) => a.opportunityId === opp.id).length;
                        return `
                          <tr>
                            <td>
                              <strong>${escapeHtml(opp.title)}</strong>
                              <div class="text-xs text-muted">${escapeHtml(opp.compensation || 'Standard')}</div>
                            </td>
                            <td>
                              <span class="badge badge-type">${escapeHtml(opp.type)}</span>
                              <div class="text-xs text-muted" style="margin-top:4px;">${escapeHtml(opp.location)}</div>
                            </td>
                            <td>
                              <div class="skill-chip-list">
                                ${opp.requiredSkills.map((s) => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')}
                              </div>
                            </td>
                            <td><span class="deadline-text ${!isDeadlineOpen(opp.deadline) ? 'overdue' : ''}">${escapeHtml(opp.deadline)}</span></td>
                            <td><span class="badge ${avail.badgeClass}">${escapeHtml(avail.label)}</span></td>
                            <td>
                              <button type="button" class="btn-link" data-view-opp-apps="${escapeHtml(opp.id)}">${count} applicant${count === 1 ? '' : 's'}</button>
                            </td>
                            <td>
                              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <button type="button" class="btn btn-secondary btn-sm" data-edit-opp="${escapeHtml(opp.id)}">Edit</button>
                                <button type="button" class="btn btn-ghost btn-sm" data-toggle-opp="${escapeHtml(opp.id)}">
                                  ${opp.status === 'active' ? 'Close' : 'Reopen'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;
  }

  function renderCompanyCandidatesTab(user) {
    const myOpps = state.opportunities.filter((o) => o.companyId === user.id);
    const myOppIds = new Set(myOpps.map((o) => o.id));
    let apps = state.applications.filter((a) => myOppIds.has(a.opportunityId));

    if (uiState.companyAppFilterOpp !== 'all') {
      apps = apps.filter((a) => a.opportunityId === uiState.companyAppFilterOpp);
    }
    if (uiState.companyAppFilterStatus !== 'all') {
      apps = apps.filter((a) => a.status === uiState.companyAppFilterStatus);
    }

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Applicants (${apps.length})</h1>
            <p class="page-subtitle">Review student skills, match scores, and update application status.</p>
          </div>
        </div>

        <div class="filter-panel">
          <div class="form-grid-2">
            <div>
              <label class="form-label" for="comp-filter-opp">Filter by Opportunity</label>
              <select id="comp-filter-opp" class="form-input">
                <option value="all">All Posted Opportunities</option>
                ${myOpps
                  .map(
                    (o) =>
                      `<option value="${escapeHtml(o.id)}" ${uiState.companyAppFilterOpp === o.id ? 'selected' : ''}>${escapeHtml(o.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="form-label" for="comp-filter-status">Filter by Status</label>
              <select id="comp-filter-status" class="form-input">
                <option value="all">All Statuses</option>
                ${['Applied', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected']
                  .map(
                    (st) =>
                      `<option value="${st}" ${uiState.companyAppFilterStatus === st ? 'selected' : ''}>${st}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
        </div>

        ${
          apps.length === 0
            ? `<div class="empty-state">
                <h3>No candidate applications match this filter</h3>
                <p>Wait for students to apply or adjust the opportunity/status filters above.</p>
              </div>`
            : `<div class="app-list">
                ${apps
                  .map((app) => {
                    const student = state.users.find((u) => u.id === app.studentId);
                    const opp = state.opportunities.find((o) => o.id === app.opportunityId);
                    if (!student || !opp) return '';
                    const liveMatch = evaluateSkillMatch(student.skills || [], opp.requiredSkills);

                    return `
                      <article class="app-card">
                        <div class="app-card-head">
                          <div>
                            <div class="opp-meta-badges">
                              <span class="status-pill ${getStatusClass(app.status)}">${escapeHtml(app.status)}</span>
                              <span class="match-pill ${getMatchBadgeClass(liveMatch.matchScore)}">${liveMatch.matchScore}% Skill Match</span>
                              <span class="badge badge-type">${escapeHtml(opp.title)}</span>
                            </div>
                            <h3 style="font-size: 1.05rem;">${escapeHtml(student.name)}</h3>
                            <div class="opp-company">${escapeHtml(student.extra || 'Student')} · ${escapeHtml(student.email)}</div>
                          </div>

                          <div style="min-width: 185px;">
                            <label class="form-label text-xs" for="status-sel-${escapeHtml(app.id)}">Update Status</label>
                            <select id="status-sel-${escapeHtml(app.id)}" class="form-input" data-app-status="${escapeHtml(app.id)}">
                              ${['Applied', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected']
                                .map((st) => `<option value="${st}" ${app.status === st ? 'selected' : ''}>${st}</option>`)
                                .join('')}
                            </select>
                          </div>
                        </div>

                        <div class="skill-chip-list">
                          ${(student.skills || [])
                            .map((sk) => {
                              const matched = opp.requiredSkills.some(
                                (r) => r.toLowerCase() === sk.toLowerCase()
                              );
                              return `<span class="skill-chip ${matched ? 'matched' : ''}">${matched ? '✓ ' : ''}${escapeHtml(sk)}</span>`;
                            })
                            .join('')}
                        </div>

                        ${
                          app.note
                            ? `<div class="text-xs text-muted"><strong>Candidate Note:</strong> ${escapeHtml(app.note)}</div>`
                            : ''
                        }
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  }

  function renderCompanyProfileTab(user) {
    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Company Profile</h1>
            <p class="page-subtitle">Details shown on your posted opportunities.</p>
          </div>
        </div>
        <div class="card" style="max-width: 680px;">
          <form id="company-profile-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="comp-name">Company Name *</label>
              <input type="text" id="comp-name" class="form-input" value="${escapeHtml(user.name)}" required />
            </div>
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label" for="comp-industry">Industry Sector *</label>
                <input type="text" id="comp-industry" class="form-input" value="${escapeHtml(user.industry || '')}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="comp-location">Headquarters / Location *</label>
                <input type="text" id="comp-location" class="form-input" value="${escapeHtml(user.location || '')}" required />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="comp-website">Website</label>
              <input type="text" id="comp-website" class="form-input" value="${escapeHtml(user.website || '')}" placeholder="company.com/careers" />
            </div>
            <div class="form-group">
              <label class="form-label" for="comp-bio">About Organization</label>
              <textarea id="comp-bio" class="form-input" rows="3">${escapeHtml(user.bio || '')}</textarea>
            </div>
            <div class="form-error" id="comp-profile-error" hidden></div>
            <button type="submit" class="btn btn-primary">Save Company Profile</button>
          </form>
        </div>
      </div>
    `;
  }

  function bindCompanyEvents(user) {
    const openCreateModal = () => openPostOpportunityModal(null);
    document.getElementById('btn-new-opp')?.addEventListener('click', openCreateModal);
    document.getElementById('btn-empty-new-opp')?.addEventListener('click', openCreateModal);

    document.querySelectorAll('[data-edit-opp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opp = state.opportunities.find((o) => o.id === btn.dataset.editOpp);
        if (opp) openPostOpportunityModal(opp);
      });
    });

    document.querySelectorAll('[data-toggle-opp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opp = state.opportunities.find((o) => o.id === btn.dataset.toggleOpp);
        if (!opp) return;
        opp.status = opp.status === 'active' ? 'closed' : 'active';
        persist();
        showToast(`"${opp.title}" marked as ${opp.status}.`, 'success');
        renderApp();
      });
    });

    document.querySelectorAll('[data-view-opp-apps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.companyAppFilterOpp = btn.dataset.viewOppApps;
        uiState.activeTab = 'candidates';
        renderApp();
      });
    });

    document.getElementById('comp-filter-opp')?.addEventListener('change', (e) => {
      uiState.companyAppFilterOpp = e.target.value;
      renderApp();
    });
    document.getElementById('comp-filter-status')?.addEventListener('change', (e) => {
      uiState.companyAppFilterStatus = e.target.value;
      renderApp();
    });

    document.querySelectorAll('[data-app-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const app = state.applications.find((a) => a.id === sel.dataset.appStatus);
        if (!app) return;
        const newStatus = sel.value;
        app.status = newStatus;
        app.updatedAt = isoDateOffset(0);
        const opp = state.opportunities.find((o) => o.id === app.opportunityId);
        const student = state.users.find((u) => u.id === app.studentId);

        if (student && opp) {
          pushNotification(
            student.id,
            `Application ${newStatus}`,
            `${opp.companyName} updated your application for "${opp.title}" to ${newStatus}.`
          );
        }
        if (newStatus === 'Accepted' && student && opp) {
          state.users
            .filter((u) => u.role === 'faculty')
            .forEach((fac) => {
              pushNotification(
                fac.id,
                'Student Offer Recorded',
                `${student.name} was accepted for ${opp.title} at ${opp.companyName}.`
              );
            });
        }

        persist();
        showToast(`Status updated to "${newStatus}".`, 'success');
        renderApp();
      });
    });

    const compProfileForm = document.getElementById('company-profile-form');
    bindAutoClearErrors(compProfileForm, 'comp-profile-error');
    compProfileForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      clearFormErrors(compProfileForm, 'comp-profile-error');

      const nameRes = validateNameInput(document.getElementById('comp-name').value, 'company');
      const industryRes = validateTextField(document.getElementById('comp-industry').value, 'Industry sector', {
        min: 2,
        max: 60
      });
      const locRes = validateTextField(document.getElementById('comp-location').value, 'Location', {
        min: 2,
        max: 60
      });
      const webRes = validateOptionalUrl(document.getElementById('comp-website').value, 'Website');
      const bioRes = validateTextField(document.getElementById('comp-bio').value, 'About organization', {
        required: false,
        min: 2,
        max: 500,
        mustHaveLetter: false
      });

      const errors = [];
      if (!nameRes.valid) {
        setFieldError('comp-name', nameRes.message);
        errors.push(nameRes.message);
      }
      if (!industryRes.valid) {
        setFieldError('comp-industry', industryRes.message);
        errors.push(industryRes.message);
      }
      if (!locRes.valid) {
        setFieldError('comp-location', locRes.message);
        errors.push(locRes.message);
      }
      if (!webRes.valid) {
        setFieldError('comp-website', webRes.message);
        errors.push(webRes.message);
      }
      if (!bioRes.valid) {
        setFieldError('comp-bio', bioRes.message);
        errors.push(bioRes.message);
      }

      if (errors.length > 0) {
        const errBox = document.getElementById('comp-profile-error');
        errBox.textContent = errors[0];
        errBox.hidden = false;
        compProfileForm.querySelector('.is-invalid')?.focus();
        return;
      }

      user.name = nameRes.value;
      user.industry = industryRes.value;
      user.location = locRes.value;
      user.website = webRes.value;
      user.bio = bioRes.value;
      user.extra = `${user.industry} · ${user.location}`;
      state.opportunities.forEach((o) => {
        if (o.companyId === user.id) o.companyName = nameRes.value;
      });
      persist();
      showToast('Company profile updated.', 'success');
      renderApp();
    });
  }

  /* ------------------------------------------------------------------------
     College / Faculty Dashboard Views
     ------------------------------------------------------------------------ */
  function renderFacultyDashboard(user) {
    if (uiState.activeTab === 'directory') {
      return renderFacultyDirectoryTab(user);
    }
    if (uiState.activeTab === 'activity') {
      return renderFacultyActivityTab();
    }
    return renderFacultyOverviewTab(user);
  }

  function renderFacultyOverviewTab(user) {
    const companies = state.users.filter((u) => u.role === 'company');
    const students = state.users.filter((u) => u.role === 'student');
    const openOpps = state.opportunities.filter((o) => getOpportunityAvailability(o).open);
    const acceptedCount = state.applications.filter((a) => a.status === 'Accepted').length;

    // Aggregate top industry demanded skills vs student supply
    const demandCounts = {};
    openOpps.forEach((opp) => {
      opp.requiredSkills.forEach((sk) => {
        demandCounts[sk] = (demandCounts[sk] || 0) + 1;
      });
    });
    const topSkills = Object.entries(demandCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Campus Overview</h1>
            <p class="page-subtitle">Summary of active companies, student skills, and applications.</p>
          </div>
          <button type="button" class="btn btn-primary" id="btn-fac-goto-dir">View Opportunities</button>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Active Opportunities</div>
            <div class="kpi-value">${openOpps.length}</div>
            <div class="kpi-note">${state.opportunities.filter((o) => o.endorsedByFaculty).length} faculty-endorsed</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Industry Partners</div>
            <div class="kpi-value">${companies.length}</div>
            <div class="kpi-note">Verified hiring organizations</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Registered Students</div>
            <div class="kpi-value">${students.length}</div>
            <div class="kpi-note">${state.applications.length} applications submitted</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Offers / Accepted</div>
            <div class="kpi-value">${acceptedCount}</div>
            <div class="kpi-note">Confirmed student placements</div>
          </div>
        </div>

        <div class="split-layout">
          <div class="card">
            <div class="card-header">
              <h2>Industry Skill Demand vs. Student Readiness</h2>
            </div>
            <div style="display: grid; gap: 12px;">
              ${topSkills
                .map(([skill, count]) => {
                  const stuWithSkill = students.filter((st) =>
                    (st.skills || []).some((s) => s.toLowerCase() === skill.toLowerCase())
                  ).length;
                  const pct = students.length ? Math.round((stuWithSkill / students.length) * 100) : 0;
                  return `
                    <div>
                      <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:4px;">
                        <strong>${escapeHtml(skill)} <span class="text-muted text-xs">(${count} active roles)</span></strong>
                        <span class="text-xs">${stuWithSkill}/${students.length} students (${pct}%)</span>
                      </div>
                      <div style="height:8px; background:var(--surface-muted); border-radius:999px; overflow:hidden;">
                        <div style="width:${pct}%; height:100%; background:var(--brand);"></div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h2>Industry Partners</h2>
            </div>
            <div style="display: grid; gap: 12px;">
              ${companies
                .map((comp) => {
                  const compOpps = state.opportunities.filter((o) => o.companyId === comp.id);
                  return `
                    <div style="padding:12px; border:1px solid var(--border); border-radius:8px;">
                      <strong>${escapeHtml(comp.name)}</strong>
                      <div class="text-xs text-muted">${escapeHtml(comp.extra || 'Partner Organization')}</div>
                      <div class="text-xs" style="margin-top:6px;">${compOpps.length} total listings · ${escapeHtml(comp.website || '')}</div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderFacultyDirectoryTab() {
    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>All Opportunities</h1>
            <p class="page-subtitle">Endorse opportunities to highlight them for students.</p>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Opportunity &amp; Company</th>
                <th>Type</th>
                <th>Required Skills</th>
                <th>Status &amp; Deadline</th>
                <th>Applicants</th>
                <th>Faculty Action</th>
              </tr>
            </thead>
            <tbody>
              ${state.opportunities
                .map((opp) => {
                  const avail = getOpportunityAvailability(opp);
                  const appCount = state.applications.filter((a) => a.opportunityId === opp.id).length;
                  return `
                    <tr>
                      <td>
                        <strong>${escapeHtml(opp.title)}</strong>
                        <div class="text-xs text-muted">${escapeHtml(opp.companyName)} · ${escapeHtml(opp.location)}</div>
                      </td>
                      <td><span class="badge badge-type">${escapeHtml(opp.type)}</span></td>
                      <td>
                        <div class="skill-chip-list">
                          ${opp.requiredSkills.map((s) => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')}
                        </div>
                      </td>
                      <td>
                        <span class="badge ${avail.badgeClass}">${escapeHtml(avail.label)}</span>
                        <div class="deadline-text" style="margin-top:4px;">${escapeHtml(opp.deadline)}</div>
                      </td>
                      <td>${appCount}</td>
                      <td>
                        <button type="button" class="btn ${opp.endorsedByFaculty ? 'btn-secondary' : 'btn-primary'} btn-sm" data-endorse-opp="${escapeHtml(opp.id)}">
                          ${opp.endorsedByFaculty ? '★ Endorsed (Undo)' : 'Endorse for Students'}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFacultyActivityTab() {
    return `
      <div class="container">
        <div class="page-header">
          <div>
            <h1>Student Activity</h1>
            <p class="page-subtitle">Submitted applications, match scores, and status updates.</p>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Opportunity</th>
                <th>Company</th>
                <th>Match Score</th>
                <th>Submitted</th>
                <th>Current Status</th>
              </tr>
            </thead>
            <tbody>
              ${state.applications
                .map((app) => {
                  const stu = state.users.find((u) => u.id === app.studentId);
                  const opp = state.opportunities.find((o) => o.id === app.opportunityId);
                  if (!stu || !opp) return '';
                  return `
                    <tr>
                      <td>
                        <strong>${escapeHtml(stu.name)}</strong>
                        <div class="text-xs text-muted">${escapeHtml(stu.extra || '')}</div>
                      </td>
                      <td>${escapeHtml(opp.title)}</td>
                      <td>${escapeHtml(opp.companyName)}</td>
                      <td><span class="match-pill ${getMatchBadgeClass(app.matchScore)}">${app.matchScore}%</span></td>
                      <td class="deadline-text">${escapeHtml(app.submittedAt)}</td>
                      <td><span class="status-pill ${getStatusClass(app.status)}">${escapeHtml(app.status)}</span></td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function bindFacultyEvents() {
    document.getElementById('btn-fac-goto-dir')?.addEventListener('click', () => {
      uiState.activeTab = 'directory';
      renderApp();
    });

    document.querySelectorAll('[data-endorse-opp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opp = state.opportunities.find((o) => o.id === btn.dataset.endorseOpp);
        if (!opp) return;
        opp.endorsedByFaculty = !opp.endorsedByFaculty;
        if (opp.endorsedByFaculty) {
          opp.facultyNote = opp.facultyNote || 'Endorsed by College Placement & Industry Cell.';
          state.users
            .filter((u) => u.role === 'student')
            .forEach((stu) => {
              pushNotification(
                stu.id,
                'Faculty Endorsed Opportunity',
                `Faculty endorsed "${opp.title}" by ${opp.companyName}.`
              );
            });
          showToast(`Endorsed "${opp.title}" for students.`, 'success');
        } else {
          showToast(`Removed endorsement from "${opp.title}".`);
        }
        persist();
        renderApp();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Opportunity Detail & Application Modal (Implements Slide 9-12 Rules)
     ------------------------------------------------------------------------ */
  function openOpportunityDetailModal(oppId) {
    const opp = state.opportunities.find((o) => o.id === oppId);
    if (!opp) return;
    uiState.selectedOppId = oppId;

    const user = getCurrentUser();
    const isStudent = user && user.role === 'student';
    const avail = getOpportunityAvailability(opp);
    const match = isStudent ? evaluateSkillMatch(user.skills, opp.requiredSkills) : null;
    const existingApp = isStudent
      ? state.applications.find((a) => a.opportunityId === opp.id && a.studentId === user.id)
      : null;

    document.getElementById('opp-modal-header-meta').innerHTML = `
      <div class="opp-meta-badges" style="margin-bottom:6px;">
        <span class="badge badge-type">${escapeHtml(opp.type)}</span>
        <span class="badge ${avail.badgeClass}">${escapeHtml(avail.label)}</span>
        ${opp.endorsedByFaculty ? '<span class="badge badge-endorsed">★ Faculty Endorsed</span>' : ''}
      </div>
      <h2 id="opp-modal-title">${escapeHtml(opp.title)}</h2>
      <div class="opp-company" style="margin-top:4px;">${escapeHtml(opp.companyName)} · ${escapeHtml(opp.location)} · ${escapeHtml(opp.compensation || 'Standard')}</div>
    `;

    const validation = isStudent
      ? validateApplicationSubmission(opp, state.applications, user.id)
      : null;

    let actionAreaHtml = '';
    if (!user) {
      actionAreaHtml = `
        <div class="modal-footer-actions">
          <button type="button" class="btn btn-primary" id="modal-signin-to-apply">Sign in as Student to Apply</button>
        </div>
      `;
    } else if (!isStudent) {
      actionAreaHtml = `
        <div class="modal-footer-actions">
          <button type="button" class="btn btn-secondary" data-close-modal="opportunity-modal">Close</button>
        </div>
      `;
    } else if (existingApp) {
      actionAreaHtml = `
        <div class="form-error" style="background: var(--info-bg); border-color: #b7d7ee; color: var(--info); margin-bottom: 0;">
          Application already submitted on ${escapeHtml(existingApp.submittedAt)} — Current Status: <strong>${escapeHtml(existingApp.status)}</strong>
        </div>
        <div class="modal-footer-actions">
          <button type="button" class="btn btn-secondary" data-close-modal="opportunity-modal">Close</button>
        </div>
      `;
    } else {
      actionAreaHtml = `
        <form id="apply-form">
          <div class="form-group">
            <label class="form-label" for="apply-note">Short Note to Recruiter (Optional)</label>
            <textarea id="apply-note" class="form-input" rows="2" placeholder="Highlight relevant academic projects or availability..."></textarea>
          </div>
          <div class="form-error" id="apply-error" ${validation.valid ? 'hidden' : ''}>
            ${!validation.valid ? escapeHtml(validation.reason) : ''}
          </div>
          <div class="modal-footer-actions">
            <button type="button" class="btn btn-secondary" data-close-modal="opportunity-modal">Close</button>
            <button type="submit" class="btn ${validation.valid ? 'btn-primary' : 'btn-danger-outline'}">
              ${validation.valid ? 'Submit Application' : 'Attempt Application (Check Status)'}
            </button>
          </div>
        </form>
      `;
    }

    document.getElementById('opp-modal-body').innerHTML = `
      <div style="display:grid; gap:16px;">
        <div>
          <div class="form-label">Description &amp; Scope</div>
          <p class="lead-sm">${escapeHtml(opp.description)}</p>
        </div>

        ${
          opp.facultyNote
            ? `<div style="padding:10px 12px; border-radius:8px; background:var(--success-bg); color:var(--success); font-size:0.84rem;">
                <strong>Faculty Note:</strong> ${escapeHtml(opp.facultyNote)}
              </div>`
            : ''
        }

        <div>
          <div class="form-label" style="display:flex; justify-content:space-between;">
            <span>Required Skills</span>
            ${match ? `<span class="match-pill ${getMatchBadgeClass(match.matchScore)}">${match.matchScore}% Match</span>` : ''}
          </div>
          <div class="skill-chip-list">
            ${opp.requiredSkills
              .map((sk) => {
                if (!match) return `<span class="skill-chip">${escapeHtml(sk)}</span>`;
                const isMatched = match.matchedSkills.includes(sk);
                return `<span class="skill-chip ${isMatched ? 'matched' : 'missing'}">${isMatched ? '✓ ' : '+ '}${escapeHtml(sk)}</span>`;
              })
              .join('')}
          </div>
          ${
            match && match.missingSkills.length > 0
              ? `<p class="text-xs text-muted" style="margin-top:8px;">Missing skills: ${escapeHtml(match.missingSkills.join(', '))}</p>`
              : ''
          }
        </div>

        <div class="deadline-text ${!isDeadlineOpen(opp.deadline) ? 'overdue' : ''}">
          Application Deadline: ${escapeHtml(opp.deadline)} · Listing Status: ${escapeHtml(avail.label)}
        </div>

        ${actionAreaHtml}
      </div>
    `;

    document.getElementById('modal-signin-to-apply')?.addEventListener('click', () => {
      closeModal('opportunity-modal');
      showAuthModal('login', 'student');
    });

    document.querySelectorAll('#opportunity-modal [data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal('opportunity-modal'));
    });

    document.getElementById('apply-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const check = validateApplicationSubmission(opp, state.applications, user.id);
      const errBox = document.getElementById('apply-error');
      if (!check.valid) {
        errBox.textContent = check.reason;
        errBox.hidden = false;
        showToast(check.reason, 'error');
        return;
      }

      const noteRaw = document.getElementById('apply-note').value;
      const noteRes = validateTextField(noteRaw, 'Recruiter note', {
        required: false,
        min: 2,
        max: 500,
        mustHaveLetter: false
      });
      if (!noteRes.valid) {
        setFieldError('apply-note', noteRes.message);
        errBox.textContent = noteRes.message;
        errBox.hidden = false;
        return;
      }

      const note = noteRes.value;
      const score = match ? match.matchScore : 0;
      const newApp = {
        id: `app-${Date.now()}`,
        opportunityId: opp.id,
        studentId: user.id,
        status: 'Applied',
        matchScore: score,
        note,
        submittedAt: isoDateOffset(0),
        updatedAt: isoDateOffset(0)
      };

      state.applications.push(newApp);
      pushNotification(
        user.id,
        'Application Submitted',
        `Your application for "${opp.title}" at ${opp.companyName} was submitted successfully.`
      );
      pushNotification(
        opp.companyId,
        'New Student Application',
        `${user.name} (${score}% skill match) applied for "${opp.title}".`
      );
      persist();
      closeModal('opportunity-modal');
      showToast('Application submitted successfully!', 'success');
      renderApp();
    });

    openModal('opportunity-modal');
  }

  /* ------------------------------------------------------------------------
     Post / Edit Opportunity Modal (Company)
     ------------------------------------------------------------------------ */
  function openPostOpportunityModal(oppToEdit) {
    const isEdit = Boolean(oppToEdit);
    document.getElementById('post-opp-title').textContent = isEdit ? 'Edit Opportunity' : 'Post New Opportunity';
    document.getElementById('post-opp-submit').textContent = isEdit ? 'Save Changes' : 'Publish Opportunity';
    document.getElementById('opp-edit-id').value = isEdit ? oppToEdit.id : '';
    document.getElementById('opp-title').value = isEdit ? oppToEdit.title : '';
    document.getElementById('opp-type').value = isEdit ? oppToEdit.type : 'Internship';
    document.getElementById('opp-location').value = isEdit ? oppToEdit.location : '';
    document.getElementById('opp-compensation').value = isEdit ? oppToEdit.compensation : '';
    document.getElementById('opp-deadline').value = isEdit ? oppToEdit.deadline : isoDateOffset(21);
    document.getElementById('opp-status').value = isEdit ? oppToEdit.status : 'active';
    document.getElementById('opp-skills').value = isEdit ? oppToEdit.requiredSkills.join(', ') : '';
    document.getElementById('opp-description').value = isEdit ? oppToEdit.description : '';
    clearFormErrors(document.getElementById('post-opp-form'), 'post-opp-error');
    openModal('post-opp-modal');
  }

  /* ------------------------------------------------------------------------
     Login / Registration View Sync
     ------------------------------------------------------------------------ */
  function syncAuthUI() {
    const isRegister = uiState.authMode === 'register';
    document.getElementById('login-heading').textContent = isRegister
      ? 'Create Account'
      : 'Sign In';
    document.getElementById('login-subheading').textContent = isRegister
      ? 'Enter your name, email, and a strong password.'
      : 'Enter your email and password to open the portal.';
    document.getElementById('auth-submit-btn').textContent = isRegister
      ? 'Create Account'
      : 'Sign In';
    document.getElementById('register-only-fields').hidden = !isRegister;
    clearFormErrors(document.getElementById('auth-form'), 'auth-error');

    document.querySelectorAll('.auth-tab').forEach((t) => {
      const active = t.dataset.authMode === uiState.authMode;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });

    document.querySelectorAll('#auth-role-pills .role-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.role === uiState.authRole);
    });

    const nameLabel = document.getElementById('auth-name-label');
    const skillsGroup = document.getElementById('auth-skills-group');
    const passInput = document.getElementById('auth-password');

    if (uiState.authRole === 'student') {
      nameLabel.textContent = 'Student Full Name';
      skillsGroup.hidden = false;
    } else if (uiState.authRole === 'company') {
      nameLabel.textContent = 'Company / Organization Name';
      skillsGroup.hidden = true;
    } else {
      nameLabel.textContent = 'Faculty Full Name';
      skillsGroup.hidden = true;
    }

    if (passInput) {
      passInput.placeholder = isRegister
        ? 'Min 8 chars (A-Z, a-z, 0-9, symbol)'
        : 'Enter password';
    }

    const creds = DEMO_CREDENTIALS.student;
    document.getElementById('auth-demo-creds').textContent = `${creds.email} / ${creds.pass}`;
    document.getElementById('auth-demo-hint').hidden = isRegister;

    const strengthBox = document.getElementById('password-strength-box');
    if (strengthBox) {
      strengthBox.hidden = !isRegister;
      if (isRegister) {
        updatePasswordStrengthUI(passInput?.value || '');
      }
    }
  }

  function showAuthModal(mode = 'login', role = 'student') {
    uiState.authMode = mode;
    uiState.authRole = role;
    state.currentUserId = null;
    persist();
    document.getElementById('auth-form')?.reset();
    renderApp();
  }

  /* ------------------------------------------------------------------------
     Notifications Drawer
     ------------------------------------------------------------------------ */
  function openNotificationsDrawer() {
    const user = getCurrentUser();
    if (!user) return;
    const myNotifs = state.notifications.filter((n) => n.userId === user.id);
    const listEl = document.getElementById('notif-list');
    const unread = myNotifs.filter((n) => !n.read).length;

    document.getElementById('notif-subtitle').textContent =
      unread > 0 ? `${unread} unread notification${unread === 1 ? '' : 's'}` : 'All caught up';

    if (myNotifs.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding:28px 16px;">
          <h3>No notifications yet</h3>
          <p>Updates about matching roles and application statuses will appear here.</p>
        </div>
      `;
    } else {
      listEl.innerHTML = myNotifs
        .map(
          (n) => `
          <div class="notif-item ${n.read ? '' : 'unread'}" data-notif-id="${escapeHtml(n.id)}">
            <div class="notif-item-title">${escapeHtml(n.title)}</div>
            <div class="notif-item-body">${escapeHtml(n.body)}</div>
            <div class="notif-item-time">${escapeHtml(n.time)}</div>
          </div>
        `
        )
        .join('');
    }

    listEl.querySelectorAll('[data-notif-id]').forEach((item) => {
      item.addEventListener('click', () => {
        const target = state.notifications.find((n) => n.id === item.dataset.notifId);
        if (target && !target.read) {
          target.read = true;
          persist();
          openNotificationsDrawer();
          renderNavbar();
        }
      });
    });

    openModal('notif-drawer');
  }

  /* ------------------------------------------------------------------------
     Global Event Listeners (Modals, Auth, Post Opp, Footer)
     ------------------------------------------------------------------------ */
  function bindGlobalStaticEvents() {
    // Modal close buttons
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    // Notifications drawer close & mark read
    document.getElementById('btn-close-notif').addEventListener('click', () => closeModal('notif-drawer'));
    document.getElementById('notif-drawer').addEventListener('click', (e) => {
      if (e.target.id === 'notif-drawer') closeModal('notif-drawer');
    });
    document.getElementById('btn-mark-all-read').addEventListener('click', () => {
      const user = getCurrentUser();
      if (!user) return;
      state.notifications.forEach((n) => {
        if (n.userId === user.id) n.read = true;
      });
      persist();
      openNotificationsDrawer();
      renderNavbar();
    });

    // Brand Home click
    document.getElementById('brand-home').addEventListener('click', (e) => {
      e.preventDefault();
      const user = getCurrentUser();
      if (user) {
        uiState.activeTab = getDefaultTabForRole(user.role);
        renderApp();
      }
    });

    function handleResetDemo() {
      state = resetState();
      uiState.activeTab = null;
      uiState.filters = {
        query: '',
        type: 'all',
        location: 'all',
        company: 'all',
        onlyMatched: false,
        onlyOpen: false,
        onlyEndorsed: false
      };
      document.getElementById('auth-form')?.reset();
      showToast('Demo portal data restored to initial state.', 'success');
      renderApp();
    }

    // Footer & Login utility buttons
    document.getElementById('btn-reset-demo')?.addEventListener('click', handleResetDemo);

    // Login view tabs, role pills & demo buttons
    document.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        uiState.authMode = tab.dataset.authMode;
        syncAuthUI();
      });
    });

    document.querySelectorAll('[data-auth-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('auth-skills');
        if (!input) return;
        const skill = btn.dataset.authSkill;
        const current = input.value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (!current.some((s) => s.toLowerCase() === skill.toLowerCase())) {
          current.push(skill);
          input.value = current.join(', ');
          clearFieldError(input);
        }
      });
    });

    document.querySelectorAll('#auth-role-pills .role-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        uiState.authRole = pill.dataset.role;
        syncAuthUI();
      });
    });

    document.getElementById('btn-fill-demo')?.addEventListener('click', () => {
      const creds = DEMO_CREDENTIALS.student;
      document.getElementById('auth-email').value = creds.email;
      document.getElementById('auth-password').value = creds.pass;
      clearFormErrors(document.getElementById('auth-form'), 'auth-error');
    });

    document.getElementById('btn-toggle-pass')?.addEventListener('click', () => {
      const passInput = document.getElementById('auth-password');
      const btn = document.getElementById('btn-toggle-pass');
      const showing = passInput.type === 'text';
      passInput.type = showing ? 'password' : 'text';
      btn.textContent = showing ? 'Show' : 'Hide';
    });

    document.getElementById('auth-password')?.addEventListener('input', (e) => {
      if (uiState.authMode === 'register') {
        updatePasswordStrengthUI(e.target.value);
      }
    });

    document.querySelectorAll('[data-quick-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = state.users.find((u) => u.id === btn.dataset.quickRole);
        if (!target) return;
        state.currentUserId = target.id;
        uiState.activeTab = getDefaultTabForRole(target.role);
        persist();
        showToast(`Signed in as ${target.name} (${target.role})`, 'success');
        renderApp();
      });
    });

    // Auth form submit
    const authForm = document.getElementById('auth-form');
    bindAutoClearErrors(authForm, 'auth-error');
    authForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      clearFormErrors(authForm, 'auth-error');
      const errBox = document.getElementById('auth-error');
      const emailRes = validateEmailInput(document.getElementById('auth-email').value);
      const rawPassword = document.getElementById('auth-password').value;

      if (uiState.authMode === 'login') {
        const errors = [];
        if (!emailRes.valid) {
          setFieldError('auth-email', emailRes.message);
          errors.push(emailRes.message);
        }
        if (!rawPassword) {
          setFieldError('auth-password', 'Password is required.');
          errors.push('Password is required.');
        }
        if (errors.length > 0) {
          errBox.textContent = errors[0];
          errBox.hidden = false;
          authForm.querySelector('.is-invalid')?.focus();
          return;
        }

        const existingUser = state.users.find(
          (u) => u.email.toLowerCase() === emailRes.value
        );

        if (existingUser) {
          if (existingUser.password !== rawPassword) {
            setFieldError('auth-password', 'Incorrect password for this account.');
            errBox.textContent = 'Incorrect password for this account.';
            errBox.hidden = false;
            return;
          }
          state.currentUserId = existingUser.id;
          uiState.activeTab = getDefaultTabForRole(existingUser.role);
          persist();
          showToast(`Welcome back, ${existingUser.name}!`, 'success');
          renderApp();
          return;
        }

        // Pure frontend instant sign-in for new emails (no backend needed)
        const strongCheck = validatePasswordInput(rawPassword);
        if (!strongCheck.valid) {
          setFieldError('auth-password', strongCheck.message);
          errBox.textContent = strongCheck.message;
          errBox.hidden = false;
          authForm.querySelector('.is-invalid')?.focus();
          return;
        }

        const rawLocal = emailRes.value.split('@')[0].replace(/[._-]+/g, ' ').trim();
        const derivedName =
          rawLocal
            .split(/\s+/)
            .filter(Boolean)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ') || 'Student User';

        const instantUser = {
          id: `u-${Date.now()}`,
          role: 'student',
          name: derivedName,
          email: emailRes.value,
          password: strongCheck.value,
          extra: 'Student',
          skills: ['HTML', 'CSS', 'JavaScript'],
          bio: ''
        };

        state.users.push(instantUser);
        state.currentUserId = instantUser.id;
        uiState.activeTab = getDefaultTabForRole('student');
        persist();
        showToast(`Signed in as ${instantUser.name}!`, 'success');
        renderApp();
        return;
      }

      // Create Account flow (Name, Email/Gmail, Strong Password, Student Skills)
      const nameRes = validateNameInput(document.getElementById('auth-name').value, uiState.authRole);
      const passRes = validatePasswordInput(rawPassword);
      const skillsRes =
        uiState.authRole === 'student'
          ? parseAndValidateSkills(document.getElementById('auth-skills').value, { required: true })
          : { valid: true, value: [] };

      const errors = [];
      if (!nameRes.valid) {
        setFieldError('auth-name', nameRes.message);
        errors.push(nameRes.message);
      }
      if (!skillsRes.valid) {
        setFieldError('auth-skills', skillsRes.message);
        errors.push(skillsRes.message);
      }
      if (!emailRes.valid) {
        setFieldError('auth-email', emailRes.message);
        errors.push(emailRes.message);
      }
      if (!passRes.valid) {
        setFieldError('auth-password', passRes.message);
        errors.push(passRes.message);
      }

      if (errors.length > 0) {
        errBox.textContent = errors[0];
        errBox.hidden = false;
        authForm.querySelector('.is-invalid')?.focus();
        return;
      }

      const existingAccount = state.users.find(
        (u) => u.email.toLowerCase() === emailRes.value
      );
      if (existingAccount) {
        if (existingAccount.password !== passRes.value) {
          setFieldError('auth-password', 'Account exists. Enter its matching password to sign in.');
          errBox.textContent = 'This email already exists. Enter its password to sign in.';
          errBox.hidden = false;
          return;
        }
        state.currentUserId = existingAccount.id;
        uiState.activeTab = getDefaultTabForRole(existingAccount.role);
        persist();
        showToast(`Account exists — signed in as ${existingAccount.name}!`, 'success');
        renderApp();
        return;
      }

      const defaultExtra =
        uiState.authRole === 'student'
          ? 'Student'
          : uiState.authRole === 'company'
          ? 'Industry Partner'
          : 'College Faculty';

      const newUser = {
        id: `u-${Date.now()}`,
        role: uiState.authRole,
        name: nameRes.value,
        email: emailRes.value,
        password: passRes.value,
        extra: defaultExtra,
        skills: skillsRes.value,
        bio: ''
      };

      state.users.push(newUser);
      state.currentUserId = newUser.id;
      uiState.activeTab = getDefaultTabForRole(newUser.role);
      pushNotification(
        newUser.id,
        'Welcome to EDULINKERS',
        `Your ${newUser.role} account is active. Explore matched opportunities and workflows.`
      );
      persist();
      showToast(`Account created! Welcome, ${newUser.name}.`, 'success');
      renderApp();
    });

    // Post / Edit Opportunity Form Submit
    const postOppForm = document.getElementById('post-opp-form');
    bindAutoClearErrors(postOppForm, 'post-opp-error');
    postOppForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      clearFormErrors(postOppForm, 'post-opp-error');
      const user = getCurrentUser();
      if (!user || user.role !== 'company') return;

      const errBox = document.getElementById('post-opp-error');
      const editId = document.getElementById('opp-edit-id').value;
      const titleRes = validateTextField(document.getElementById('opp-title').value, 'Opportunity title', {
        min: 3,
        max: 100
      });
      const type = document.getElementById('opp-type').value;
      const locRes = validateTextField(document.getElementById('opp-location').value, 'Location', {
        min: 2,
        max: 60
      });
      const compRes = validateTextField(document.getElementById('opp-compensation').value, 'Stipend / Compensation', {
        required: false,
        min: 2,
        max: 50,
        mustHaveLetter: false
      });
      const deadline = document.getElementById('opp-deadline').value;
      const status = document.getElementById('opp-status').value;
      const skillsRes = parseAndValidateSkills(document.getElementById('opp-skills').value, { required: true });
      const descRes = validateTextField(document.getElementById('opp-description').value, 'Description', {
        min: 15,
        max: 800
      });

      const errors = [];
      if (!titleRes.valid) {
        setFieldError('opp-title', titleRes.message);
        errors.push(titleRes.message);
      }
      if (!locRes.valid) {
        setFieldError('opp-location', locRes.message);
        errors.push(locRes.message);
      }
      if (!compRes.valid) {
        setFieldError('opp-compensation', compRes.message);
        errors.push(compRes.message);
      }
      if (!deadline) {
        setFieldError('opp-deadline', 'Application deadline is required.');
        errors.push('Application deadline is required.');
      } else if (!editId && status === 'active' && !isDeadlineOpen(deadline)) {
        setFieldError('opp-deadline', 'Active opportunity deadline must be today or a future date.');
        errors.push('Active opportunity deadline must be today or a future date.');
      }
      if (!skillsRes.valid) {
        setFieldError('opp-skills', skillsRes.message);
        errors.push(skillsRes.message);
      }
      if (!descRes.valid) {
        setFieldError('opp-description', descRes.message);
        errors.push(descRes.message);
      }

      if (errors.length > 0) {
        errBox.textContent = errors[0];
        errBox.hidden = false;
        postOppForm.querySelector('.is-invalid')?.focus();
        return;
      }

      const title = titleRes.value;
      const location = locRes.value;
      const compensation = compRes.value;
      const skills = skillsRes.value;
      const description = descRes.value;

      if (editId) {
        const existing = state.opportunities.find((o) => o.id === editId && o.companyId === user.id);
        if (existing) {
          Object.assign(existing, {
            title,
            type,
            location,
            compensation,
            deadline,
            status,
            requiredSkills: skills,
            description
          });
          showToast(`Updated "${title}".`, 'success');
        }
      } else {
        const created = {
          id: `opp-${Date.now()}`,
          companyId: user.id,
          companyName: user.name,
          title,
          type,
          location,
          compensation,
          requiredSkills: skills,
          deadline,
          status,
          endorsedByFaculty: false,
          facultyNote: '',
          description
        };
        state.opportunities.unshift(created);

        // Notify students whose skills match this new posting
        state.users
          .filter((u) => u.role === 'student')
          .forEach((stu) => {
            const m = evaluateSkillMatch(stu.skills, skills);
            if (m.isMatch) {
              pushNotification(
                stu.id,
                `New ${m.matchScore}% Skill Match`,
                `${user.name} posted "${title}" (${type}) matching your skills.`
              );
            }
          });
        showToast(`Published "${title}"!`, 'success');
      }

      persist();
      closeModal('post-opp-modal');
      renderApp();
    });
  }

  /* ------------------------------------------------------------------------
     Main Render Loop
     ------------------------------------------------------------------------ */
  function renderApp() {
    const user = getCurrentUser();
    const root = document.getElementById('app-root');

    if (!user) {
      renderNavbar();
      showLoginView();
      return;
    }

    showPortalView();
    renderNavbar();

    if (user.role === 'student') {
      root.innerHTML = renderStudentDashboard(user);
      bindStudentEvents(user);
    } else if (user.role === 'company') {
      root.innerHTML = renderCompanyDashboard(user);
      bindCompanyEvents(user);
    } else {
      root.innerHTML = renderFacultyDashboard(user);
      bindFacultyEvents(user);
    }
  }

  bindGlobalStaticEvents();
  renderApp();
})();
