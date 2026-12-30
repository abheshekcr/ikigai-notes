/* ==========================================================================
   Ikigai Notes — App Logic (Offline-First, Zero Dependencies)
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'ikigai-notes-v1';
  const DELETED_KEY = 'ikigai-deleted-v1';
  const SYNC_KEY = 'ikigai-sync-v1';
  const THEME_KEY = 'ikigai-theme';
  const GIST_FILENAME = 'ikigai-notes-sync.json';
  const GIST_DESCRIPTION = 'Ikigai Notes Sync Data (private)';
  const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

  const PILLARS = [
    {
      id: 'love',
      label: 'What I Love',
      short: 'Love',
      eyebrow: 'Pillar 1 · Passion & Joy',
      tagline: 'Something that you love doing — what energizes you and makes time disappear.',
      colorVar: 'var(--love)',
      prompts: [
        'What activity makes you lose track of time completely?',
        'What would you still do on a Sunday morning even if nobody paid you?',
        'What topics do you naturally read, watch, or talk about for hours?',
        'When did you last feel genuinely alive and energized after finishing something?',
        'What childhood curiosity still quietly excites you today?'
      ]
    },
    {
      id: 'good',
      label: "What I'm Good At",
      short: 'Good At',
      eyebrow: 'Pillar 2 · Craft & Strengths',
      tagline: 'Something you are good at — skills, instincts, and things others rely on you for.',
      colorVar: 'var(--good)',
      prompts: [
        'What do friends, family, or coworkers most often ask you for help with?',
        'Which tasks feel effortless to you but seem difficult for most people?',
        'What skill have you quietly improved over the last 3 years?',
        'What compliments do you receive again and again?',
        'When things get messy or stressful, what strength do you naturally lean on?'
      ]
    },
    {
      id: 'paid',
      label: 'Paid For',
      short: 'Paid For',
      eyebrow: 'Pillar 3 · Value & Livelihood',
      tagline: 'Something you can get paid for — skills, products, or outcomes people invest in.',
      colorVar: 'var(--paid)',
      prompts: [
        'Which of your skills would a business or individual happily pay for today?',
        'What results have you helped create that saved someone time, money, or stress?',
        'What roles, freelance services, or digital products align with your experience?',
        'If you had to earn ₹10,000 / $100 independently next month, how would you do it?',
        'Which paid work have you seen others do that made you think “I could do that better”?'
      ]
    },
    {
      id: 'need',
      label: 'People Want',
      short: 'Want',
      eyebrow: 'Pillar 4 · Needs & Contribution',
      tagline: 'Something people want — real problems, desires, and gaps around you.',
      colorVar: 'var(--need)',
      prompts: [
        'What frustration do you hear people complain about over and over?',
        'Who around you is overwhelmed, stuck, or confused — and what would help them?',
        'What problem do you wish someone had solved for you two years ago?',
        'What change in your community or industry feels genuinely overdue?',
        'What small improvement would make someone’s daily life noticeably better?'
      ]
    }
  ];

  const PILLAR_MAP = Object.fromEntries(PILLARS.map((p) => [p.id, p]));

  const OVERLAP_DEFS = [
    {
      id: 'passion',
      title: 'Passion',
      desc: 'Love + Good At',
      pillars: ['love', 'good']
    },
    {
      id: 'mission',
      title: 'Mission',
      desc: 'Love + People Want',
      pillars: ['love', 'need']
    },
    {
      id: 'profession',
      title: 'Profession',
      desc: 'Good At + Paid For',
      pillars: ['good', 'paid']
    },
    {
      id: 'vocation',
      title: 'Vocation',
      desc: 'Paid For + People Want',
      pillars: ['paid', 'need']
    }
  ];

  const STOP_WORDS = new Set([
    'about', 'above', 'after', 'again', 'against', 'always', 'because', 'before',
    'being', 'below', 'between', 'could', 'doing', 'during', 'every', 'first',
    'found', 'great', 'having', 'helps', 'ideas', 'just', 'known', 'learn',
    'like', 'liked', 'likes', 'little', 'loved', 'loves', 'makes', 'making',
    'maybe', 'might', 'money', 'month', 'more', 'most', 'much', 'need', 'needs',
    'never', 'notes', 'other', 'others', 'people', 'person', 'really', 'right',
    'should', 'since', 'small', 'some', 'someone', 'something', 'start', 'still',
    'stuff', 'their', 'them', 'then', 'there', 'these', 'thing', 'things',
    'think', 'this', 'those', 'though', 'through', 'times', 'today', 'want',
    'wants', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'with',
    'without', 'work', 'working', 'would', 'year', 'years', 'your', 'yourself',
    'from', 'into', 'over', 'also', 'have', 'been', 'will', 'that', 'they',
    'good', 'love', 'paid', 'free', 'feel', 'feels', 'very', 'only',
    'down', 'away', 'back', 'around', 'within', 'until', 'hours', 'minutes',
    'days', 'week', 'often', 'gladly', 'quickly', 'easily', 'take', 'give',
    'keep', 'know', 'find', 'look', 'show', 'tell', 'many', 'same', 'next',
    'part', 'once', 'long', 'even', 'able', 'does', 'done', 'ways', 'turn',
    'turns', 'walk', 'breaking', 'spotting', 'anyone', 'friends', 'actually',
    'whether', 'better', 'save', 'step', 'track', 'lose', 'grasp', 'click'
  ]);

  const SAMPLE_NOTES = [
    {
      id: 'sample-1',
      pillar: 'love',
      linkedPillars: ['good', 'paid', 'need'],
      title: 'Breaking down complex topics into simple visuals',
      body: 'I lose track of time sketching diagrams and explaining confusing ideas so anyone can grasp them in minutes. Friends keep saying it finally clicks when I walk them through it.',
      tags: ['teaching', 'clarity', 'visual'],
      strength: 5,
      pinned: true,
      createdAt: Date.now() - 86400000 * 3,
      updatedAt: Date.now() - 86400000 * 3
    },
    {
      id: 'sample-2',
      pillar: 'good',
      linkedPillars: ['paid'],
      title: 'Spotting patterns and organizing messy systems',
      body: 'Whether it is spreadsheets, project notes, or workflows, I naturally untangle clutter into clean step-by-step systems that save hours every week.',
      tags: ['systems', 'clarity'],
      strength: 4,
      pinned: false,
      createdAt: Date.now() - 86400000 * 2,
      updatedAt: Date.now() - 86400000 * 2
    },
    {
      id: 'sample-3',
      pillar: 'paid',
      linkedPillars: ['need'],
      title: 'Practical workshops & lightweight digital tools',
      body: 'Small teams and solo professionals gladly pay for focused templates, guides, or coaching that remove repetitive stress and speed up their work.',
      tags: ['workshops', 'tools'],
      strength: 4,
      pinned: false,
      createdAt: Date.now() - 86400000,
      updatedAt: Date.now() - 86400000
    },
    {
      id: 'sample-4',
      pillar: 'need',
      linkedPillars: ['love'],
      title: 'Calm, distraction-free ways to learn and decide',
      body: 'People feel overwhelmed by endless feeds and conflicting advice. They want simple, honest frameworks and teaching they can actually use right away.',
      tags: ['clarity', 'teaching'],
      strength: 5,
      pinned: false,
      createdAt: Date.now() - 3600000 * 6,
      updatedAt: Date.now() - 3600000 * 6
    }
  ];

  // App State
  let notes = loadNotes();
  let deletedIds = loadDeletedIds();
  let syncConfig = loadSyncConfig();
  let isSyncing = false;
  let syncDebounceTimer = null;
  let lastAutoSyncAttempt = 0;
  let currentView = 'overview';
  let searchQuery = '';
  let sectionFilter = 'all'; // 'all' | 'pinned' | 'linked'
  let promptIndices = { love: 0, good: 0, paid: 0, need: 0 };
  let editorState = {
    id: null,
    pillar: 'love',
    linked: new Set(),
    strength: 3,
    pinned: false
  };
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let lastDeleted = null;

  // DOM References
  const mainContent = document.getElementById('main-content');
  const searchStrip = document.getElementById('search-strip');
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  const fabBtn = document.getElementById('fab-new-note');
  const noteModal = document.getElementById('note-modal');
  const noteForm = document.getElementById('note-form');
  const backupModal = document.getElementById('backup-modal');
  const toastEl = document.getElementById('toast');
  const toastMsg = document.getElementById('toast-message');
  const toastAction = document.getElementById('toast-action');
  const saveIndicator = document.getElementById('save-indicator-desktop');
  const syncBtnDesktop = document.getElementById('btn-sync-desktop');
  const syncBtnMobile = document.getElementById('btn-sync-mobile');
  const syncDotMobile = document.getElementById('sync-dot-mobile');
  const syncStatusPill = document.getElementById('sync-status-pill');
  const syncSetupPanel = document.getElementById('sync-setup-panel');
  const syncConnectedPanel = document.getElementById('sync-connected-panel');
  const syncTokenInput = document.getElementById('sync-token-input');
  const syncGistInput = document.getElementById('sync-gist-input');
  const syncLastTime = document.getElementById('sync-last-time');
  const syncGistIdLabel = document.getElementById('sync-gist-id-label');
  const syncAutoToggle = document.getElementById('sync-auto-toggle');
  const syncErrorSetup = document.getElementById('sync-error-setup');
  const syncErrorConnected = document.getElementById('sync-error-connected');
  const installBannerBtn = document.getElementById('btn-install-banner');
  const installModalBtn = document.getElementById('btn-install-modal');

  // =========================================================================
  // Storage & Helpers
  // =========================================================================
  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function loadDeletedIds() {
    try {
      const raw = localStorage.getItem(DELETED_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveDeletedIds() {
    try {
      pruneTombstones(deletedIds);
      localStorage.setItem(DELETED_KEY, JSON.stringify(deletedIds));
    } catch {}
  }

  function pruneTombstones(map) {
    const cutoff = Date.now() - TOMBSTONE_TTL_MS;
    for (const [id, ts] of Object.entries(map)) {
      if (!Number.isFinite(ts) || ts < cutoff) delete map[id];
    }
  }

  function loadSyncConfig() {
    try {
      const raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return { token: '', gistId: '', lastSyncedAt: 0, autoSync: true, lastError: '' };
      const p = JSON.parse(raw);
      return {
        token: typeof p.token === 'string' ? p.token : '',
        gistId: typeof p.gistId === 'string' ? p.gistId : '',
        lastSyncedAt: Number(p.lastSyncedAt) || 0,
        autoSync: p.autoSync !== false,
        lastError: ''
      };
    } catch {
      return { token: '', gistId: '', lastSyncedAt: 0, autoSync: true, lastError: '' };
    }
  }

  function saveSyncConfig() {
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify({
        token: syncConfig.token,
        gistId: syncConfig.gistId,
        lastSyncedAt: syncConfig.lastSyncedAt,
        autoSync: syncConfig.autoSync
      }));
    } catch {}
  }

  function saveNotes(options = {}) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      if (!options.skipSync) {
        updateSyncUI();
        scheduleAutoSync();
      }
      if (saveIndicator && !isSyncing) {
        saveIndicator.classList.add('saving');
        const span = saveIndicator.querySelector('span:last-child');
        if (span) span.textContent = syncConfig.token ? 'Saving locally...' : 'Saving...';
        clearTimeout(saveIndicator._t);
        saveIndicator._t = setTimeout(() => {
          saveIndicator.classList.remove('saving');
          updateSyncUI();
        }, 420);
      }
    } catch {
      showToast('Storage full — please export a JSON backup.');
    }
  }

  function makeId() {
    return 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getNotePillars(note) {
    const set = new Set([note.pillar]);
    if (Array.isArray(note.linkedPillars)) {
      for (const p of note.linkedPillars) {
        if (PILLAR_MAP[p]) set.add(p);
      }
    }
    return [...set];
  }

  function noteInPillar(note, pillarId) {
    return note.pillar === pillarId || (Array.isArray(note.linkedPillars) && note.linkedPillars.includes(pillarId));
  }

  function formatDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function parseTags(str) {
    if (!str) return [];
    const seen = new Set();
    return str
      .split(',')
      .map((t) => t.trim().replace(/^#/, '').toLowerCase())
      .filter((t) => t.length > 0 && !seen.has(t) && seen.add(t))
      .slice(0, 8);
  }

  function matchesSearch(note, q) {
    if (!q) return true;
    const needle = q.toLowerCase();
    const hay = [
      note.title || '',
      note.body || '',
      ...(note.tags || []),
      ...getNotePillars(note).map((p) => PILLAR_MAP[p]?.label || '')
    ].join(' ').toLowerCase();
    return hay.includes(needle);
  }

  function sortNotes(list) {
    return [...list].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      const aSpan = getNotePillars(a).length;
      const bSpan = getNotePillars(b).length;
      if (bSpan !== aSpan && currentView === 'overview') return bSpan - aSpan;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }

  // Detect meaningful words/tags appearing across 2+ pillars
  function findSharedThemes() {
    const tokenPillars = new Map();
    for (const note of notes) {
      const notePillars = getNotePillars(note);
      const rawText = `${note.title || ''} ${note.body || ''}`.toLowerCase();
      const words = rawText.match(/[a-z]{4,}/g) || [];
      const uniqueTokens = new Set();
      for (const w of words) {
        if (!STOP_WORDS.has(w)) uniqueTokens.add(w);
      }
      for (const t of note.tags || []) {
        if (t.length >= 3) uniqueTokens.add(t.toLowerCase());
      }
      for (const tok of uniqueTokens) {
        if (!tokenPillars.has(tok)) tokenPillars.set(tok, { pillars: new Set(), count: 0 });
        const entry = tokenPillars.get(tok);
        entry.count += 1;
        for (const p of notePillars) entry.pillars.add(p);
      }
    }

    return [...tokenPillars.entries()]
      .filter(([, info]) => info.pillars.size >= 2)
      .sort((a, b) => b[1].pillars.size - a[1].pillars.size || b[1].count - a[1].count)
      .slice(0, 12)
      .map(([word, info]) => ({
        word,
        pillars: PILLARS.map((p) => p.id).filter((id) => info.pillars.has(id)),
        count: info.count
      }));
  }

  // =========================================================================
  // Theme & Navigation
  // =========================================================================
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#131517' : '#F7F4EE');
    if (currentView === 'overview' && !searchQuery.trim()) renderOverview();
  }

  function setView(view, options = {}) {
    if (view !== 'overview' && !PILLAR_MAP[view]) view = 'overview';
    currentView = view;
    sectionFilter = 'all';

    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.classList.toggle('active', el.dataset.nav === view);
    });

    if (fabBtn) {
      if (PILLAR_MAP[view]) {
        fabBtn.setAttribute('data-pillar', view);
      } else {
        fabBtn.removeAttribute('data-pillar');
      }
    }

    render();
    if (!options.keepScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function updateCounts() {
    const totalEl = document.getElementById('count-side-overview');
    if (totalEl) totalEl.textContent = String(notes.length);

    for (const p of PILLARS) {
      const count = notes.filter((n) => noteInPillar(n, p.id)).length;
      const el = document.getElementById(`count-side-${p.id}`);
      if (el) el.textContent = String(count);
    }
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function render() {
    updateCounts();

    if (searchQuery.trim()) {
      renderSearchResults();
      return;
    }

    if (currentView === 'overview') {
      renderOverview();
    } else {
      renderSection(currentView);
    }
  }

  function renderVennSVG() {
    const counts = {};
    for (const p of PILLARS) {
      counts[p.id] = notes.filter((n) => noteInPillar(n, p.id)).length;
    }
    const centerCount = notes.filter((n) => getNotePillars(n).length >= 3).length;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textCol = isDark ? '#F2EEE7' : '#1F1C18';
    const centerFill = centerCount > 0 ? (isDark ? '#E8C060' : '#B8860B') : textCol;

    return `
      <svg class="venn-svg" viewBox="0 0 380 380" role="img" aria-label="Interactive Ikigai four-circle Venn diagram">
        <defs>
          <radialGradient id="ikigaiGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#E8C060" stop-opacity="${centerCount > 0 ? '0.52' : '0.24'}"/>
            <stop offset="100%" stop-color="#E8C060" stop-opacity="0"/>
          </radialGradient>
        </defs>

        <!-- Top: What I Love -->
        <g class="venn-circle" data-venn-nav="love" tabindex="0" role="button" aria-label="What I Love (${counts.love} notes)">
          <circle cx="190" cy="126" r="98" fill="var(--love)" fill-opacity="${isDark ? '0.26' : '0.20'}" stroke="var(--love)" stroke-opacity="0.58" stroke-width="1.6"/>
        </g>

        <!-- Left: What I'm Good At -->
        <g class="venn-circle" data-venn-nav="good" tabindex="0" role="button" aria-label="What I'm Good At (${counts.good} notes)">
          <circle cx="126" cy="190" r="98" fill="var(--good)" fill-opacity="${isDark ? '0.26' : '0.20'}" stroke="var(--good)" stroke-opacity="0.58" stroke-width="1.6"/>
        </g>

        <!-- Bottom: Paid For -->
        <g class="venn-circle" data-venn-nav="paid" tabindex="0" role="button" aria-label="What I Can Get Paid For (${counts.paid} notes)">
          <circle cx="190" cy="254" r="98" fill="var(--paid)" fill-opacity="${isDark ? '0.26' : '0.20'}" stroke="var(--paid)" stroke-opacity="0.58" stroke-width="1.6"/>
        </g>

        <!-- Right: People Want -->
        <g class="venn-circle" data-venn-nav="need" tabindex="0" role="button" aria-label="What People Want (${counts.need} notes)">
          <circle cx="254" cy="190" r="98" fill="var(--need)" fill-opacity="${isDark ? '0.26' : '0.20'}" stroke="var(--need)" stroke-opacity="0.58" stroke-width="1.6"/>
        </g>

        <!-- Center Ikigai Glow -->
        <circle cx="190" cy="190" r="56" fill="url(#ikigaiGlow)" style="cursor:pointer" data-venn-center="true"/>
        <circle cx="190" cy="190" r="34" fill="var(--surface)" fill-opacity="${isDark ? '0.72' : '0.78'}" stroke="var(--gold)" stroke-opacity="${centerCount > 0 ? '0.75' : '0.35'}" stroke-width="1.4" style="cursor:pointer" data-venn-center="true"/>

        <!-- Overlap Hints -->
        <text x="128" y="128" text-anchor="middle" fill="${textCol}" class="venn-sub-label">Passion</text>
        <text x="252" y="128" text-anchor="middle" fill="${textCol}" class="venn-sub-label">Mission</text>
        <text x="128" y="258" text-anchor="middle" fill="${textCol}" class="venn-sub-label">Prof.</text>
        <text x="252" y="258" text-anchor="middle" fill="${textCol}" class="venn-sub-label">Vocation</text>

        <!-- Pillar Labels & Live Counts (placed clear of inner intersecting arcs) -->
        <text x="190" y="59" text-anchor="middle" fill="var(--love)" class="venn-label-title">Love</text>
        <text x="190" y="83" text-anchor="middle" fill="${textCol}" class="venn-label-count">${counts.love}</text>

        <text x="61" y="182" text-anchor="middle" fill="var(--good)" class="venn-label-title">Good At</text>
        <text x="61" y="209" text-anchor="middle" fill="${textCol}" class="venn-label-count">${counts.good}</text>

        <text x="190" y="309" text-anchor="middle" fill="var(--paid)" class="venn-label-title">Paid For</text>
        <text x="190" y="335" text-anchor="middle" fill="${textCol}" class="venn-label-count">${counts.paid}</text>

        <text x="319" y="182" text-anchor="middle" fill="var(--need)" class="venn-label-title">Want</text>
        <text x="319" y="209" text-anchor="middle" fill="${textCol}" class="venn-label-count">${counts.need}</text>

        <!-- Center Label -->
        <text x="190" y="186" text-anchor="middle" fill="${centerFill}" class="venn-center-label">Ikigai</text>
        <text x="190" y="204" text-anchor="middle" fill="${centerFill}" style="font-size:12px;font-weight:700;pointer-events:none">${centerCount > 0 ? centerCount : '·'}</text>
      </svg>
    `;
  }

  function renderOverview() {
    const counts = Object.fromEntries(
      PILLARS.map((p) => [p.id, notes.filter((n) => noteInPillar(n, p.id)).length])
    );
    const totalLinks = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
    const emptyPillar = PILLARS.find((p) => counts[p.id] === 0);

    const centerNotes = sortNotes(notes.filter((n) => getNotePillars(n).length >= 3));
    const pairOverlaps = OVERLAP_DEFS.map((def) => ({
      ...def,
      notes: notes.filter((n) => def.pillars.every((p) => noteInPillar(n, p)))
    }));
    const sharedThemes = findSharedThemes();

    const pillarCardsHtml = PILLARS.map((p) => {
      const sub = p.tagline.split(' — ')[1] || p.tagline;
      const capSub = sub.charAt(0).toUpperCase() + sub.slice(1);
      return `
      <div class="pillar-card" data-pillar="${p.id}" data-open-section="${p.id}" role="button" tabindex="0">
        <div class="pillar-card-top">
          <span class="pillar-badge">${esc(p.short)}</span>
          <span class="pillar-count">${counts[p.id]}</span>
        </div>
        <h3>${esc(p.label)}</h3>
        <p>${esc(capSub)}</p>
        <div class="pillar-card-foot">
          <span class="pillar-open-link">Open notes &rarr;</span>
          <button type="button" class="pillar-quick-add" data-quick-modal="${p.id}" aria-label="Add note to ${esc(p.label)}" title="Add note">+</button>
        </div>
      </div>
    `;
    }).join('');

    let insightsHtml = '';
    if (notes.length === 0) {
      insightsHtml = `
        <div class="section-block">
          <div class="empty-card">
            <h3>Begin mapping your Ikigai</h3>
            <p>Jot down honest thoughts across all four sections. When an idea connects two or more circles — or shares words across them — it will light up here automatically.</p>
            <div class="empty-actions">
              <button type="button" class="btn-primary" data-quick-modal="love">Write your first note</button>
              <button type="button" class="btn-secondary" id="btn-empty-samples">Try sample notes</button>
            </div>
          </div>
        </div>
      `;
    } else {
      const hasAnyPair = pairOverlaps.some((o) => o.notes.length > 0);
      const centerBlock = centerNotes.length > 0 ? `
        <div class="overlap-card ikigai-gold" style="margin-bottom:12px;">
          <div class="overlap-card-head">
            <span class="overlap-title">✦ Emerging Ikigai Center (${centerNotes.length})</span>
            <span class="overlap-desc">Spans 3–4 pillars</span>
          </div>
          <div class="notes-list">
            ${centerNotes.map((n) => renderNoteCard(n)).join('')}
          </div>
        </div>
      ` : '';

      const themesBlock = sharedThemes.length > 0 ? `
        <div class="section-block">
          <div class="block-header">
            <h2>Recurring Themes Across Pillars</h2>
            <span class="block-sub">Tap a word to explore</span>
          </div>
          <div class="keyword-cloud">
            ${sharedThemes.map((t) => `
              <button type="button" class="keyword-chip" data-search-term="${esc(t.word)}">
                <span>${esc(t.word)}</span>
                <span class="kw-dots" aria-label="Found in ${t.pillars.length} pillars">
                  ${t.pillars.map((pid) => `<span class="kw-dot" style="background:${PILLAR_MAP[pid].colorVar}"></span>`).join('')}
                </span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

      const pairBlock = `
        <div class="overlap-grid">
          ${pairOverlaps.map((o) => `
            <div class="overlap-card">
              <div class="overlap-card-head">
                <span class="overlap-title">
                  <span class="kw-dots">
                    ${o.pillars.map((pid) => `<span class="kw-dot" style="background:${PILLAR_MAP[pid].colorVar}"></span>`).join('')}
                  </span>
                  ${esc(o.title)}
                </span>
                <span class="overlap-desc">${esc(o.desc)} · ${o.notes.length}</span>
              </div>
              ${o.notes.length > 0
                ? `<div class="muted-sm">${o.notes.slice(0, 2).map((n) => `• ${esc(n.title || n.body.slice(0, 56))}`).join('<br/>')}</div>`
                : `<div class="muted-sm">Link a note to both circles to reveal your ${esc(o.title.toLowerCase())}.</div>`
              }
            </div>
          `).join('')}
        </div>
      `;

      insightsHtml = `
        <div class="section-block" id="overlaps-section">
          <div class="block-header">
            <h2>Where Your Circles Meet</h2>
            <span class="block-sub">${hasAnyPair || centerNotes.length ? 'Live overlaps' : 'Link notes across circles'}</span>
          </div>
          ${centerBlock}
          ${pairBlock}
        </div>
        ${themesBlock}
      `;
    }

    const balanceNote = notes.length === 0
      ? 'Start with any pillar'
      : emptyPillar
        ? `Try adding to ${emptyPillar.short}`
        : 'All 4 pillars active';

    mainContent.innerHTML = `
      <div class="hero-intro">
        <h1>Find your Ikigai</h1>
        <p>Capture what you love, what you're good at, what pays, and what people want — and notice where they overlap.</p>
      </div>

      <div class="overview-top-grid">
        <div class="venn-card">
          ${renderVennSVG()}
          <div class="venn-caption">Tap any circle to open its notes · Tap center for overlaps</div>
          <div class="balance-card">
            <div class="balance-header">
              <span>${notes.length} ${notes.length === 1 ? 'note' : 'notes'} total</span>
              <span>${esc(balanceNote)}</span>
            </div>
            <div class="balance-track" aria-hidden="true">
              ${PILLARS.map((p) => {
                const pct = notes.length ? (counts[p.id] / totalLinks) * 100 : 25;
                return `<div class="balance-seg" style="width:${pct}%;background:${p.colorVar};opacity:${counts[p.id] ? 1 : 0.22}"></div>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="pillar-grid">
          ${pillarCardsHtml}
        </div>
      </div>

      ${insightsHtml}
    `;

    // Bind Venn clicks
    mainContent.querySelectorAll('[data-venn-nav]').forEach((el) => {
      el.addEventListener('click', () => setView(el.dataset.vennNav));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setView(el.dataset.vennNav);
        }
      });
    });

    mainContent.querySelectorAll('[data-venn-center]').forEach((el) => {
      el.addEventListener('click', () => {
        const target = document.getElementById('overlaps-section');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else openNoteModal('love');
      });
    });

    mainContent.querySelectorAll('[data-open-section]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-quick-modal]')) return;
        setView(card.dataset.openSection);
      });
      card.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('[data-quick-modal]')) {
          e.preventDefault();
          setView(card.dataset.openSection);
        }
      });
    });

    mainContent.querySelectorAll('[data-quick-modal]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openNoteModal(btn.dataset.quickModal);
      });
    });

    mainContent.querySelectorAll('[data-search-term]').forEach((chip) => {
      chip.addEventListener('click', () => {
        searchQuery = chip.dataset.searchTerm;
        searchInput.value = searchQuery;
        searchClear.hidden = false;
        searchStrip.classList.add('open');
        render();
      });
    });

    mainContent.querySelectorAll('[data-note-id]').forEach((card) => {
      card.addEventListener('click', () => openEditModal(card.dataset.noteId));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openEditModal(card.dataset.noteId);
        }
      });
    });

    const sampleBtn = document.getElementById('btn-empty-samples');
    if (sampleBtn) sampleBtn.addEventListener('click', loadSampleNotes);
  }

  function renderSection(pillarId) {
    const p = PILLAR_MAP[pillarId];
    const allInPillar = notes.filter((n) => noteInPillar(n, pillarId));
    const filtered = sortNotes(allInPillar.filter((n) => {
      if (sectionFilter === 'pinned') return Boolean(n.pinned);
      if (sectionFilter === 'linked') return getNotePillars(n).length >= 2;
      return true;
    }));

    const promptText = p.prompts[promptIndices[pillarId] % p.prompts.length];

    mainContent.innerHTML = `
      <div data-pillar="${p.id}">
        <div class="section-hero">
          <div class="section-hero-top">
            <div>
              <div class="section-eyebrow">${esc(p.eyebrow)}</div>
              <h1>${esc(p.label)}</h1>
              <p>${esc(p.tagline)}</p>
            </div>
            <span class="section-count-pill">${allInPillar.length} ${allInPillar.length === 1 ? 'note' : 'notes'}</span>
          </div>

          <div class="prompt-bar">
            <span class="prompt-text">“${esc(promptText)}”</span>
            <div class="prompt-actions">
              <button type="button" class="prompt-btn" id="btn-next-prompt" title="Another question">Next</button>
              <button type="button" class="prompt-btn" id="btn-use-prompt" title="Start a note with this question">Reflect</button>
            </div>
          </div>
        </div>

        <form class="quick-capture" id="quick-capture-form">
          <input type="text" id="quick-capture-input" placeholder="Quick note for ${esc(p.label === 'What I Love' ? 'what you love' : p.label === "What I'm Good At" ? "what you're good at" : p.label === 'Paid For' ? 'what pays' : 'what people want')}..." autocomplete="off" />
          <button type="submit" class="quick-add-btn">Add</button>
        </form>

        ${allInPillar.length > 0 ? `
          <div class="filter-row">
            <div class="chip-group">
              <button type="button" class="filter-chip ${sectionFilter === 'all' ? 'active' : ''}" data-filter="all">All (${allInPillar.length})</button>
              <button type="button" class="filter-chip ${sectionFilter === 'linked' ? 'active' : ''}" data-filter="linked">Cross-linked (${allInPillar.filter((n) => getNotePillars(n).length >= 2).length})</button>
              <button type="button" class="filter-chip ${sectionFilter === 'pinned' ? 'active' : ''}" data-filter="pinned">Pinned (${allInPillar.filter((n) => n.pinned).length})</button>
            </div>
            <button type="button" class="btn-ghost" id="btn-full-editor" style="font-size:0.78rem;padding:5px 10px;">+ Detailed note</button>
          </div>
        ` : ''}

        ${filtered.length > 0
          ? `<div class="notes-list">${filtered.map((n) => renderNoteCard(n, pillarId)).join('')}</div>`
          : `<div class="empty-card">
               <h3>${sectionFilter === 'all' ? `No notes in ${esc(p.label)} yet` : 'No matching notes here'}</h3>
               <p>${sectionFilter === 'all'
                 ? 'Use the quick box above or tap Reflect on the question to capture your first honest thought.'
                 : 'Try switching back to All notes or linking a thought to multiple pillars.'}</p>
               ${sectionFilter === 'all'
                 ? `<div class="empty-actions"><button type="button" class="btn-primary" id="btn-section-add">Write a detailed note</button></div>`
                 : ''}
             </div>`
        }
      </div>
    `;

    const quickForm = document.getElementById('quick-capture-form');
    const quickInput = document.getElementById('quick-capture-input');
    if (quickForm && quickInput) {
      quickForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = quickInput.value.trim();
        if (!text) return;
        const newNote = {
          id: makeId(),
          pillar: pillarId,
          linkedPillars: [],
          title: '',
          body: text,
          tags: [],
          strength: 3,
          pinned: false,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        notes.unshift(newNote);
        saveNotes();
        render();
        showToast(`Added to ${p.short}`);
      });
    }

    document.getElementById('btn-next-prompt')?.addEventListener('click', () => {
      promptIndices[pillarId] = (promptIndices[pillarId] + 1) % p.prompts.length;
      renderSection(pillarId);
    });

    document.getElementById('btn-use-prompt')?.addEventListener('click', () => {
      openNoteModal(pillarId, { title: promptText, body: '' });
    });

    document.getElementById('btn-full-editor')?.addEventListener('click', () => openNoteModal(pillarId));
    document.getElementById('btn-section-add')?.addEventListener('click', () => openNoteModal(pillarId));

    mainContent.querySelectorAll('[data-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        sectionFilter = chip.dataset.filter;
        renderSection(pillarId);
      });
    });

    mainContent.querySelectorAll('[data-note-id]').forEach((card) => {
      card.addEventListener('click', () => openEditModal(card.dataset.noteId));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openEditModal(card.dataset.noteId);
        }
      });
    });
  }

  function renderSearchResults() {
    const q = searchQuery.trim();
    const matches = sortNotes(notes.filter((n) => matchesSearch(n, q)));

    mainContent.innerHTML = `
      <div class="search-banner">
        <span>Found <strong>${matches.length}</strong> ${matches.length === 1 ? 'note' : 'notes'} for “${esc(q)}”</span>
        <button type="button" class="btn-ghost" id="btn-clear-search-inline">Clear search</button>
      </div>
      ${matches.length > 0
        ? `<div class="notes-list">${matches.map((n) => renderNoteCard(n)).join('')}</div>`
        : `<div class="empty-card">
             <h3>No notes match “${esc(q)}”</h3>
             <p>Try a different keyword, tag, or clear search to return to your Ikigai Map.</p>
           </div>`
      }
    `;

    document.getElementById('btn-clear-search-inline')?.addEventListener('click', clearSearch);
    mainContent.querySelectorAll('[data-note-id]').forEach((card) => {
      card.addEventListener('click', () => openEditModal(card.dataset.noteId));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openEditModal(card.dataset.noteId);
        }
      });
    });
  }

  function renderNoteCard(note, contextPillar = null) {
    const pillars = getNotePillars(note);
    const isIkigai = pillars.length >= 3;
    const isCross = contextPillar && note.pillar !== contextPillar;
    const strength = Math.min(5, Math.max(1, Number(note.strength) || 3));
    const displayTitle = note.title ? esc(note.title) : '';
    const displayBody = esc(note.body || '');

    return `
      <article class="note-card ${isIkigai ? 'is-ikigai' : ''}" data-note-id="${esc(note.id)}" data-pillar="${esc(note.pillar)}" tabindex="0" role="button">
        <div class="note-card-top">
          ${displayTitle
            ? `<h3 class="note-card-title">${displayTitle}</h3>`
            : `<span style="flex:1"></span>`
          }
          <div class="note-card-badges">
            ${isIkigai ? `<span class="ikigai-badge">${pillars.length === 4 ? '✦ Ikigai' : '3 Pillars'}</span>` : ''}
            ${note.pinned ? `<span class="pin-badge" title="Pinned" aria-label="Pinned"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg></span>` : ''}
          </div>
        </div>
        <p class="note-card-body">${displayBody}</p>
        <div class="note-card-meta">
          <div class="meta-pills">
            ${pillars.map((pid) => {
              const pp = PILLAR_MAP[pid];
              const prefix = pid === note.pillar && isCross ? '★ ' : '';
              return `<span class="pillar-mini-pill" data-pillar="${pid}">${prefix}${esc(pp.short)}</span>`;
            }).join('')}
            ${(note.tags || []).slice(0, 3).map((t) => `<span class="tag-pill">#${esc(t)}</span>`).join('')}
          </div>
          <div class="note-meta-right">
            <span class="strength-dots" title="Signal strength ${strength}/5" aria-label="Signal strength ${strength} out of 5">
              ${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= strength ? 'filled' : ''}"></span>`).join('')}
            </span>
            <span>${formatDate(note.updatedAt || note.createdAt)}</span>
          </div>
        </div>
      </article>
    `;
  }

  // =========================================================================
  // Note Editor Modal
  // =========================================================================
  function renderEditorPickers() {
    const primaryEl = document.getElementById('primary-pillar-picker');
    const crossEl = document.getElementById('cross-pillar-picker');
    const strengthEl = document.getElementById('strength-picker');
    const pinBtn = document.getElementById('btn-pin-note');

    primaryEl.innerHTML = PILLARS.map((p) => `
      <button type="button" class="pick-chip ${editorState.pillar === p.id ? 'selected' : ''}" data-pillar="${p.id}" data-pick-primary="${p.id}">
        <span class="dot"></span>${esc(p.short)}
      </button>
    `).join('');

    crossEl.innerHTML = PILLARS.map((p) => {
      const isPrimary = editorState.pillar === p.id;
      const isLinked = !isPrimary && editorState.linked.has(p.id);
      return `
        <button type="button" class="pick-chip ${isLinked ? 'selected' : ''}" data-pillar="${p.id}" data-pick-cross="${p.id}" ${isPrimary ? 'disabled' : ''}>
          <span class="dot"></span>${esc(p.short)}
        </button>
      `;
    }).join('');

    primaryEl.querySelectorAll('[data-pick-primary]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editorState.pillar = btn.dataset.pickPrimary;
        editorState.linked.delete(editorState.pillar);
        renderEditorPickers();
      });
    });

    crossEl.querySelectorAll('[data-pick-cross]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.pickCross;
        if (editorState.linked.has(pid)) editorState.linked.delete(pid);
        else editorState.linked.add(pid);
        renderEditorPickers();
      });
    });

    strengthEl.querySelectorAll('button').forEach((btn) => {
      const val = Number(btn.dataset.val);
      btn.classList.toggle('active', val <= editorState.strength);
    });

    pinBtn.setAttribute('aria-pressed', String(editorState.pinned));
  }

  function openNoteModal(defaultPillar = 'love', prefill = {}) {
    const pillar = PILLAR_MAP[defaultPillar] ? defaultPillar : 'love';
    editorState = {
      id: null,
      pillar,
      linked: new Set(),
      strength: 3,
      pinned: false
    };

    document.getElementById('note-modal-title').textContent = 'New Note';
    document.getElementById('note-id').value = '';
    document.getElementById('note-title').value = prefill.title || '';
    document.getElementById('note-body').value = prefill.body || '';
    document.getElementById('note-tags').value = prefill.tags || '';
    document.getElementById('btn-delete-note').hidden = true;
    document.getElementById('btn-save-note').textContent = 'Save Note';

    renderEditorPickers();
    noteModal.hidden = false;
    setTimeout(() => {
      const target = prefill.title ? document.getElementById('note-body') : document.getElementById('note-body');
      target.focus();
    }, 60);
  }

  function openEditModal(noteId) {
    const note = notes.find((n) => n.id === noteId);
    if (!note) return;

    editorState = {
      id: note.id,
      pillar: note.pillar,
      linked: new Set((note.linkedPillars || []).filter((p) => p !== note.pillar && PILLAR_MAP[p])),
      strength: Number(note.strength) || 3,
      pinned: Boolean(note.pinned)
    };

    document.getElementById('note-modal-title').textContent = 'Edit Note';
    document.getElementById('note-id').value = note.id;
    document.getElementById('note-title').value = note.title || '';
    document.getElementById('note-body').value = note.body || '';
    document.getElementById('note-tags').value = (note.tags || []).join(', ');
    document.getElementById('btn-delete-note').hidden = false;
    document.getElementById('btn-save-note').textContent = 'Save Changes';

    renderEditorPickers();
    noteModal.hidden = false;
  }

  function closeNoteModal() {
    noteModal.hidden = true;
  }

  function handleSaveNote(e) {
    e.preventDefault();
    const title = document.getElementById('note-title').value.trim();
    const body = document.getElementById('note-body').value.trim();
    const tags = parseTags(document.getElementById('note-tags').value);
    if (!body) {
      document.getElementById('note-body').focus();
      return;
    }

    const linkedPillars = [...editorState.linked].filter((p) => p !== editorState.pillar);
    const now = Date.now();

    if (editorState.id) {
      const idx = notes.findIndex((n) => n.id === editorState.id);
      if (idx !== -1) {
        notes[idx] = {
          ...notes[idx],
          pillar: editorState.pillar,
          linkedPillars,
          title,
          body,
          tags,
          strength: editorState.strength,
          pinned: editorState.pinned,
          updatedAt: now
        };
      }
      showToast('Note updated');
    } else {
      notes.unshift({
        id: makeId(),
        pillar: editorState.pillar,
        linkedPillars,
        title,
        body,
        tags,
        strength: editorState.strength,
        pinned: editorState.pinned,
        createdAt: now,
        updatedAt: now
      });
      const totalCircles = 1 + linkedPillars.length;
      showToast(totalCircles >= 3 ? '✦ Added to your Ikigai center!' : `Saved to ${PILLAR_MAP[editorState.pillar].short}`);
    }

    saveNotes();
    closeNoteModal();
    render();
  }

  function handleDeleteNote() {
    if (!editorState.id) return;
    const idx = notes.findIndex((n) => n.id === editorState.id);
    if (idx === -1) return;
    lastDeleted = { note: notes[idx], index: idx };
    deletedIds[notes[idx].id] = Date.now();
    saveDeletedIds();
    notes.splice(idx, 1);
    saveNotes();
    closeNoteModal();
    render();
    showToast('Note deleted', 'Undo', () => {
      if (!lastDeleted) return;
      const restored = { ...lastDeleted.note, updatedAt: Date.now() };
      delete deletedIds[restored.id];
      saveDeletedIds();
      notes.splice(Math.min(lastDeleted.index, notes.length), 0, restored);
      lastDeleted = null;
      saveNotes();
      render();
      showToast('Note restored');
    });
  }

  // =========================================================================
  // Search, Export, Backup & Samples
  // =========================================================================
  function clearSearch() {
    searchQuery = '';
    searchInput.value = '';
    searchClear.hidden = true;
    render();
  }

  function buildMarkdownSummary() {
    const dateStr = new Date().toLocaleDateString(undefined, {
      year: 'numeric', month: 'long', day: 'numeric'
    });
    const lines = [
      '# My Ikigai Notes',
      `_Exported on ${dateStr}_`,
      ''
    ];

    const center = notes.filter((n) => getNotePillars(n).length >= 3);
    if (center.length) {
      lines.push('## ✦ Emerging Ikigai Center (3–4 Pillars)');
      for (const n of center) {
        const label = getNotePillars(n).map((p) => PILLAR_MAP[p].short).join(' + ');
        lines.push(`- **${n.title || 'Reflection'}** _(${label})_: ${n.body.replace(/\n+/g, ' ')}`);
      }
      lines.push('');
    }

    for (const p of PILLARS) {
      const list = notes.filter((n) => noteInPillar(n, p.id));
      lines.push(`## ${p.label} (${list.length})`);
      if (!list.length) {
        lines.push('_No notes yet._');
      } else {
        for (const n of list) {
          const tags = (n.tags || []).map((t) => `#${t}`).join(' ');
          const extra = n.pillar !== p.id ? ` _(from ${PILLAR_MAP[n.pillar].short})_` : '';
          lines.push(`- ${n.title ? `**${n.title}**: ` : ''}${n.body.replace(/\n+/g, ' ')}${extra}${tags ? ` ${tags}` : ''}`);
        }
      }
      lines.push('');
    }

    return lines.join('\n');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function shareOrCopySummary() {
    const text = buildMarkdownSummary();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Ikigai Notes', text });
        showToast('Summary shared');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied summary to clipboard');
    } catch {
      downloadFile('ikigai-notes-summary.md', text, 'text/markdown');
      showToast('Downloaded summary (.md)');
    }
  }

  function exportJson() {
    const payload = {
      app: 'ikigai-notes',
      version: 1,
      exportedAt: new Date().toISOString(),
      notes
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(`ikigai-backup-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
    showToast('JSON backup exported');
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.notes) ? parsed.notes : null);
        if (!incoming) throw new Error('Invalid format');

        const existingIds = new Set(notes.map((n) => n.id));
        let added = 0;
        for (const item of incoming) {
          if (!item || typeof item.body !== 'string' || !PILLAR_MAP[item.pillar]) continue;
          const id = item.id && !existingIds.has(item.id) ? item.id : makeId();
          existingIds.add(id);
          notes.push({
            id,
            pillar: item.pillar,
            linkedPillars: Array.isArray(item.linkedPillars) ? item.linkedPillars.filter((p) => PILLAR_MAP[p]) : [],
            title: typeof item.title === 'string' ? item.title : '',
            body: item.body,
            tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
            strength: Math.min(5, Math.max(1, Number(item.strength) || 3)),
            pinned: Boolean(item.pinned),
            createdAt: Number(item.createdAt) || Date.now(),
            updatedAt: Number(item.updatedAt) || Date.now()
          });
          added += 1;
        }
        saveNotes();
        backupModal.hidden = true;
        render();
        showToast(`Imported ${added} ${added === 1 ? 'note' : 'notes'}`);
      } catch {
        showToast('Could not read that backup file');
      }
    };
    reader.readAsText(file);
  }

  function loadSampleNotes() {
    const existingIds = new Set(notes.map((n) => n.id));
    let added = 0;
    for (const s of SAMPLE_NOTES) {
      if (!existingIds.has(s.id)) {
        notes.push({ ...s, linkedPillars: [...s.linkedPillars], tags: [...s.tags] });
        added += 1;
      }
    }
    saveNotes();
    backupModal.hidden = true;
    render();
    showToast(added ? `Loaded ${added} sample notes` : 'Sample notes already loaded');
  }

  function clearAllNotes() {
    if (!notes.length) {
      showToast('Already empty');
      return;
    }
    const ok = window.confirm('Delete all Ikigai notes on this device? If sync is connected, this will also clear synced notes.');
    if (!ok) return;
    const now = Date.now();
    for (const n of notes) deletedIds[n.id] = now;
    saveDeletedIds();
    notes = [];
    saveNotes();
    backupModal.hidden = true;
    render();
    showToast('All notes cleared');
  }

  // =========================================================================
  // Private GitHub Gist Sync (Conflict-Free Merge + Soft Deletes)
  // =========================================================================
  function normalizeNote(item) {
    if (!item || typeof item.body !== 'string' || !PILLAR_MAP[item.pillar]) return null;
    const createdAt = Number(item.createdAt) || Date.now();
    return {
      id: typeof item.id === 'string' && item.id ? item.id : makeId(),
      pillar: item.pillar,
      linkedPillars: Array.isArray(item.linkedPillars)
        ? [...new Set(item.linkedPillars.filter((p) => p !== item.pillar && PILLAR_MAP[p]))]
        : [],
      title: typeof item.title === 'string' ? item.title : '',
      body: item.body,
      tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
      strength: Math.min(5, Math.max(1, Number(item.strength) || 3)),
      pinned: Boolean(item.pinned),
      createdAt,
      updatedAt: Number(item.updatedAt) || createdAt
    };
  }

  function canonicalSignature(noteList, deletedMap) {
    const cleanNotes = [...noteList]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((n) => ({
        id: n.id,
        pillar: n.pillar,
        linkedPillars: [...(n.linkedPillars || [])].sort(),
        title: n.title || '',
        body: n.body || '',
        tags: [...(n.tags || [])],
        strength: Number(n.strength) || 3,
        pinned: Boolean(n.pinned),
        createdAt: Number(n.createdAt) || 0,
        updatedAt: Number(n.updatedAt) || 0
      }));
    const cleanDel = {};
    for (const k of Object.keys(deletedMap || {}).sort()) {
      cleanDel[k] = Number(deletedMap[k]) || 0;
    }
    return JSON.stringify({ notes: cleanNotes, deletedIds: cleanDel });
  }

  function mergeSyncData(localNotes, localDeleted, remotePayload) {
    const remoteNotes = Array.isArray(remotePayload?.notes)
      ? remotePayload.notes.map(normalizeNote).filter(Boolean)
      : [];
    const remoteDeleted = remotePayload?.deletedIds && typeof remotePayload.deletedIds === 'object'
      ? remotePayload.deletedIds
      : {};

    const mergedDeleted = { ...localDeleted };
    for (const [id, ts] of Object.entries(remoteDeleted)) {
      const rTs = Number(ts) || 0;
      if (!mergedDeleted[id] || rTs > mergedDeleted[id]) mergedDeleted[id] = rTs;
    }
    pruneTombstones(mergedDeleted);

    const byId = new Map();
    for (const raw of [...localNotes, ...remoteNotes]) {
      const n = normalizeNote(raw);
      if (!n) continue;
      const existing = byId.get(n.id);
      if (!existing || (n.updatedAt || n.createdAt) > (existing.updatedAt || existing.createdAt)) {
        byId.set(n.id, n);
      }
    }

    const mergedNotes = [];
    for (const n of byId.values()) {
      const delTs = mergedDeleted[n.id];
      const noteTs = n.updatedAt || n.createdAt || 0;
      if (delTs && delTs >= noteTs) {
        continue;
      }
      if (delTs && noteTs > delTs) {
        delete mergedDeleted[n.id];
      }
      mergedNotes.push(n);
    }

    mergedNotes.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    return { notes: mergedNotes, deletedIds: mergedDeleted };
  }

  function ghHeaders(token) {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
  }

  async function ghRequest(url, token, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: { ...ghHeaders(token), ...(options.headers || {}) }
    });
    if (!res.ok) {
      let detail = `GitHub API error (${res.status})`;
      if (res.status === 401) detail = 'Invalid or expired GitHub token. Check that it is copied correctly.';
      else if (res.status === 403) detail = 'Access denied. Ensure your token has the "gist" permission.';
      else if (res.status === 404) detail = 'Sync Gist not found. Clear Gist ID to auto-find or create a new one.';
      throw new Error(detail);
    }
    return res.json();
  }

  async function findOrCreateSyncGist(token, preferredGistId = '') {
    const cleanId = preferredGistId.trim();
    if (cleanId) {
      return ghRequest(`https://api.github.com/gists/${encodeURIComponent(cleanId)}`, token);
    }

    // Search existing secret gists so a second device links automatically
    const list = await ghRequest('https://api.github.com/gists?per_page=100', token);
    const existing = Array.isArray(list)
      ? list.find((g) => g.files && g.files[GIST_FILENAME])
      : null;
    if (existing) {
      return ghRequest(`https://api.github.com/gists/${existing.id}`, token);
    }

    // Create a brand new secret gist
    const payload = {
      app: 'ikigai-notes',
      version: 2,
      updatedAt: Date.now(),
      notes,
      deletedIds
    };
    return ghRequest('https://api.github.com/gists', token, {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESCRIPTION,
        public: false,
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(payload, null, 2)
          }
        }
      })
    });
  }

  async function readGistPayload(gist, token) {
    const file = gist?.files?.[GIST_FILENAME];
    if (!file) return { notes: [], deletedIds: {} };
    let raw = file.content || '';
    if (file.truncated && file.raw_url) {
      const res = await fetch(file.raw_url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) raw = await res.text();
    }
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : { notes: [], deletedIds: {} };
    } catch {
      return { notes: [], deletedIds: {} };
    }
  }

  async function syncWithGist({ silent = false, connectToken = '', connectGistId = '' } = {}) {
    const token = (connectToken || syncConfig.token || '').trim();
    if (!token || isSyncing) return false;
    if (!navigator.onLine) {
      syncConfig.lastError = 'Offline — will sync when back online.';
      updateSyncUI();
      if (!silent) showToast('Offline — will sync when connected');
      return false;
    }

    isSyncing = true;
    syncConfig.lastError = '';
    if (syncErrorSetup) syncErrorSetup.hidden = true;
    if (syncErrorConnected) syncErrorConnected.hidden = true;
    updateSyncUI();

    try {
      const targetGistId = connectToken ? connectGistId : syncConfig.gistId;
      const gist = await findOrCreateSyncGist(token, targetGistId);
      const remotePayload = await readGistPayload(gist, token);

      const localSig = canonicalSignature(notes, deletedIds);
      const remoteSig = canonicalSignature(
        Array.isArray(remotePayload.notes) ? remotePayload.notes.map(normalizeNote).filter(Boolean) : [],
        remotePayload.deletedIds || {}
      );

      const merged = mergeSyncData(notes, deletedIds, remotePayload);
      const mergedSig = canonicalSignature(merged.notes, merged.deletedIds);

      if (mergedSig !== localSig) {
        notes = merged.notes;
        deletedIds = merged.deletedIds;
        saveDeletedIds();
        saveNotes({ skipSync: true });
        render();
      }

      if (mergedSig !== remoteSig || !gist.files?.[GIST_FILENAME]) {
        const out = {
          app: 'ikigai-notes',
          version: 2,
          updatedAt: Date.now(),
          notes: merged.notes,
          deletedIds: merged.deletedIds
        };
        await ghRequest(`https://api.github.com/gists/${gist.id}`, token, {
          method: 'PATCH',
          body: JSON.stringify({
            description: GIST_DESCRIPTION,
            files: {
              [GIST_FILENAME]: {
                content: JSON.stringify(out, null, 2)
              }
            }
          })
        });
      }

      syncConfig.token = token;
      syncConfig.gistId = gist.id;
      syncConfig.lastSyncedAt = Date.now();
      syncConfig.lastError = '';
      saveSyncConfig();
      isSyncing = false;
      updateSyncUI();
      if (!silent) showToast(`Synced (${notes.length} ${notes.length === 1 ? 'note' : 'notes'})`);
      return true;
    } catch (err) {
      const msg = err?.message || 'Sync failed. Please try again.';
      syncConfig.lastError = msg;
      isSyncing = false;
      updateSyncUI();
      if (connectToken && syncErrorSetup) {
        syncErrorSetup.textContent = msg;
        syncErrorSetup.hidden = false;
      } else if (syncErrorConnected) {
        syncErrorConnected.textContent = msg;
        syncErrorConnected.hidden = false;
      }
      if (!silent) showToast('Sync failed — open Sync & Backup');
      return false;
    }
  }

  function scheduleAutoSync() {
    if (!syncConfig.token || !syncConfig.autoSync) return;
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
      syncWithGist({ silent: true });
    }, 1800);
  }

  function maybeBackgroundSync() {
    if (!syncConfig.token || !syncConfig.autoSync || !navigator.onLine) return;
    const now = Date.now();
    if (now - lastAutoSyncAttempt < 15000) return;
    lastAutoSyncAttempt = now;
    syncWithGist({ silent: true });
  }

  function updateSyncUI() {
    const connected = Boolean(syncConfig.token && syncConfig.gistId);

    // Sidebar status button
    if (saveIndicator) {
      saveIndicator.classList.remove('syncing', 'synced', 'error');
      const label = saveIndicator.querySelector('span:last-child');
      if (isSyncing) {
        saveIndicator.classList.add('syncing');
        if (label) label.textContent = 'Syncing...';
      } else if (connected && syncConfig.lastError) {
        saveIndicator.classList.add('error');
        if (label) label.textContent = navigator.onLine ? 'Sync error' : 'Offline · saved';
      } else if (connected) {
        saveIndicator.classList.add('synced');
        if (label) label.textContent = syncConfig.lastSyncedAt ? `Synced ${formatDate(syncConfig.lastSyncedAt)}` : 'Sync connected';
      } else {
        if (label) label.textContent = 'Saved on device';
      }
    }

    // Desktop sync button visibility & spinner
    if (syncBtnDesktop) {
      syncBtnDesktop.hidden = !connected;
      syncBtnDesktop.querySelector('.icon-sync')?.classList.toggle('spinning', isSyncing);
    }

    // Mobile sync button badge & spinner
    if (syncBtnMobile) {
      syncBtnMobile.querySelector('.icon-sync')?.classList.toggle('spinning', isSyncing);
    }
    if (syncDotMobile) {
      syncDotMobile.hidden = !connected && !isSyncing;
      syncDotMobile.classList.remove('error', 'syncing');
      if (isSyncing) syncDotMobile.classList.add('syncing');
      else if (syncConfig.lastError) syncDotMobile.classList.add('error');
    }

    // Modal sync card
    if (syncStatusPill) {
      syncStatusPill.classList.remove('connected', 'syncing', 'error');
      if (isSyncing) {
        syncStatusPill.textContent = 'Syncing...';
        syncStatusPill.classList.add('syncing');
      } else if (connected && syncConfig.lastError) {
        syncStatusPill.textContent = navigator.onLine ? 'Sync error' : 'Offline';
        syncStatusPill.classList.add('error');
      } else if (connected) {
        syncStatusPill.textContent = 'Connected';
        syncStatusPill.classList.add('connected');
      } else {
        syncStatusPill.textContent = 'Not connected';
      }
    }

    if (syncSetupPanel && syncConnectedPanel) {
      syncSetupPanel.hidden = connected;
      syncConnectedPanel.hidden = !connected;
    }

    if (syncLastTime) {
      syncLastTime.textContent = syncConfig.lastSyncedAt
        ? formatDate(syncConfig.lastSyncedAt)
        : 'Never';
    }
    if (syncGistIdLabel) {
      syncGistIdLabel.textContent = syncConfig.gistId || '—';
      syncGistIdLabel.title = syncConfig.gistId || '';
    }
    if (syncAutoToggle) {
      syncAutoToggle.checked = syncConfig.autoSync;
    }
    if (syncErrorConnected) {
      if (connected && syncConfig.lastError) {
        syncErrorConnected.textContent = syncConfig.lastError;
        syncErrorConnected.hidden = false;
      } else {
        syncErrorConnected.hidden = true;
      }
    }
  }

  // =========================================================================
  // Toast
  // =========================================================================
  function showToast(message, actionLabel = null, onAction = null) {
    clearTimeout(toastTimer);
    toastMsg.textContent = message;
    if (actionLabel && onAction) {
      toastAction.textContent = actionLabel;
      toastAction.hidden = false;
      toastAction.onclick = () => {
        toastEl.hidden = true;
        onAction();
      };
    } else {
      toastAction.hidden = true;
      toastAction.onclick = null;
    }
    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, actionLabel ? 5000 : 2400);
  }

  // =========================================================================
  // Global Event Bindings & PWA Setup
  // =========================================================================
  function bindEvents() {
    // Navigation buttons
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => {
        if (searchQuery) clearSearch();
        setView(el.dataset.nav);
      });
    });

    // New Note triggers
    document.getElementById('sidebar-new-note').addEventListener('click', () => {
      openNoteModal(PILLAR_MAP[currentView] ? currentView : 'love');
    });
    fabBtn.addEventListener('click', () => {
      openNoteModal(PILLAR_MAP[currentView] ? currentView : 'love');
    });

    // Theme toggles
    document.getElementById('btn-theme-desktop').addEventListener('click', toggleTheme);
    document.getElementById('btn-theme-mobile').addEventListener('click', toggleTheme);

    // Search
    document.getElementById('btn-search-toggle').addEventListener('click', () => {
      const open = searchStrip.classList.toggle('open');
      if (open) searchInput.focus();
      else if (searchQuery) clearSearch();
    });
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.hidden = !searchQuery;
      render();
    });
    searchClear.addEventListener('click', clearSearch);

    // Note Modal
    noteForm.addEventListener('submit', handleSaveNote);
    document.getElementById('note-modal-close').addEventListener('click', closeNoteModal);
    document.getElementById('btn-cancel-note').addEventListener('click', closeNoteModal);
    document.getElementById('btn-delete-note').addEventListener('click', handleDeleteNote);
    document.getElementById('btn-pin-note').addEventListener('click', () => {
      editorState.pinned = !editorState.pinned;
      renderEditorPickers();
    });
    document.getElementById('strength-picker').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        editorState.strength = Number(btn.dataset.val);
        renderEditorPickers();
      });
    });
    noteModal.addEventListener('click', (e) => {
      if (e.target === noteModal) closeNoteModal();
    });

    // Backup & Sync Modal
    const openBackup = () => {
      updateSyncUI();
      backupModal.hidden = false;
    };
    document.getElementById('btn-backup-desktop').addEventListener('click', openBackup);
    document.getElementById('btn-backup-mobile').addEventListener('click', openBackup);
    saveIndicator?.addEventListener('click', openBackup);
    document.getElementById('backup-modal-close').addEventListener('click', () => { backupModal.hidden = true; });
    backupModal.addEventListener('click', (e) => {
      if (e.target === backupModal) backupModal.hidden = true;
    });

    // GitHub Gist Sync controls
    syncBtnDesktop?.addEventListener('click', () => syncWithGist({ silent: false }));
    syncBtnMobile?.addEventListener('click', () => {
      if (syncConfig.token && syncConfig.gistId) syncWithGist({ silent: false });
      else openBackup();
    });
    document.getElementById('btn-sync-now-modal')?.addEventListener('click', () => syncWithGist({ silent: false }));
    document.getElementById('btn-sync-connect')?.addEventListener('click', async () => {
      const token = syncTokenInput.value.trim();
      const gistId = syncGistInput.value.trim();
      if (!token) {
        syncErrorSetup.textContent = 'Please paste a GitHub Personal Access Token with the "gist" scope.';
        syncErrorSetup.hidden = false;
        syncTokenInput.focus();
        return;
      }
      const btn = document.getElementById('btn-sync-connect');
      btn.disabled = true;
      btn.textContent = 'Connecting...';
      const ok = await syncWithGist({ silent: false, connectToken: token, connectGistId: gistId });
      btn.disabled = false;
      btn.textContent = 'Connect & Sync';
      if (ok) {
        syncTokenInput.value = '';
        syncGistInput.value = '';
      }
    });
    syncAutoToggle?.addEventListener('change', () => {
      syncConfig.autoSync = syncAutoToggle.checked;
      saveSyncConfig();
      showToast(syncConfig.autoSync ? 'Auto-sync enabled' : 'Auto-sync paused');
    });
    document.getElementById('btn-sync-disconnect')?.addEventListener('click', () => {
      const ok = window.confirm('Disconnect GitHub Gist sync on this device? Your local notes will stay safe.');
      if (!ok) return;
      clearTimeout(syncDebounceTimer);
      syncConfig = { token: '', gistId: '', lastSyncedAt: 0, autoSync: true, lastError: '' };
      saveSyncConfig();
      updateSyncUI();
      showToast('Sync disconnected');
    });

    // Re-sync cleanly when returning to the app or regaining internet
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') maybeBackgroundSync();
    });
    window.addEventListener('online', () => {
      updateSyncUI();
      maybeBackgroundSync();
    });
    window.addEventListener('offline', updateSyncUI);

    document.getElementById('btn-export-md').addEventListener('click', () => {
      const stamp = new Date().toISOString().slice(0, 10);
      downloadFile(`ikigai-notes-${stamp}.md`, buildMarkdownSummary(), 'text/markdown');
      showToast('Markdown summary exported');
    });
    document.getElementById('btn-share-summary').addEventListener('click', shareOrCopySummary);
    document.getElementById('btn-export-json').addEventListener('click', exportJson);
    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importJson(file);
      e.target.value = '';
    });
    document.getElementById('btn-load-samples').addEventListener('click', loadSampleNotes);
    document.getElementById('btn-clear-all').addEventListener('click', clearAllNotes);

    // Install Prompt
    const triggerInstall = async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        installBannerBtn.hidden = true;
        installModalBtn.hidden = true;
        showToast('Ikigai Notes installed!');
      }
      deferredInstallPrompt = null;
    };
    installBannerBtn.addEventListener('click', triggerInstall);
    installModalBtn.addEventListener('click', triggerInstall);

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBannerBtn.hidden = false;
      installModalBtn.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      installBannerBtn.hidden = true;
      installModalBtn.hidden = true;
    });

    // Keyboard shortcuts (desktop)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!noteModal.hidden) closeNoteModal();
        else if (!backupModal.hidden) backupModal.hidden = true;
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || !noteModal.hidden || !backupModal.hidden) return;
      if (e.key === '/') {
        e.preventDefault();
        searchStrip.classList.add('open');
        searchInput.focus();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openNoteModal(PILLAR_MAP[currentView] ? currentView : 'love');
      }
    });
  }

  function handleUrlShortcut() {
    try {
      const params = new URLSearchParams(window.location.search);
      const view = params.get('view');
      const isNew = params.get('new') === '1';
      if (view && (view === 'overview' || PILLAR_MAP[view])) {
        setView(view, { keepScroll: true });
      }
      if (isNew && PILLAR_MAP[view]) {
        openNoteModal(view);
      }
    } catch {}
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !reloaded) {
          reloaded = true;
          location.reload();
        }
      });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') reg.update().catch(() => {});
          });
        })
        .catch(() => {});
    }
  }

  // Boot
  bindEvents();
  updateSyncUI();
  render();
  handleUrlShortcut();
  registerServiceWorker();
  if (syncConfig.token && syncConfig.autoSync) {
    setTimeout(() => maybeBackgroundSync(), 500);
  }
})();
