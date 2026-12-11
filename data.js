/**
 * EDULINKERS — Seed Data & LocalStorage Persistence Layer
 * Implements storage for Users, Opportunities, Applications, and Notifications.
 */
(function (global) {
  const STORAGE_KEY = 'edulinkers_portal_state_v2';

  /**
   * Returns YYYY-MM-DD shifted by `offsetDays` from today.
   */
  function isoDateOffset(offsetDays) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function createSeedState() {
    const users = [
      {
        id: 'u-stu-1',
        role: 'student',
        name: 'Kabilan .E',
        email: 'kabilan@student.edu',
        password: 'Edu@2026',
        extra: '26CS313 · B.E CSE (3rd Year)',
        skills: ['HTML', 'CSS', 'JavaScript', 'Python', 'Flask', 'MySQL'],
        bio: 'Computer Science undergraduate passionate about full-stack web applications and academia–industry software tooling.',
        portfolio: 'github.com/kabilan-cs313'
      },
      {
        id: 'u-stu-2',
        role: 'student',
        name: 'Hariharan .T',
        email: 'hariharan@student.edu',
        password: 'Edu@2026',
        extra: '26CS250 · B.E CSE (3rd Year)',
        skills: ['Python', 'Flask', 'MySQL', 'REST APIs', 'Git'],
        bio: 'Backend developer focused on database architecture, authentication workflows, and Flask APIs.',
        portfolio: 'github.com/hariharan-250'
      },
      {
        id: 'u-stu-3',
        role: 'student',
        name: 'Heerthick Rajan .C',
        email: 'heerthick@student.edu',
        password: 'Edu@2026',
        extra: '26CS286 · B.E CSE (3rd Year)',
        skills: ['Python', 'Data Structures', 'SQL', 'Testing', 'Figma'],
        bio: 'Focused on algorithmic skill-matching logic, QA test plans, and clean user workflows.',
        portfolio: 'github.com/heerthick-286'
      },
      {
        id: 'u-comp-1',
        role: 'company',
        name: 'Zoho Campus Labs',
        email: 'hr@zoholabs.in',
        password: 'Edu@2026',
        extra: 'Enterprise SaaS · Chennai',
        industry: 'Enterprise Software & Cloud',
        location: 'Chennai, Tamil Nadu',
        website: 'zoho.com/campus',
        bio: 'Partnering with engineering colleges for product engineering internships, capstone projects, and early-career hiring.'
      },
      {
        id: 'u-comp-2',
        role: 'company',
        name: 'AstraCloud Systems',
        email: 'talent@astracloud.io',
        password: 'Edu@2026',
        extra: 'Cloud & AI Infrastructure · Bengaluru',
        industry: 'Cloud Infrastructure',
        location: 'Bengaluru, Karnataka',
        website: 'astracloud.io/careers',
        bio: 'Building resilient cloud observability tools and mentoring student engineers through live industry sprints.'
      },
      {
        id: 'u-comp-3',
        role: 'company',
        name: 'Freshworks Spark Lab',
        email: 'campus@freshworksspark.in',
        password: 'Edu@2026',
        extra: 'Product Engineering · Chennai',
        industry: 'Customer Experience SaaS',
        location: 'Chennai, Tamil Nadu',
        website: 'freshworks.com/company/careers',
        bio: 'Collaborating with final and pre-final year students on frontend engineering, UI systems, and AI support workflows.'
      },
      {
        id: 'u-comp-4',
        role: 'company',
        name: 'Kovai FinTech Innovations',
        email: 'hiring@kovaifintech.in',
        password: 'Edu@2026',
        extra: 'FinTech & Data Engineering · Coimbatore',
        industry: 'Financial Technology',
        location: 'Coimbatore, Tamil Nadu',
        website: 'kovaifintech.in/campus',
        bio: 'Partnering with engineering departments on secure payment APIs, data analytics dashboards, and summer internships.'
      },
      {
        id: 'u-fac-1',
        role: 'faculty',
        name: 'Dr. Meenakshi Sundaram',
        email: 'faculty@college.edu',
        password: 'Edu@2026',
        extra: 'Placement & Industry Cell · Dept. of CSE',
        bio: 'Coordinating industry-sponsored projects, internship readiness, and campus recruitment partnerships.'
      }
    ];

    const opportunities = [
      {
        id: 'opp-101',
        companyId: 'u-comp-1',
        companyName: 'Zoho Campus Labs',
        title: 'Full-Stack Web Developer Intern',
        type: 'Internship',
        location: 'Chennai / Hybrid',
        compensation: '₹22,000 / month',
        requiredSkills: ['HTML', 'CSS', 'JavaScript', 'Python', 'Flask', 'MySQL'],
        deadline: isoDateOffset(21),
        status: 'active',
        endorsedByFaculty: true,
        facultyNote: 'Recommended for 3rd-year CSE students completing web & database coursework.',
        description: 'Build internal developer portals and customer workflow modules using HTML, CSS, JavaScript, and Python/Flask backed by MySQL.'
      },
      {
        id: 'opp-102',
        companyId: 'u-comp-2',
        companyName: 'AstraCloud Systems',
        title: 'Cloud API & Automation Industry Project',
        type: 'Project',
        location: 'Remote',
        compensation: '₹15,000 Project Grant',
        requiredSkills: ['Python', 'REST APIs', 'Docker', 'SQL', 'Git'],
        deadline: isoDateOffset(14),
        status: 'active',
        endorsedByFaculty: true,
        facultyNote: 'Counts toward 6th-semester industry capstone credit.',
        description: 'Collaborate with AstraCloud SRE mentors to build an automated service health dashboard and REST endpoint monitor.'
      },
      {
        id: 'opp-103',
        companyId: 'u-comp-1',
        companyName: 'Zoho Campus Labs',
        title: 'UI/UX & Frontend Engineering Trainee',
        type: 'Job',
        location: 'Chennai',
        compensation: '₹6.5 LPA',
        requiredSkills: ['HTML', 'CSS', 'JavaScript', 'Figma', 'Accessibility'],
        deadline: isoDateOffset(30),
        status: 'active',
        endorsedByFaculty: false,
        facultyNote: '',
        description: 'Design and implement responsive, accessible enterprise interfaces in close collaboration with product designers.'
      },
      {
        id: 'opp-104',
        companyId: 'u-comp-2',
        companyName: 'AstraCloud Systems',
        title: 'QA & Automated Testing Intern',
        type: 'Internship',
        location: 'Bengaluru / Hybrid',
        compensation: '₹18,000 / month',
        requiredSkills: ['Python', 'Testing', 'SQL', 'Git'],
        deadline: isoDateOffset(18),
        status: 'active',
        endorsedByFaculty: false,
        facultyNote: '',
        description: 'Author integration test suites, verify API contracts, and track defect resolution across sprint releases.'
      },
      {
        id: 'opp-105',
        companyId: 'u-comp-2',
        companyName: 'AstraCloud Systems',
        title: 'Embedded Firmware & RTOS Project',
        type: 'Project',
        location: 'Coimbatore',
        compensation: '₹12,000 Stipend',
        requiredSkills: ['Embedded C', 'RTOS', 'UART', 'Verilog'],
        deadline: isoDateOffset(25),
        status: 'active',
        endorsedByFaculty: false,
        facultyNote: '',
        description: 'Develop low-power telemetry firmware for industrial IoT edge gateways.'
      },
      {
        id: 'opp-106',
        companyId: 'u-comp-1',
        companyName: 'Zoho Campus Labs',
        title: 'Backend Python Intern (Closed Batch)',
        type: 'Internship',
        location: 'Chennai',
        compensation: '₹20,000 / month',
        requiredSkills: ['Python', 'Flask', 'MySQL'],
        deadline: isoDateOffset(10),
        status: 'closed',
        endorsedByFaculty: false,
        facultyNote: '',
        description: 'Positions for this winter batch have been filled and the listing is marked closed.'
      },
      {
        id: 'opp-107',
        companyId: 'u-comp-2',
        companyName: 'AstraCloud Systems',
        title: 'Data Pipeline Sprint (Deadline Passed)',
        type: 'Project',
        location: 'Remote',
        compensation: '₹10,000 Grant',
        requiredSkills: ['Python', 'SQL', 'HTML'],
        deadline: isoDateOffset(-4),
        status: 'active',
        endorsedByFaculty: false,
        facultyNote: '',
        description: 'Sample expired listing to verify deadline validation before application submission.'
      },
      {
        id: 'opp-108',
        companyId: 'u-comp-3',
        companyName: 'Freshworks Spark Lab',
        title: 'Frontend React & UI Systems Intern',
        type: 'Internship',
        location: 'Chennai / Hybrid',
        compensation: '₹25,000 / month',
        requiredSkills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'],
        deadline: isoDateOffset(24),
        status: 'active',
        endorsedByFaculty: true,
        facultyNote: 'Top-rated product internship for web engineering tracks.',
        description: 'Build reusable design system components and interactive customer analytics widgets for SaaS dashboards.'
      },
      {
        id: 'opp-109',
        companyId: 'u-comp-4',
        companyName: 'Kovai FinTech Innovations',
        title: 'Junior Python & MySQL Backend Engineer',
        type: 'Job',
        location: 'Coimbatore',
        compensation: '₹5.8 LPA',
        requiredSkills: ['Python', 'Flask', 'MySQL', 'REST APIs', 'Git'],
        deadline: isoDateOffset(28),
        status: 'active',
        endorsedByFaculty: false,
        facultyNote: '',
        description: 'Develop high-reliability transaction APIs, database migrations, and automated reconciliation reports.'
      }
    ];

    const applications = [
      {
        id: 'app-201',
        opportunityId: 'opp-101',
        studentId: 'u-stu-1',
        status: 'Shortlisted',
        matchScore: 100,
        note: 'Excited to contribute full-stack Python/Flask and responsive frontend skills.',
        submittedAt: isoDateOffset(-3),
        updatedAt: isoDateOffset(-1)
      },
      {
        id: 'app-202',
        opportunityId: 'opp-102',
        studentId: 'u-stu-2',
        status: 'Under Review',
        matchScore: 80,
        note: 'Built REST APIs and MySQL schemas in academic projects.',
        submittedAt: isoDateOffset(-2),
        updatedAt: isoDateOffset(-1)
      },
      {
        id: 'app-203',
        opportunityId: 'opp-104',
        studentId: 'u-stu-3',
        status: 'Accepted',
        matchScore: 75,
        note: 'Prepared structured manual & automated test plans for SIH26044.',
        submittedAt: isoDateOffset(-5),
        updatedAt: isoDateOffset(0)
      }
    ];

    const notifications = [
      {
        id: 'n-1',
        userId: 'u-stu-1',
        title: 'Application Shortlisted',
        body: 'Zoho Campus Labs shortlisted your application for Full-Stack Web Developer Intern.',
        time: '2 hours ago',
        read: false
      },
      {
        id: 'n-2',
        userId: 'u-stu-1',
        title: 'Faculty Endorsed Opportunity',
        body: 'Dr. Meenakshi Sundaram endorsed "Cloud API & Automation Industry Project" for CSE students.',
        time: 'Yesterday',
        read: false
      },
      {
        id: 'n-3',
        userId: 'u-comp-1',
        title: 'High-Match Candidate Applied',
        body: 'Kabilan .E (100% skill match) applied for Full-Stack Web Developer Intern.',
        time: '1 day ago',
        read: false
      },
      {
        id: 'n-4',
        userId: 'u-fac-1',
        title: 'Industry Placement Update',
        body: 'Heerthick Rajan .C was accepted for QA & Automated Testing Intern at AstraCloud Systems.',
        time: 'Today',
        read: false
      }
    ];

    return {
      currentUserId: null,
      users,
      opportunities,
      applications,
      notifications
    };
  }

  const WINDOW_NAME_PREFIX = 'EDULINKERS_STATE:';

  function readWindowNameState() {
    try {
      if (typeof window.name === 'string' && window.name.startsWith(WINDOW_NAME_PREFIX)) {
        const parsed = JSON.parse(window.name.slice(WINDOW_NAME_PREFIX.length));
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.opportunities)) {
          return parsed;
        }
      }
    } catch (err) {
      // Ignore malformed window.name
    }
    return null;
  }

  function writeWindowNameState(state) {
    try {
      window.name = WINDOW_NAME_PREFIX + JSON.stringify(state);
    } catch (err) {
      // Ignore window.name serialization errors
    }
  }

  function loadState() {
    const windowState = readWindowNameState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.opportunities)) {
          // If localStorage has no active session (e.g., strict file:// isolation), prefer window.name session
          if (!parsed.currentUserId && windowState && windowState.currentUserId) {
            saveState(windowState);
            return windowState;
          }
          return parsed;
        }
      }
    } catch (err) {
      // Fall back to window.name or seed state
    }

    if (windowState) {
      saveState(windowState);
      return windowState;
    }

    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  function saveState(state) {
    writeWindowNameState(state);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      // Ignore quota errors in private browsing
    }
  }

  function resetState() {
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  global.EduData = {
    loadState,
    saveState,
    resetState,
    isoDateOffset
  };
})(window);
