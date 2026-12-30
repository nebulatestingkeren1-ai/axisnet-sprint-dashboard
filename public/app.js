import {
  auth,
  db,
  colRef,
  docRef,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  query,
  orderBy,
  limit
} from './js/firebase.js';
import {
  INITIAL_SPRINTS,
  INITIAL_RELEASE_VERSIONS,
  INITIAL_BACKLOG,
  INITIAL_FINISHED
} from './js/seed-data.js';
import {
  cloneData,
  escapeHtml,
  escapeAttr,
  formatLocalIsoDate,
  getNextOrder,
  isBlockerItem,
  sanitizeDocId,
  sanitizeHttpUrl,
  normalizeFigmaUrlInput,
  normalizeJiraUrlInput,
  extractJiraDisplayKey,
  isFigmaNeeded,
  compareNaturalDesc,
  withTimeout,
  getDeviceInfo,
  getInitials,
  formatDateShort,
  formatSprintDateIndo,
  getRemainingDays,
  formatDsDateStamp,
  normalizeRole,
  getRoleLabel,
  getTodayWibIsoDate,
  formatTodayWibIndo,
  diffDaysIso,
  incrementReleaseVersion,
  formatMonthYearFromIso,
  resolveActiveReleaseSchedule,
  sanitizeReleaseVersionDoc,
  parseCsvText,
  mapCsvRowsToBacklogItems,
  parseWorkspaceBackupJson,
  csvEscape,
  validatePasswordStrength
} from './js/utils.js';
import {
  DEV_OPTIONS,
  UI_DESIGNER_OPTIONS,
  applyRosterSettings,
  resetLocalRosterToDefaults,
  populateUiDesignerSelect,
  initRosterModule
} from './js/roster.js';
import {
  buildWorkspaceBackupObject,
  initDataPortabilityModule
} from './js/data-portability.js';
import {
  BASE_DOCUMENT_TITLE,
  updateBrowserTabTitle,
  renderEmailNotifSettingsForm,
  sendApprovalEmailNotification,
  initAdminModule
} from './js/admin.js';
import {
  renderDashboard,
  renderRecentActivity,
  renderReleaseReadiness,
  destroyDashboardCharts,
  initDashboardModule
} from './js/dashboard.js';
import {
  renderFinishedTable,
  renderStoredItemsModal,
  initDeployModule
} from './js/deploy.js';
import {
  updateNextReleaseBanner,
  getFilteredReleaseItems,
  renderReleaseItemsView,
  renderReleaseVersionModalList,
  getActiveReleaseSchedule,
  syncReleaseRolloverIfNeeded,
  resetReleaseRolloverGuard,
  initReleasesModule
} from './js/releases.js';

// =========================================================================
// 1. CONSTANTS & APPLICATION STATE
// =========================================================================
const SESSION_KEY = 'axisnet_dashboard_session_v2';
const VIEW_STATE_KEY = 'axisnet_dashboard_view_state_v1';
const SESSION_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const EMPTY_AVATAR_SRC = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

let firebaseUser = null;
let pendingVerifyDisplayName = '';
let lastVerificationEmailSentAt = 0;

function readViewState() {
  try {
    const raw = localStorage.getItem(VIEW_STATE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveViewState() {
  try {
    localStorage.setItem(VIEW_STATE_KEY, JSON.stringify({
      activeTab,
      globalSprint,
      globalRelease,
      myTasksOnly,
      backlogViewMode,
      workloadDisciplineFilter,
      freezeNotesCol,
      wideNotesCol
    }));
  } catch (e) {}
}

const initialViewState = readViewState();

let currentUserProfile = null;
let currentSession = null;
let activeTab = initialViewState.activeTab || 'dashboard';
let globalSprint = initialViewState.globalSprint || 'ALL';
let globalRelease = initialViewState.globalRelease || 'ALL';
let dashboardInitialized = false;

let backlogItems = cloneData(INITIAL_BACKLOG);
let deployItems = cloneData(INITIAL_FINISHED);
let storedDeployItems = [];
let releaseItems = [];
let releaseVersions = cloneData(INITIAL_RELEASE_VERSIONS);
let sprintSchedules = cloneData(INITIAL_SPRINTS);
let allUsers = [];
let liveVisitors = [];
let loginLogs = [];
let activityLogs = [];
let workspaceSettings = { jiraBaseUrl: 'https://jira.xl.co.id/browse/' };
let autoAssignNextRelease = true;
let myTasksOnly = Boolean(initialViewState.myTasksOnly);
let backlogViewMode = initialViewState.backlogViewMode === 'kanban' ? 'kanban' : 'table';
let workloadDisciplineFilter = initialViewState.workloadDisciplineFilter || 'ALL';
let freezeNotesCol = initialViewState.freezeNotesCol !== undefined ? Boolean(initialViewState.freezeNotesCol) : true;
let wideNotesCol = Boolean(initialViewState.wideNotesCol);
let draggedBacklogId = null;
let editingFigmaUrlId = null;

let unsubBacklog = null;
let unsubFinished = null;
let unsubStoredDeploy = null;
let unsubReleaseItems = null;
let unsubReleaseVersions = null;
let unsubSprints = null;
let unsubUsers = null;
let unsubPresence = null;
let unsubLogs = null;
let unsubActivityLogs = null;
let unsubSettings = null;
let unsubRosterSettings = null;
let unsubEmailSettings = null;
let unsubUserWatch = null;
let unsubGlobalBranding = null;
let brandingSaveTimer = null;
let pendingBrandingSave = false;
let brandingToastAt = 0;

function getDefaultDashboardUrl() {
  try {
    return `${window.location.origin}${window.location.pathname || '/'}`;
  } catch (e) {
    return 'https://nebulatestingkeren1-ai.github.io/axisnet-sprint-dashboard/';
  }
}

function defaultEmailNotifSettings() {
  return {
    enabled: false,
    mode: 'emailjs',
    emailjsServiceId: '',
    emailjsTemplateId: '',
    emailjsPublicKey: '',
    webhookUrl: '',
    webhookSecret: '',
    dashboardUrl: getDefaultDashboardUrl(),
    senderName: 'AXISNET Sprint Dashboard',
    customSubject: '[AXISNET Dashboard] Akses Dashboard Kamu Sudah Disetujui!'
  };
}

let emailNotifSettings = defaultEmailNotifSettings();

let presenceInterval = null;
let presenceRefreshInterval = null;
let releaseRolloverInterval = null;
let syncSavedTimeout = null;
const noteTimers = {};
const releaseNoteTimers = {};
const pendingNotesDraft = {};
const pendingReleaseNotesDraft = {};
const lastSavedNotes = {};
const lastSavedReleaseNotes = {};
let pendingBacklogRerender = false;
let pendingReleaseRerender = false;
let backlogLoaded = false;
let sprintsLoaded = false;
let releasesLoaded = false;
let activePicker = null;
let prevPendingCount = null;

function clearPendingNotesAndTimers() {
  Object.keys(noteTimers).forEach(k => { clearTimeout(noteTimers[k]); delete noteTimers[k]; });
  Object.keys(releaseNoteTimers).forEach(k => { clearTimeout(releaseNoteTimers[k]); delete releaseNoteTimers[k]; });
  Object.keys(pendingNotesDraft).forEach(k => delete pendingNotesDraft[k]);
  Object.keys(pendingReleaseNotesDraft).forEach(k => delete pendingReleaseNotesDraft[k]);
  Object.keys(lastSavedNotes).forEach(k => delete lastSavedNotes[k]);
  Object.keys(lastSavedReleaseNotes).forEach(k => delete lastSavedReleaseNotes[k]);
}

async function commitBatchedOps(ops, chunkSize = 450) {
  if (!db || !Array.isArray(ops) || ops.length === 0) return;
  for (let i = 0; i < ops.length; i += chunkSize) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + chunkSize);
    for (const op of chunk) {
      if (op.type === 'set') {
        if (op.options) batch.set(op.ref, op.data, op.options);
        else batch.set(op.ref, op.data);
      } else if (op.type === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

// Role & Permission Guards (Admin / AO / Dev)
function getUserRole() {
  return normalizeRole(currentUserProfile?.role || 'dev');
}

function isAdmin() {
  return getUserRole() === 'admin';
}

function canEditAllTabs() {
  const r = getUserRole();
  return r === 'admin' || r === 'ao';
}

function canEditDeployItems() {
  return canEditAllTabs();
}

function canManageSprints() {
  return canEditAllTabs();
}

function canEditBacklogField(field) {
  if (String(field || '').endsWith('Pts')) return false;
  const r = getUserRole();
  if (r === 'admin' || r === 'ao') return true;
  if (r === 'dev') {
    const devEditable = [
      'category',
      'androDev', 'iosDev', 'beDev', 'qaDev',
      'notes'
    ];
    return devEditable.includes(field);
  }
  return false;
}

// Frontend Release Queue Helpers
function hasFrontendWork(item) {
  if (!item) return false;
  const hasAndro = (Array.isArray(item.androDev) && item.androDev.length > 0) ||
    (item.androStatus && item.androStatus !== 'N/A');
  const hasIos = (Array.isArray(item.iosDev) && item.iosDev.length > 0) ||
    (item.iosStatus && item.iosStatus !== 'N/A');
  return Boolean(hasAndro || hasIos);
}

function getFrontendPlatforms(item) {
  const plats = [];
  if (!item) return plats;
  const hasAndro = (Array.isArray(item.androDev) && item.androDev.length > 0) ||
    (item.androStatus && item.androStatus !== 'N/A');
  const hasIos = (Array.isArray(item.iosDev) && item.iosDev.length > 0) ||
    (item.iosStatus && item.iosStatus !== 'N/A');
  if (hasAndro) plats.push('Android');
  if (hasIos) plats.push('iOS');
  return plats;
}

function getDefaultNextReleaseVersion() {
  const list = releaseVersions.length > 0 ? releaseVersions : INITIAL_RELEASE_VERSIONS;
  const resolved = resolveActiveReleaseSchedule(list);
  return resolved.activeRelease ? resolved.activeRelease.version : 'v.11.4';
}

// Clickable JIRA & Figma Link Helpers
function getJiraUrl(jiraKey) {
  const raw = String(jiraKey || '').trim();
  if (!raw) return '';
  const directUrl = normalizeJiraUrlInput(raw);
  if (directUrl) return directUrl;
  const compactKey = extractJiraDisplayKey(raw) || raw;
  let base = sanitizeHttpUrl(workspaceSettings.jiraBaseUrl) || 'https://jira.xl.co.id/browse/';
  if (!base.endsWith('/')) base += '/';
  return `${base}${encodeURIComponent(compactKey)}`;
}

function renderJiraLink(jiraKey, extraClass = '') {
  const raw = String(jiraKey || '').trim();
  if (!raw) return '<span class="text-slate-500 dark:text-slate-400">—</span>';
  const label = extractJiraDisplayKey(raw) || raw;
  const url = getJiraUrl(raw);
  const titleText = label !== raw ? `Buka ${label} di JIRA (${url})` : `Buka ${label} di JIRA`;
  return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-axis-50 dark:bg-axis-950/60 hover:bg-axis-100 dark:hover:bg-axis-900/70 text-axis-700 dark:text-axis-300 font-mono text-xs font-bold underline decoration-axis-400/60 hover:decoration-axis-600 whitespace-nowrap max-w-full transition ${extraClass}" title="${escapeAttr(titleText)}">
    <span class="truncate max-w-[160px]">${escapeHtml(label)}</span>
    <i data-lucide="external-link" class="w-2.5 h-2.5 opacity-75 shrink-0"></i>
  </a>`;
}

function renderFigmaBadge(item) {
  const needed = isFigmaNeeded(item);
  const url = sanitizeHttpUrl(item?.figmaUrl);
  if (needed && url) {
    return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-pink-50 dark:bg-pink-950/50 hover:bg-pink-100 dark:hover:bg-pink-900/60 text-pink-700 dark:text-pink-300 border border-pink-200/80 dark:border-pink-800/60 text-xs font-bold underline decoration-pink-400/60 transition" title="Buka Desain Figma: ${escapeAttr(url)}">
      <span>Figma</span>
      <i data-lucide="external-link" class="w-2.5 h-2.5"></i>
    </a>`;
  }
  if (needed) {
    return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 border border-pink-200/80 dark:border-pink-800/60 text-xs font-semibold" title="Figma diperlukan (link belum diisi)">Figma: Need</span>`;
  }
  return '';
}

function renderFigmaCell(item, canEditFigma) {
  const needed = isFigmaNeeded(item);
  const url = sanitizeHttpUrl(item?.figmaUrl);
  const isEditing = canEditFigma && needed && (!url || editingFigmaUrlId === item.id);
  const selectCls = needed
    ? 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/50 dark:text-pink-300 dark:border-pink-800'
    : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';

  let urlHtml = '';
  if (needed) {
    if (url && !isEditing) {
      urlHtml = `
        <div class="mt-1.5 flex items-center gap-1">
          <a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-1 flex-1 min-w-0 px-2 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/50 hover:bg-pink-100 dark:hover:bg-pink-900/60 text-pink-700 dark:text-pink-300 border border-pink-200/80 dark:border-pink-800/60 text-[11px] font-bold transition" title="Buka link Figma: ${escapeAttr(url)}">
            <span class="truncate">Buka Figma</span>
            <i data-lucide="external-link" class="w-3 h-3 shrink-0"></i>
          </a>
          ${canEditFigma ? `<button type="button" data-figma-edit-id="${escapeAttr(item.id)}" aria-label="Edit link Figma untuk ${escapeAttr(item.name)}" class="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-pink-700 dark:hover:text-pink-300 cursor-pointer shrink-0 transition" title="Edit link Figma"><i data-lucide="pencil" class="w-3 h-3"></i></button>` : ''}
        </div>`;
    } else if (isEditing) {
      urlHtml = `
        <div class="mt-1.5 flex items-center gap-1">
          <input type="url" data-figma-url-input="${escapeAttr(item.id)}" aria-label="Link URL Figma untuk ${escapeAttr(item.name)}" value="${escapeAttr(item.figmaUrl || '')}" placeholder="https://figma.com/..." class="w-full min-w-[115px] px-2 py-1 rounded-lg text-[11px] bg-slate-50 dark:bg-slate-800 border border-pink-200 dark:border-pink-800/70 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500" />
          <button type="button" data-figma-save-id="${escapeAttr(item.id)}" aria-label="Simpan link Figma untuk ${escapeAttr(item.name)}" class="p-1 rounded-lg bg-pink-700 hover:bg-pink-800 text-white cursor-pointer shrink-0 transition" title="Simpan link Figma"><i data-lucide="circle-check" class="w-3.5 h-3.5"></i></button>
          ${url ? `<button type="button" data-figma-cancel-id="${escapeAttr(item.id)}" aria-label="Batal edit link Figma untuk ${escapeAttr(item.name)}" class="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 transition" title="Batal edit link"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>` : ''}
        </div>`;
    } else {
      urlHtml = `<div class="mt-1 text-[11px] text-slate-500 dark:text-slate-400 italic">Link belum diisi</div>`;
    }
  }

  return `
    <select ${canEditFigma ? '' : 'disabled'} data-figma-status-id="${escapeAttr(item.id)}" aria-label="Status Figma untuk ${escapeAttr(item.name)}"
      class="inline-select w-full px-2 py-1 rounded-lg text-xs font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed ${selectCls}">
      <option value="no_need" ${!needed ? 'selected' : ''}>No Need</option>
      <option value="need" ${needed ? 'selected' : ''}>Need</option>
    </select>
    ${urlHtml}`;
}

// Activity Log / Audit Trail Recorder
async function recordActivity(action, targetKey, targetName, detail) {
  if (!db || !firebaseUser || !currentUserProfile) return;
  try {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(docRef('activity_logs', id), {
      id,
      actorName: currentUserProfile.displayName || currentUserProfile.email.split('@')[0],
      actorEmail: currentUserProfile.email,
      actorRole: getUserRole(),
      action,
      targetKey: extractJiraDisplayKey(targetKey) || String(targetKey || '').trim(),
      targetName: targetName || '',
      detail: detail || '',
      timestamp: Date.now()
    });
  } catch (e) {
    console.error('recordActivity error:', e);
  }
}

// Match Logged-in User to Developer Roster ("My Tasks")
function getMatchedCurrentUserPics() {
  if (!currentUserProfile) return [];
  const allKnownPics = [
    ...DEV_OPTIONS.androDev.choices,
    ...DEV_OPTIONS.iosDev.choices,
    ...DEV_OPTIONS.beDev.choices,
    ...DEV_OPTIONS.qaDev.choices
  ];
  const nameTokens = String(currentUserProfile.displayName || '')
    .toLowerCase()
    .split(/[\s._-]+/)
    .filter(t => t.length >= 3);
  const emailLocal = String(currentUserProfile.email || '').split('@')[0].toLowerCase();
  return allKnownPics.filter(pic => {
    const p = pic.toLowerCase();
    return nameTokens.includes(p) || emailLocal.includes(p);
  });
}

function updateMyTasksButtonUI() {
  const btn = document.getElementById('myTasksFilterBtn');
  const lbl = document.getElementById('myTasksFilterLabel');
  const matched = getMatchedCurrentUserPics();
  if (btn) {
    btn.className = myTasksOnly
      ? 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-axis-600 text-white border border-axis-600 shadow-sm transition cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 hover:bg-axis-50 dark:hover:bg-axis-950/40 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition cursor-pointer';
  }
  if (lbl) {
    lbl.textContent = myTasksOnly
      ? `Tugas Saya (${matched.length > 0 ? matched.join(', ') : (currentUserProfile?.displayName || 'Me')})`
      : 'Tugas Saya (My Tasks)';
  }
}

window.toggleMyTasksFilter = function() {
  myTasksOnly = !myTasksOnly;
  saveViewState();
  updateMyTasksButtonUI();
  renderBacklogTable();
};

function applyNotesColumnPrefs() {
  const wrapper = document.getElementById('backlogTableWrapper');
  if (wrapper) {
    wrapper.classList.toggle('notes-frozen', freezeNotesCol);
    wrapper.classList.toggle('notes-wide', wideNotesCol);
  }

  const activeCls = 'inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold bg-axis-50 dark:bg-axis-950/60 text-axis-700 dark:text-axis-300 border border-axis-200 dark:border-axis-800 shadow-sm transition cursor-pointer';
  const inactiveCls = 'inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer';

  const freezeBtn = document.getElementById('toggleFreezeNotesBtn');
  if (freezeBtn) {
    freezeBtn.className = freezeNotesCol ? activeCls : inactiveCls;
    freezeBtn.setAttribute('aria-pressed', freezeNotesCol ? 'true' : 'false');
  }

  const wideBtn = document.getElementById('toggleWideNotesBtn');
  if (wideBtn) {
    wideBtn.className = wideNotesCol ? activeCls : inactiveCls;
    wideBtn.setAttribute('aria-pressed', wideNotesCol ? 'true' : 'false');
  }

  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('textarea[data-backlog-note-id]').forEach(ta => {
      ta.setAttribute('rows', wideNotesCol ? '6' : '4');
    });
  }
}

window.toggleFreezeNotes = function() {
  freezeNotesCol = !freezeNotesCol;
  saveViewState();
  applyNotesColumnPrefs();
};

window.toggleWideNotes = function() {
  wideNotesCol = !wideNotesCol;
  saveViewState();
  applyNotesColumnPrefs();
};

window.setBacklogViewMode = function(mode) {
  backlogViewMode = mode === 'kanban' ? 'kanban' : 'table';
  saveViewState();
  const tblBtn = document.getElementById('backlogViewTableBtn');
  const kbnBtn = document.getElementById('backlogViewKanbanBtn');
  const tblWrap = document.getElementById('backlogTableWrapper');
  const kbnWrap = document.getElementById('backlogKanbanContainer');
  const notesControls = document.getElementById('backlogTableNotesControls');

  if (tblBtn && kbnBtn) {
    tblBtn.className = backlogViewMode === 'table'
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-axis-700 dark:text-axis-300 shadow-sm transition cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer';
    kbnBtn.className = backlogViewMode === 'kanban'
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-axis-700 dark:text-axis-300 shadow-sm transition cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer';
  }
  if (tblWrap) tblWrap.classList.toggle('hidden', backlogViewMode !== 'table');
  if (kbnWrap) kbnWrap.classList.toggle('hidden', backlogViewMode !== 'kanban');
  if (notesControls) notesControls.classList.toggle('hidden', backlogViewMode !== 'table');
  applyNotesColumnPrefs();
  renderBacklogTable();
};

window.dismissDevBanner = function() {
  localStorage.setItem('axisnet_dev_banner_dismissed', '1');
  const banner = document.getElementById('devRoleOnboardingBanner');
  if (banner) banner.classList.add('hidden');
};

// Local 2-Month (60-Day) Session Metadata
function saveLocalSession(email, name, photoURL = '', authProvider = 'google') {
  const now = Date.now();
  const existing = readLocalSession();
  const loginAt = (existing && existing.email === String(email || '').toLowerCase() && existing.expiresAt > now)
    ? existing.loginAt
    : now;
  const expiresAt = (existing && existing.email === String(email || '').toLowerCase() && existing.expiresAt > now)
    ? existing.expiresAt
    : now + SESSION_DURATION_MS;

  const session = {
    email: String(email || '').toLowerCase(),
    name: name || String(email || '').split('@')[0],
    photoURL: photoURL || '',
    authProvider: authProvider || 'google',
    loginAt,
    expiresAt
  };
  currentSession = session;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {}
  return session;
}

function readLocalSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email || !parsed.expiresAt) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function clearLocalSession() {
  currentSession = null;
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
}

// =========================================================================
// 4. FIREBASE GMAIL OAUTH AUTHENTICATION, LOGIN LOGS & APPROVAL ROUTING
// =========================================================================
function safeCreateIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    try { window.lucide.createIcons(); } catch (e) {}
  }
}

function showScreen(name) {
  ['loading', 'auth', 'verify-email', 'pending', 'app'].forEach(n => {
    const el = document.getElementById(`screen-${n}`);
    if (el) el.classList.toggle('hidden', n !== name);
  });
  if (name !== 'app') {
    window.closeUiStudioPopover?.();
    window.closeBrandDoodlePopover?.();
    window.closeRosterSettingsModal?.();
    window.closeWorkspaceBackupModal?.();
    window.closeImportCsvModal?.();
    document.getElementById('uiStudioBtn')?.classList.add('hidden');
    document.getElementById('brandDoodleProfileBtn')?.classList.add('hidden');
    document.getElementById('openWorkspaceBackupBtn')?.classList.add('hidden');
    updateBrowserTabTitle(0, false);
  }
  safeCreateIcons();
}

function canEditGlobalBranding() {
  return Boolean(
    currentUserProfile
    && currentUserProfile.status !== 'pending'
    && currentUserProfile.status !== 'rejected'
    && isAdmin()
  );
}

function buildGlobalBrandingPayload() {
  const uiSnap = window.getUiStudioSnapshot?.() || { uiStyle: 'glass', uiAccent: 'violet', uiConfetti: false };
  const doodleSnap = window.getBrandDoodleSnapshot?.() || { doodleMode: 'auto', doodleCustomNote: '', doodleReducedMotion: false };
  return {
    uiStyle: String(uiSnap.uiStyle || 'glass'),
    uiAccent: String(uiSnap.uiAccent || 'violet'),
    uiConfetti: Boolean(uiSnap.uiConfetti),
    doodleMode: String(doodleSnap.doodleMode || 'auto'),
    doodleCustomNote: String(doodleSnap.doodleCustomNote || '').slice(0, 80),
    doodleReducedMotion: Boolean(doodleSnap.doodleReducedMotion),
    updatedAt: Date.now()
  };
}

async function flushGlobalBrandingSave(silent = false) {
  if (brandingSaveTimer) {
    clearTimeout(brandingSaveTimer);
    brandingSaveTimer = null;
  }
  pendingBrandingSave = false;
  if (!canEditGlobalBranding() || !db) return;

  indicateSaving('Menyimpan tema global...');
  try {
    await setDoc(docRef('settings', 'branding'), buildGlobalBrandingPayload());
    indicateSaved();
    if (!silent && Date.now() - brandingToastAt > 2500) {
      brandingToastAt = Date.now();
      showToast('Tema & logo global diperbarui untuk semua user');
    }
  } catch (err) {
    console.error('Save global branding failed:', err);
    indicateSaveError(err);
  }
}

function scheduleGlobalBrandingSave(debounced = false) {
  if (!canEditGlobalBranding() || !db) return;
  if (brandingSaveTimer) {
    clearTimeout(brandingSaveTimer);
    brandingSaveTimer = null;
  }
  if (debounced) {
    pendingBrandingSave = true;
    brandingSaveTimer = setTimeout(() => {
      flushGlobalBrandingSave(true);
    }, 450);
  } else {
    flushGlobalBrandingSave(false);
  }
}

function bindGlobalBrandingControls() {
  window.configureUiStudioSync?.({
    canEdit: canEditGlobalBranding,
    onChange: () => scheduleGlobalBrandingSave(false)
  });
  window.configureBrandDoodleSync?.({
    canEdit: canEditGlobalBranding,
    onChange: (_snap, meta) => scheduleGlobalBrandingSave(Boolean(meta?.debounced))
  });
}

function startGlobalBrandingListener() {
  if (!db || unsubGlobalBranding) return;
  try {
    unsubGlobalBranding = onSnapshot(docRef('settings', 'branding'), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() || {};
      window.applyGlobalUiStudioConfig?.(data);
      window.applyGlobalBrandDoodleConfig?.(data);
    }, (err) => {
      console.warn('Global branding sync unavailable:', err?.code || err);
    });
  } catch (err) {
    console.warn('Global branding listener failed to attach:', err?.code || err);
  }
}

function showAuthAlert(msg) {
  const box = document.getElementById('authSessionAlert');
  const txt = document.getElementById('authSessionAlertText');
  if (!box || !txt) return;
  txt.textContent = msg || '';
  box.classList.toggle('hidden', !msg);
}

function showAuthInfo(msg) {
  const box = document.getElementById('authInfoBox');
  if (!box) return;
  box.textContent = msg || '';
  box.classList.toggle('hidden', !msg);
}

function showAuthError(msg) {
  const box = document.getElementById('authErrorBox');
  if (!box) return;
  box.textContent = msg || '';
  box.classList.toggle('hidden', !msg);
}

function setAuthButtonsDisabled(disabled) {
  ['googleAuthBtn', 'emailSignInBtn', 'emailSignUpBtn', 'forgotPasswordBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = Boolean(disabled);
  });
}

window.switchAuthMode = function(mode = 'signin') {
  const isSignUp = mode === 'signup';
  const signInForm = document.getElementById('emailSignInForm');
  const signUpForm = document.getElementById('emailSignUpForm');
  const signInBtn = document.getElementById('authTabBtnSignIn');
  const signUpBtn = document.getElementById('authTabBtnSignUp');

  if (signInForm) signInForm.classList.toggle('hidden', isSignUp);
  if (signUpForm) signUpForm.classList.toggle('hidden', !isSignUp);

  const activeCls = 'py-2 px-3 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-axis-700 dark:text-white shadow-sm cursor-pointer transition';
  const inactiveCls = 'py-2 px-3 rounded-lg text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer transition';
  if (signInBtn) signInBtn.className = isSignUp ? inactiveCls : activeCls;
  if (signUpBtn) signUpBtn.className = isSignUp ? activeCls : inactiveCls;

  showAuthError('');
  showAuthInfo('');
  safeCreateIcons();
};

window.togglePasswordVisibility = function(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const reveal = input.type === 'password';
  input.type = reveal ? 'text' : 'password';
  if (btnEl) {
    btnEl.innerHTML = reveal
      ? '<i data-lucide="eye-off" class="w-4 h-4"></i>'
      : '<i data-lucide="eye" class="w-4 h-4"></i>';
    safeCreateIcons();
  }
};

function mapAuthError(err, providerLabel = 'Login') {
  const code = (err && err.code) || '';
  const host = window.location.hostname || 'domain-ini';
  const isEmail = String(providerLabel || '').toLowerCase().includes('email');

  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Email atau password salah. Pastikan akun sudah terdaftar atau klik tab Daftar.';
  }
  if (code.includes('email-already-in-use')) {
    return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk atau gunakan tombol Google (Gmail).';
  }
  if (code.includes('weak-password')) {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (code.includes('invalid-email')) {
    return 'Format alamat email tidak valid.';
  }
  if (code.includes('too-many-requests')) {
    return 'Terlalu banyak percobaan gagal. Tunggu beberapa menit lalu coba lagi, atau klik Lupa password.';
  }
  if (code.includes('operation-not-allowed')) {
    if (isEmail) {
      return 'Provider login Email/Password belum aktif: buka Firebase Console -> Authentication -> Sign-in method -> Email/Password, lalu Enable.';
    }
    return 'Provider login Google belum aktif: buka Firebase Console -> Authentication -> Sign-in method, lalu Enable Google.';
  }
  if (code.includes('account-exists-with-different-credential')) {
    return 'Email ini sudah terdaftar menggunakan metode login lain. Silakan login menggunakan metode yang sama saat pertama mendaftar.';
  }
  if (code.includes('unauthorized-domain')) {
    return `Domain "${host}" belum di-whitelist. Tambahkan "${host}" di Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (code.includes('popup-blocked')) {
    return `Popup ${providerLabel} diblokir browser. Izinkan popup untuk halaman ini atau buka langsung di tab browser baru.`;
  }
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
    return `Jendela login ${providerLabel} ditutup sebelum selesai. Silakan klik lagi.`;
  }
  if (code.includes('permission-denied')) {
    return 'Akses Firestore ditolak. Pastikan Firestore Rules terbaru sudah di-Publish untuk user yang terautentikasi.';
  }
  return (err && err.message) || 'Terjadi kesalahan saat proses autentikasi.';
}

async function logAuthEvent(email, name, event, expiresAt = null) {
  if (!email || !db || !firebaseUser) return;
  try {
    const logId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await setDoc(docRef('login_logs', logId), {
      id: logId,
      email: email.toLowerCase(),
      name: name || email.split('@')[0],
      event,
      timestamp: Date.now(),
      expiresAt: expiresAt || null,
      deviceInfo: getDeviceInfo()
    });
  } catch (e) {
    console.error('Failed to write login log:', e);
  }
}

function getSupportedAuthProvider(user) {
  if (!user || !user.email) return null;
  const providers = Array.isArray(user.providerData) ? user.providerData : [];
  if (providers.some(p => p && p.providerId === 'google.com')) return 'google';
  if (providers.some(p => p && p.providerId === 'password')) return 'password';
  return null;
}

function isSupportedAuthenticatedUser(user) {
  return Boolean(getSupportedAuthProvider(user));
}

function getProviderLabel(provider) {
  return provider === 'password' ? 'Email & Password' : 'Google (Gmail)';
}

function getProviderBadgeHtml(provider, longLabel = false) {
  if (provider === 'password') {
    const text = longLabel ? '✓ Email & Password' : '✓ Email';
    return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">${text}</span>`;
  }
  if (provider === 'google') {
    const text = longLabel ? '✓ Gmail Verified' : '✓ Google';
    return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">${text}</span>`;
  }
  return '';
}

async function bootstrapFirebaseAuth() {
  bindGlobalBrandingControls();
  if (!auth || !db) {
    showScreen('auth');
    showAuthError('Konfigurasi Firebase gagal dimuat.');
    return;
  }
  startGlobalBrandingListener();

  try {
    try {
      await withTimeout(auth.authStateReady(), 10000, 'Timeout memuat sesi Firebase Auth.');
    } catch (e) {
      console.error('authStateReady error:', e);
    }

    const activeUser = auth.currentUser;
    const saved = readLocalSession();
    const detectedProvider = getSupportedAuthProvider(activeUser);

    if (!activeUser || !activeUser.email || !detectedProvider) {
      if (activeUser) {
        try { await signOut(auth); } catch (e) {}
      }
      clearLocalSession();
      if (activeUser && !detectedProvider) {
        showAuthAlert('Login hanya diizinkan menggunakan Email & Password atau Akun Google (Gmail).');
      }
      showScreen('auth');
      return;
    }

    const verifiedEmail = String(activeUser.email).toLowerCase();

    if (saved && saved.email === verifiedEmail && Date.now() >= saved.expiresAt) {
      clearLocalSession();
      firebaseUser = activeUser;
      await logAuthEvent(verifiedEmail, activeUser.displayName || verifiedEmail.split('@')[0], 'SESSION_EXPIRED', saved.expiresAt);
      try { await signOut(auth); } catch (e) {}
      firebaseUser = null;
      showAuthAlert('Sesi login kamu sudah habis (batas 14 hari). Silakan login kembali dengan Email & Password atau Akun Google (Gmail).');
      showScreen('auth');
      return;
    }

    firebaseUser = activeUser;
    const activeProvider = detectedProvider || saved?.authProvider || 'google';
    if (activeProvider === 'password' && activeUser.emailVerified === false) {
      pendingVerifyDisplayName = activeUser.displayName || '';
      await showEmailVerificationScreen(activeUser, false);
      return;
    }

    const displayName = activeUser.displayName || (saved && saved.email === verifiedEmail ? saved.name : '') || verifiedEmail.split('@')[0];
    const photoURL = sanitizeHttpUrl(activeUser.photoURL || '');
    const session = saveLocalSession(verifiedEmail, displayName, photoURL, activeProvider);

    await checkAndRouteUser(verifiedEmail, displayName, true, session, photoURL, activeProvider);
  } catch (err) {
    console.error('bootstrapFirebaseAuth error:', err);
    clearLocalSession();
    firebaseUser = null;
    showScreen('auth');
    showAuthError(mapAuthError(err));
  }
}

async function showEmailVerificationScreen(user, justSent = false) {
  await removeMyPresence();
  teardownDashboardListeners();
  currentUserProfile = null;
  const emailEl = document.getElementById('verifyEmailAddress');
  const statusEl = document.getElementById('verifyEmailStatus');
  if (emailEl) emailEl.textContent = String(user?.email || '').toLowerCase() || '-';
  if (statusEl) {
    statusEl.textContent = justSent
      ? 'Link verifikasi telah dikirim! Buka email kamu (cek Inbox atau Spam), klik link verifikasi, lalu tekan "Saya Sudah Verifikasi Email".'
      : 'Email kamu belum terverifikasi. Klik link verifikasi di Inbox/Spam atau tekan "Kirim Ulang Link".';
  }
  showScreen('verify-email');
  safeCreateIcons();
}

async function finishFirebaseLogin(user, nameInput = '', providerName = '') {
  const detected = getSupportedAuthProvider(user);
  if (!detected) {
    try { await signOut(auth); } catch (e) {}
    firebaseUser = null;
    clearLocalSession();
    showAuthError('Akses ditolak: Wajib menggunakan Email & Password atau Akun Google (Gmail).');
    return;
  }
  const resolvedProvider = providerName || detected;
  firebaseUser = user;
  if (resolvedProvider === 'password' && user.emailVerified === false) {
    pendingVerifyDisplayName = (nameInput || user.displayName || '').trim();
    const justSent = lastVerificationEmailSentAt > 0 && (Date.now() - lastVerificationEmailSentAt) < 10000;
    await showEmailVerificationScreen(user, justSent);
    return;
  }
  const email = String(user.email || '').toLowerCase();
  const name = (nameInput || user.displayName || '').trim() || email.split('@')[0];
  const photoURL = sanitizeHttpUrl(user.photoURL || '');
  const session = saveLocalSession(email, name, photoURL, resolvedProvider);
  await checkAndRouteUser(email, name, false, session, photoURL, resolvedProvider);
}

window.handleGoogleAuth = async function() {
  if (!auth) {
    showAuthError('Firebase belum dikonfigurasi.');
    return;
  }
  setAuthButtonsDisabled(true);
  showAuthError('');
  showAuthInfo('');
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    await finishFirebaseLogin(cred.user, '', 'google');
  } catch (err) {
    console.error('Google auth error:', err);
    showAuthError(mapAuthError(err, 'Google (Gmail)'));
  } finally {
    setAuthButtonsDisabled(false);
  }
};

window.handleEmailSignIn = async function(e) {
  e?.preventDefault?.();
  if (!auth) {
    showAuthError('Firebase belum dikonfigurasi.');
    return;
  }
  const emailInput = document.getElementById('signInEmail');
  const passInput = document.getElementById('signInPassword');
  const email = (emailInput?.value || '').trim().toLowerCase();
  const password = passInput?.value || '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAuthError('Masukkan alamat email yang valid.');
    return;
  }
  if (!password) {
    showAuthError('Masukkan password kamu.');
    return;
  }

  setAuthButtonsDisabled(true);
  showAuthError('');
  showAuthInfo('');
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await finishFirebaseLogin(cred.user, cred.user.displayName || '', 'password');
    if (passInput) passInput.value = '';
  } catch (err) {
    console.error('Email sign-in error:', err);
    showAuthError(mapAuthError(err, 'Email & Password'));
  } finally {
    setAuthButtonsDisabled(false);
  }
};

window.handleEmailSignUp = async function(e) {
  e?.preventDefault?.();
  if (!auth) {
    showAuthError('Firebase belum dikonfigurasi.');
    return;
  }
  const nameInput = document.getElementById('signUpName');
  const emailInput = document.getElementById('signUpEmail');
  const passInput = document.getElementById('signUpPassword');
  const confirmInput = document.getElementById('signUpConfirmPassword');

  const cleanName = (nameInput?.value || '').trim();
  const email = (emailInput?.value || '').trim().toLowerCase();
  const password = passInput?.value || '';
  const confirmPassword = confirmInput?.value || '';

  if (cleanName.length < 2) {
    showAuthError('Masukkan nama lengkap minimal 2 karakter.');
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAuthError('Masukkan alamat email yang valid.');
    return;
  }
  const pwCheck = validatePasswordStrength(password);
  if (!pwCheck.valid) {
    showAuthError(pwCheck.message);
    return;
  }
  if (password !== confirmPassword) {
    showAuthError('Konfirmasi password tidak cocok.');
    return;
  }

  setAuthButtonsDisabled(true);
  showAuthError('');
  showAuthInfo('');
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch (profErr) {
      console.warn('updateProfile warning:', profErr);
    }
    try {
      await sendEmailVerification(cred.user);
      lastVerificationEmailSentAt = Date.now();
    } catch (verErr) {
      console.warn('sendEmailVerification warning:', verErr);
    }
    await finishFirebaseLogin(cred.user, cleanName, 'password');
    if (passInput) passInput.value = '';
    if (confirmInput) confirmInput.value = '';
  } catch (err) {
    console.error('Email sign-up error:', err);
    showAuthError(mapAuthError(err, 'Email & Password'));
  } finally {
    setAuthButtonsDisabled(false);
  }
};

window.updateSignUpPasswordStrength = function(pw) {
  const hint = document.getElementById('signUpPasswordHint');
  const meter = document.getElementById('signUpPasswordMeter');
  const res = validatePasswordStrength(pw);
  if (meter && meter.children) {
    const colors = ['bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500'];
    const activeColor = res.score > 0 ? colors[Math.min(3, res.score - 1)] : '';
    Array.from(meter.children).forEach((seg, idx) => {
      seg.className = `h-1.5 rounded-full transition-colors ${idx < res.score ? activeColor : 'bg-slate-200 dark:bg-slate-700'}`;
    });
  }
  if (hint) {
    hint.textContent = !pw
      ? 'Min. 10 karakter dengan huruf besar, huruf kecil, dan angka.'
      : (res.valid ? '✓ Password kuat dan memenuhi kebijakan keamanan.' : res.message);
    hint.className = `mt-1 text-xs ${!pw ? 'text-slate-600 dark:text-slate-400' : (res.valid ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400')}`;
  }
};

window.resendVerificationEmail = async function() {
  const statusEl = document.getElementById('verifyEmailStatus');
  if (!firebaseUser) {
    showScreen('auth');
    return;
  }
  const now = Date.now();
  const waitMs = 45000 - (now - lastVerificationEmailSentAt);
  if (lastVerificationEmailSentAt > 0 && waitMs > 0) {
    const secs = Math.ceil(waitMs / 1000);
    if (statusEl) statusEl.textContent = `Tunggu ${secs} detik sebelum mengirim ulang link verifikasi.`;
    showToast(`Tunggu ${secs} detik sebelum kirim ulang.`);
    return;
  }
  const btn = document.getElementById('verifyResendBtn');
  if (btn) btn.disabled = true;
  try {
    await sendEmailVerification(firebaseUser);
    lastVerificationEmailSentAt = Date.now();
    if (statusEl) statusEl.textContent = `Link verifikasi baru telah dikirim ke ${firebaseUser.email}. Cek Inbox atau folder Spam.`;
    showToast('Link verifikasi dikirim ulang!');
  } catch (err) {
    console.error('resendVerificationEmail error:', err);
    const msg = mapAuthError(err, 'Email Verifikasi');
    if (statusEl) statusEl.textContent = msg;
    showToast(msg);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.recheckEmailVerification = async function() {
  const statusEl = document.getElementById('verifyEmailStatus');
  if (!firebaseUser) {
    showScreen('auth');
    return;
  }
  const btn = document.getElementById('verifyRecheckBtn');
  if (btn) btn.disabled = true;
  try {
    if (typeof firebaseUser.reload === 'function') {
      await withTimeout(firebaseUser.reload(), 8000, 'Timeout memeriksa status verifikasi email.');
    }
    if (typeof firebaseUser.getIdToken === 'function') {
      await firebaseUser.getIdToken(true);
    }
    if (firebaseUser.emailVerified) {
      showToast('✅ Email terverifikasi! Memeriksa status akses...');
      await finishFirebaseLogin(firebaseUser, pendingVerifyDisplayName || firebaseUser.displayName || '', 'password');
    } else if (statusEl) {
      statusEl.textContent = 'Email belum terdeteksi terverifikasi. Pastikan kamu sudah mengklik link di email (cek Inbox / Spam), lalu coba lagi.';
    }
  } catch (err) {
    console.error('recheckEmailVerification error:', err);
    const msg = mapAuthError(err, 'Verifikasi Email');
    if (statusEl) statusEl.textContent = msg;
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.handleForgotPassword = async function() {
  if (!auth) {
    showAuthError('Firebase belum dikonfigurasi.');
    return;
  }
  const email = (document.getElementById('signInEmail')?.value || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAuthInfo('');
    showAuthError('Masukkan alamat email kamu di kolom Email terlebih dahulu untuk reset password.');
    return;
  }

  setAuthButtonsDisabled(true);
  showAuthError('');
  showAuthInfo('');
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthInfo(`Link reset password telah dikirim ke ${email}. Cek Inbox atau folder Spam kamu.`);
  } catch (err) {
    console.error('Forgot password error:', err);
    showAuthError(mapAuthError(err, 'Email & Password'));
  } finally {
    setAuthButtonsDisabled(false);
  }
};

async function checkAndRouteUser(email, displayName, isAuto = false, sessionObj = null, photoURL = '', authProvider = 'google') {
  email = String(email).toLowerCase();
  const normalizedProvider = authProvider === 'password' ? 'password' : 'google';
  try {
    const session = sessionObj || currentSession || saveLocalSession(email, displayName, photoURL, normalizedProvider);
    const userRef = docRef('users', email);
    const mySnap = await withTimeout(getDoc(userRef), 10000, 'Timeout memeriksa profil akun.');

    let profile;
    if (!mySnap.exists()) {
      profile = {
        email,
        displayName: displayName || email.split('@')[0],
        photoURL: sanitizeHttpUrl(photoURL),
        authProvider: normalizedProvider,
        role: 'dev',
        status: 'pending',
        requestedAt: Date.now()
      };
      await setDoc(userRef, profile);
    } else {
      profile = mySnap.data();
      const patch = {};
      const cleanPhoto = sanitizeHttpUrl(photoURL);
      if (cleanPhoto && profile.photoURL !== cleanPhoto) patch.photoURL = cleanPhoto;
      if ((normalizedProvider === 'google' || normalizedProvider === 'password') && profile.authProvider !== normalizedProvider) {
        patch.authProvider = normalizedProvider;
      }
      if (displayName && !profile.displayName) patch.displayName = displayName;
      if (Object.keys(patch).length > 0) {
        await updateDoc(userRef, patch);
        profile = { ...profile, ...patch };
      }
    }

    if (profile.forceReloginAfter && session.loginAt < profile.forceReloginAfter) {
      clearLocalSession();
      await logAuthEvent(email, profile.displayName, 'FORCE_RELOGIN', session.expiresAt);
      try { await signOut(auth); } catch (e) {}
      firebaseUser = null;
      showAuthAlert('Sesi kamu di-reset oleh Admin. Silakan login kembali.');
      showScreen('auth');
      return;
    }

    await logAuthEvent(email, profile.displayName, isAuto ? 'AUTO_LOGIN' : 'FRESH_LOGIN', session.expiresAt);

    if (profile.status === 'approved') {
      try {
        await updateDoc(userRef, { lastLoginAt: session.loginAt, sessionExpiresAt: session.expiresAt });
        profile = { ...profile, lastLoginAt: session.loginAt, sessionExpiresAt: session.expiresAt };
      } catch (e) {
        console.error('Update last login error:', e);
      }
    }

    if (profile.status === 'approved') {
      if (currentUserProfile && currentUserProfile.email !== email && dashboardInitialized) {
        await removeMyPresence();
        teardownDashboardListeners();
      }
      currentUserProfile = profile;
      watchMyUserDoc(email);
      await enterDashboard();
    } else {
      await removeMyPresence();
      teardownDashboardListeners();
      currentUserProfile = profile;
      watchMyUserDoc(email);
      renderPendingScreen(profile);
      showScreen('pending');
    }
  } catch (err) {
    console.error('checkAndRouteUser error:', err);
    showAuthError(mapAuthError(err, getProviderLabel(normalizedProvider)));
    showScreen('auth');
  }
}

function watchMyUserDoc(email) {
  if (unsubUserWatch) { unsubUserWatch(); unsubUserWatch = null; }
  unsubUserWatch = onSnapshot(docRef('users', email), async (snap) => {
    if (!snap.exists()) {
      await removeMyPresence();
      teardownDashboardListeners();
      if (unsubUserWatch) { unsubUserWatch(); unsubUserWatch = null; }
      clearLocalSession();
      currentUserProfile = null;
      try { if (auth) await signOut(auth); } catch (e) {}
      firebaseUser = null;
      showAuthAlert('Akun kamu telah dihapus atau dicabut aksesnya oleh Admin.');
      showScreen('auth');
      return;
    }
    const data = snap.data();
    const prevRole = currentUserProfile?.role;
    currentUserProfile = { ...(currentUserProfile || {}), ...data };

    if (data.forceReloginAfter && currentSession && currentSession.loginAt < data.forceReloginAfter) {
      await logAuthEvent(email, data.displayName, 'FORCE_RELOGIN', currentSession.expiresAt);
      await removeMyPresence();
      teardownDashboardListeners();
      if (unsubUserWatch) { unsubUserWatch(); unsubUserWatch = null; }
      clearLocalSession();
      currentUserProfile = null;
      try { await signOut(auth); } catch (e) {}
      firebaseUser = null;
      showAuthAlert('Sesi kamu di-reset oleh Admin. Silakan login kembali.');
      showScreen('auth');
      return;
    }

    if (data.status === 'approved') {
      if (!dashboardInitialized) {
        await enterDashboard();
      } else if (prevRole !== data.role) {
        updateHeaderForUser();
        if (isAdmin()) {
          startAdminListeners();
        } else {
          stopAdminListeners();
          if (activeTab === 'accounts') switchTab('dashboard');
        }
        refreshAllViews();
      }
    } else {
      await removeMyPresence();
      teardownDashboardListeners();
      renderPendingScreen(currentUserProfile);
      showScreen('pending');
    }
  }, (err) => console.error('User watch error:', err));
}

function renderPendingScreen(profileArg) {
  const prof = profileArg || currentUserProfile;
  const isRejected = prof?.status === 'rejected';
  const email = prof?.email || '';
  const displayName = prof?.displayName || (email ? email.split('@')[0] : '-');
  const provider = prof?.authProvider || currentSession?.authProvider || '';
  const photoURL = sanitizeHttpUrl(prof?.photoURL || currentSession?.photoURL || '');

  const iconWrap = document.getElementById('pendingIconWrap');
  const badgeEl = document.getElementById('pendingStatusBadge');
  const titleEl = document.getElementById('pendingTitle');
  const msgEl = document.getElementById('pendingMessage');
  const photoEl = document.getElementById('pendingUserPhoto');
  const avatarEl = document.getElementById('pendingUserAvatar');
  const nameEl = document.getElementById('pendingUserName');
  const providerEl = document.getElementById('pendingProviderBadge');
  const userEmailEl = document.getElementById('pendingUserEmail');
  const requestedAtEl = document.getElementById('pendingRequestedAt');
  const emailNoticeEl = document.getElementById('pendingEmailNotice');
  const noticeEmailEl = document.getElementById('pendingNoticeEmail');
  const liveBarEl = document.getElementById('pendingLiveBar');

  if (photoEl && avatarEl) {
    if (photoURL) {
      photoEl.src = photoURL;
      photoEl.classList.remove('hidden');
      avatarEl.classList.add('hidden');
    } else {
      avatarEl.textContent = getInitials(displayName);
      avatarEl.classList.remove('hidden');
      photoEl.src = EMPTY_AVATAR_SRC;
      photoEl.classList.add('hidden');
    }
  }
  if (nameEl) nameEl.textContent = displayName || '-';
  if (providerEl) providerEl.innerHTML = getProviderBadgeHtml(provider, false);
  if (userEmailEl) userEmailEl.textContent = email || '-';
  if (requestedAtEl) requestedAtEl.textContent = `Diajukan: ${prof?.requestedAt ? formatDateShort(prof.requestedAt) : 'Baru saja'}`;
  if (noticeEmailEl) noticeEmailEl.textContent = email || '-';
  if (emailNoticeEl) emailNoticeEl.classList.toggle('hidden', isRejected);
  if (liveBarEl) liveBarEl.classList.toggle('hidden', isRejected);

  if (isRejected) {
    if (iconWrap) {
      iconWrap.className = 'w-16 h-16 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 flex items-center justify-center';
      iconWrap.innerHTML = '<i id="pendingIcon" data-lucide="triangle-alert" class="w-8 h-8"></i>';
    }
    if (badgeEl) {
      badgeEl.textContent = '⛔ Status: Access Declined';
      badgeEl.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
    }
    if (titleEl) titleEl.textContent = 'Permintaan Akses Ditolak';
    if (msgEl) msgEl.textContent = 'Email kamu belum diizinkan mengakses dashboard ini. Hubungi PM Jonathan Kurnia jika ini adalah kekeliruan.';
  } else {
    if (iconWrap) {
      iconWrap.className = 'w-16 h-16 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center';
      iconWrap.innerHTML = '<i id="pendingIcon" data-lucide="clock" class="w-8 h-8 animate-pulse"></i>';
    }
    if (badgeEl) {
      badgeEl.textContent = '⏳ Status: Pending Approval';
      badgeEl.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    }
    if (titleEl) titleEl.textContent = 'Menunggu Approval PM';
    if (msgEl) {
      msgEl.innerHTML = `Permintaan akses untuk <span id="pendingEmailText" class="font-bold text-slate-800 dark:text-slate-200">${escapeHtml(email)}</span> telah masuk ke antrean <span class="font-semibold text-axis-600 dark:text-axis-400">Jonathan Kurnia</span> dengan role default <span class="font-semibold text-teal-600 dark:text-teal-400">Dev</span>.`;
    }
  }
  safeCreateIcons();
}

window.recheckPendingApprovalStatus = async function() {
  if (!db || !currentUserProfile?.email) return;
  const btn = document.getElementById('pendingRefreshBtn');
  if (btn) btn.disabled = true;
  try {
    const userRef = docRef('users', currentUserProfile.email.toLowerCase());
    let snap = null;
    try {
      snap = await withTimeout(getDocFromServer(userRef), 8000, 'Timeout memeriksa status approval.');
    } catch (e) {
      snap = await getDoc(userRef);
    }
    if (!snap || !snap.exists()) {
      showToast('Akun tidak ditemukan atau akses dicabut oleh Admin.');
      return;
    }
    const data = snap.data();
    currentUserProfile = { ...(currentUserProfile || {}), ...data };
    if (data.status === 'approved') {
      if (!dashboardInitialized) {
        await enterDashboard();
      } else {
        updateHeaderForUser();
        showScreen('app');
      }
      showToast('🎉 Akun kamu sudah disetujui! Membuka dashboard...');
    } else if (data.status === 'rejected') {
      renderPendingScreen(currentUserProfile);
      showToast('Akses untuk akun ini masih ditolak.');
    } else {
      renderPendingScreen(currentUserProfile);
      showToast('Status masih Pending Approval.');
    }
  } catch (err) {
    console.error('recheckPendingApprovalStatus error:', err);
    showToast('Gagal memeriksa status approval. Coba lagi sebentar.');
  } finally {
    if (btn) btn.disabled = false;
  }
};

function stopAdminListeners() {
  if (unsubUsers) { unsubUsers(); unsubUsers = null; }
  if (unsubLogs) { unsubLogs(); unsubLogs = null; }
  if (unsubEmailSettings) { unsubEmailSettings(); unsubEmailSettings = null; }
  updateBrowserTabTitle(0, false);
}

function teardownDashboardListeners() {
  if (unsubBacklog) { unsubBacklog(); unsubBacklog = null; }
  if (unsubFinished) { unsubFinished(); unsubFinished = null; }
  if (unsubStoredDeploy) { unsubStoredDeploy(); unsubStoredDeploy = null; }
  if (unsubReleaseItems) { unsubReleaseItems(); unsubReleaseItems = null; }
  if (unsubReleaseVersions) { unsubReleaseVersions(); unsubReleaseVersions = null; }
  if (unsubSprints) { unsubSprints(); unsubSprints = null; }
  stopAdminListeners();
  if (unsubPresence) { unsubPresence(); unsubPresence = null; }
  if (unsubActivityLogs) { unsubActivityLogs(); unsubActivityLogs = null; }
  if (unsubSettings) { unsubSettings(); unsubSettings = null; }
  if (unsubRosterSettings) { unsubRosterSettings(); unsubRosterSettings = null; }
  resetLocalRosterToDefaults();
  destroyDashboardCharts();
  if (presenceInterval) { clearInterval(presenceInterval); presenceInterval = null; }
  if (presenceRefreshInterval) { clearInterval(presenceRefreshInterval); presenceRefreshInterval = null; }
  if (releaseRolloverInterval) { clearInterval(releaseRolloverInterval); releaseRolloverInterval = null; }
  if (syncSavedTimeout) { clearTimeout(syncSavedTimeout); syncSavedTimeout = null; }
  resetReleaseRolloverGuard();

  clearPendingNotesAndTimers();

  allUsers = [];
  loginLogs = [];
  activityLogs = [];
  liveVisitors = [];
  emailNotifSettings = defaultEmailNotifSettings();
  prevPendingCount = null;
  pendingBacklogRerender = false;
  pendingReleaseRerender = false;
  backlogLoaded = false;
  sprintsLoaded = false;
  releasesLoaded = false;
  dashboardInitialized = false;
}

window.handleLogout = async function() {
  if (pendingBrandingSave) {
    try { await flushGlobalBrandingSave(true); } catch (e) {}
  }
  if (brandingSaveTimer) {
    clearTimeout(brandingSaveTimer);
    brandingSaveTimer = null;
  }
  pendingBrandingSave = false;

  const email = currentUserProfile?.email || currentSession?.email;
  const name = currentUserProfile?.displayName || currentSession?.name;
  await removeMyPresence();
  if (email) {
    await logAuthEvent(email, name, 'LOGOUT', null);
  }
  clearLocalSession();
  teardownDashboardListeners();
  if (unsubUserWatch) { unsubUserWatch(); unsubUserWatch = null; }
  try { if (auth) await signOut(auth); } catch (e) {}
  firebaseUser = null;
  currentUserProfile = null;
  const pp = document.getElementById('profilePopover');
  if (pp) pp.classList.add('hidden');
  window.closeUiStudioPopover?.();
  window.closeBrandDoodlePopover?.();
  window.closeRosterSettingsModal?.();
  window.closeWorkspaceBackupModal?.();
  window.closeImportCsvModal?.();
  document.getElementById('uiStudioBtn')?.classList.add('hidden');
  document.getElementById('brandDoodleProfileBtn')?.classList.add('hidden');
  document.getElementById('openWorkspaceBackupBtn')?.classList.add('hidden');
  updateBrowserTabTitle(0, false);
  showAuthAlert('');
  showAuthError('');
  showAuthInfo('');
  showScreen('auth');
};

// =========================================================================
// 5. DASHBOARD INITIALIZATION, FIRESTORE SEEDING & REAL-TIME LISTENERS
// =========================================================================
async function seedIfEmpty(forceSeed = false) {
  if (!firebaseUser || !db) return;
  try {
    const seedMetaRef = docRef('settings', 'seed_meta');
    if (!forceSeed) {
      let metaSnap = null;
      try {
        metaSnap = await getDocFromServer(seedMetaRef);
      } catch (e) {
        metaSnap = await getDoc(seedMetaRef);
      }
      if (metaSnap && metaSnap.exists() && metaSnap.data()?.initialized === true) {
        return;
      }
    }

    let bSnap, fSnap, sSnap, rvSnap;
    try {
      [bSnap, fSnap, sSnap, rvSnap] = await Promise.all([
        getDocsFromServer(colRef('backlog')),
        getDocsFromServer(colRef('finished')),
        getDocsFromServer(colRef('sprints')),
        getDocsFromServer(colRef('release_versions'))
      ]);
    } catch (serverErr) {
      [bSnap, fSnap, sSnap, rvSnap] = await Promise.all([
        getDocs(colRef('backlog')),
        getDocs(colRef('finished')),
        getDocs(colRef('sprints')),
        getDocs(colRef('release_versions'))
      ]);
    }

    const batch = writeBatch(db);
    if (bSnap.empty) {
      for (const item of INITIAL_BACKLOG) {
        batch.set(docRef('backlog', item.id), item);
      }
    }
    if (fSnap.empty) {
      for (const item of INITIAL_FINISHED) {
        batch.set(docRef('finished', item.id), item);
      }
    }
    if (sSnap.empty) {
      for (const sp of INITIAL_SPRINTS) {
        batch.set(docRef('sprints', sp.id), sp);
      }
    }
    if (rvSnap.empty) {
      for (const rv of INITIAL_RELEASE_VERSIONS) {
        batch.set(docRef('release_versions', rv.id), rv);
      }
    }

    batch.set(seedMetaRef, { initialized: true, seededAt: Date.now() }, { merge: true });
    await batch.commit();
  } catch (err) {
    console.error('Seed error:', err);
  }
}

function startAdminListeners() {
  if (!isAdmin()) return;
  if (unsubUsers) unsubUsers();
  unsubUsers = onSnapshot(colRef('users'), (snap) => {
    allUsers = snap.docs.map(d => ({ email: d.id, ...d.data() }));
    const pendingCount = allUsers.filter(u => u.status === 'pending').length;
    if (prevPendingCount !== null && pendingCount > prevPendingCount && dashboardInitialized) {
      showToast(`🔔 Ada ${pendingCount} akun baru menunggu approval!`);
    }
    prevPendingCount = pendingCount;
    window.updateAdminBadgesAndLists?.();
  }, (err) => console.error('Users listener error:', err));

  if (unsubLogs) unsubLogs();
  unsubLogs = onSnapshot(query(colRef('login_logs'), orderBy('timestamp', 'desc'), limit(200)), (snap) => {
    loginLogs = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (activeTab === 'accounts') window.renderLoginLogs?.();
  }, (err) => console.error('Logs listener error:', err));

  if (unsubEmailSettings) unsubEmailSettings();
  unsubEmailSettings = onSnapshot(docRef('admin_settings', 'email_notifications'), (snap) => {
    emailNotifSettings = snap.exists()
      ? { ...defaultEmailNotifSettings(), ...snap.data() }
      : defaultEmailNotifSettings();
    renderEmailNotifSettingsForm(ctx);
  }, (err) => console.error('Email settings listener error:', err));
}

function startRealtimeListeners() {
  if (unsubBacklog) unsubBacklog();
  unsubBacklog = onSnapshot(colRef('backlog'), (snap) => {
    backlogLoaded = true;
    backlogItems = snap.docs
      .map(d => {
        const rawData = d.data();
        lastSavedNotes[d.id] = rawData?.notes || '';
        const data = { id: d.id, ...rawData };
        if (Object.prototype.hasOwnProperty.call(pendingNotesDraft, data.id)) {
          data.notes = pendingNotesDraft[data.id];
        }
        return data;
      })
      .sort((a, b) => (a.order || 999) - (b.order || 999));
    refreshAllViews();
  }, (err) => console.error('Backlog listener error:', err));

  if (unsubFinished) unsubFinished();
  unsubFinished = onSnapshot(colRef('finished'), (snap) => {
    deployItems = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.order || 999) - (b.order || 999));
    refreshAllViews();
  }, (err) => console.error('Finished listener error:', err));

  if (unsubStoredDeploy) unsubStoredDeploy();
  unsubStoredDeploy = onSnapshot(colRef('stored_deploy_items'), (snap) => {
    storedDeployItems = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.storedAt || 0) - (a.storedAt || 0));
    updateTabBadges();
    const modal = document.getElementById('storedItemsModal');
    if (modal && !modal.classList.contains('hidden')) {
      renderStoredItemsModal(ctx);
    }
  }, (err) => console.error('Stored deploy listener error:', err));

  if (unsubReleaseItems) unsubReleaseItems();
  unsubReleaseItems = onSnapshot(colRef('release_items'), (snap) => {
    releaseItems = snap.docs
      .map(d => {
        const rawData = d.data();
        lastSavedReleaseNotes[d.id] = rawData?.releaseNotes || '';
        const data = { id: d.id, ...rawData };
        if (Object.prototype.hasOwnProperty.call(pendingReleaseNotesDraft, data.id)) {
          data.releaseNotes = pendingReleaseNotesDraft[data.id];
        }
        return data;
      })
      .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    updateTabBadges();
    renderReleaseItemsView(ctx);
  }, (err) => console.error('Release items listener error:', err));

  if (unsubReleaseVersions) unsubReleaseVersions();
  unsubReleaseVersions = onSnapshot(colRef('release_versions'), (snap) => {
    releasesLoaded = true;
    releaseVersions = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => compareNaturalDesc(a.version, b.version));
    syncReleaseRolloverIfNeeded(ctx);
    updateNextReleaseBanner(ctx);
    populateGlobalFilters();
    renderReleaseItemsView(ctx);
    renderReleaseVersionModalList(ctx);
    if (activeTab === 'dashboard') renderReleaseReadiness(getFilteredFinished(), ctx);
  }, (err) => console.error('Release versions listener error:', err));

  if (unsubSprints) unsubSprints();
  unsubSprints = onSnapshot(colRef('sprints'), (snap) => {
    sprintsLoaded = true;
    sprintSchedules = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => compareNaturalDesc(a.name, b.name));
    renderSprintBanner();
    renderSprintScheduleModalList();
    populateGlobalFilters();
  }, (err) => console.error('Sprints listener error:', err));

  if (isAdmin()) {
    startAdminListeners();
  }

  if (unsubPresence) unsubPresence();
  unsubPresence = onSnapshot(colRef('presence'), (snap) => {
    liveVisitors = snap.docs.map(d => ({ email: d.id, ...d.data() }));
    renderLivePresence();
  }, (err) => console.error('Presence listener error:', err));

  if (unsubActivityLogs) unsubActivityLogs();
  unsubActivityLogs = onSnapshot(query(colRef('activity_logs'), orderBy('timestamp', 'desc'), limit(100)), (snap) => {
    activityLogs = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (activeTab === 'dashboard') renderRecentActivity(ctx);
  }, (err) => console.error('Activity logs listener error:', err));

  if (unsubSettings) unsubSettings();
  unsubSettings = onSnapshot(docRef('settings', 'workspace'), (snap) => {
    if (snap.exists()) {
      workspaceSettings = { ...workspaceSettings, ...snap.data() };
      refreshAllViews();
    }
  }, (err) => console.error('Settings listener error:', err));

  if (unsubRosterSettings) unsubRosterSettings();
  unsubRosterSettings = onSnapshot(docRef('settings', 'roster'), (snap) => {
    if (snap.exists()) {
      applyRosterSettings(snap.data());
    } else {
      resetLocalRosterToDefaults();
    }
    updateMyTasksButtonUI();
    refreshAllViews();
  }, (err) => console.error('Roster settings listener error:', err));
}

function updateTodayDateDisplays(date = new Date()) {
  const label = formatTodayWibIndo(date);
  for (const id of ['authTodayDate', 'headerTodayDate', 'standupModalTodayDate']) {
    const el = document.getElementById(id);
    if (el) el.textContent = label;
  }
  return label;
}

async function enterDashboard() {
  showScreen('app');
  updateTodayDateDisplays();
  updateHeaderForUser();

  if (!dashboardInitialized) {
    dashboardInitialized = true;
    await seedIfEmpty();
    startRealtimeListeners();
    startPresenceHeartbeat();
    if (releaseRolloverInterval) clearInterval(releaseRolloverInterval);
    releaseRolloverInterval = setInterval(() => {
      updateTodayDateDisplays();
      if (dashboardInitialized) syncReleaseRolloverIfNeeded(ctx);
    }, 60000);
    if (typeof releaseRolloverInterval?.unref === 'function') releaseRolloverInterval.unref();
  }

  updateMyTasksButtonUI();
  setBacklogViewMode(backlogViewMode);
  refreshAllViews();
  if (isAdmin()) window.updateAdminBadgesAndLists?.();
  switchTab(activeTab);
}

function updateHeaderForUser() {
  if (!currentUserProfile) return;
  const role = getUserRole();
  const name = currentUserProfile.displayName || currentUserProfile.email.split('@')[0];
  const initials = getInitials(name);
  const photoURL = sanitizeHttpUrl(currentUserProfile.photoURL || currentSession?.photoURL || '');
  const activeProvider = currentUserProfile.authProvider || currentSession?.authProvider || '';

  const avatarEl = document.getElementById('headerUserAvatar');
  const photoEl = document.getElementById('headerUserPhoto');
  const nameEl = document.getElementById('headerUserName');
  const popName = document.getElementById('profilePopoverName');
  const popEmail = document.getElementById('profilePopoverEmail');
  const popRole = document.getElementById('profilePopoverRole');
  const verifiedBadge = document.getElementById('profileVerifiedBadge');

  if (photoURL && photoEl && avatarEl) {
    photoEl.src = photoURL;
    photoEl.classList.remove('hidden');
    avatarEl.classList.add('hidden');
  } else if (avatarEl) {
    avatarEl.textContent = initials;
    avatarEl.classList.remove('hidden');
    if (photoEl) {
      photoEl.src = EMPTY_AVATAR_SRC;
      photoEl.classList.add('hidden');
    }
  }
  if (nameEl) nameEl.textContent = name;
  if (popName) popName.textContent = name;
  if (popEmail) popEmail.textContent = currentUserProfile.email;
  if (popRole) popRole.textContent = `Role: ${getRoleLabel(role)}`;
  if (verifiedBadge) {
    if (activeProvider === 'password') {
      verifiedBadge.textContent = '✓ Email';
      verifiedBadge.className = 'px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-xs font-extrabold shrink-0';
    } else if (activeProvider === 'google') {
      verifiedBadge.textContent = '✓ Google';
      verifiedBadge.className = 'px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-extrabold shrink-0';
    } else {
      verifiedBadge.classList.add('hidden');
    }
  }

  const roleBadge = document.getElementById('roleIndicatorBadge');
  if (roleBadge) {
    roleBadge.classList.remove('hidden');
    if (role === 'admin') {
      roleBadge.textContent = '👑 Admin (PM)';
      roleBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-axis-50 text-axis-700 border-axis-200 dark:bg-axis-950/60 dark:text-axis-300 dark:border-axis-800';
    } else if (role === 'ao') {
      roleBadge.textContent = '📋 AO';
      roleBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
    } else {
      roleBadge.textContent = '💻 Dev';
      roleBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800';
    }
  }

  const adminBtn = document.getElementById('adminPanelBtn');
  const adminTabBtn = document.getElementById('tab-btn-accounts');
  const resetBtn = document.getElementById('resetSeedBtn');
  const workspaceBackupBtn = document.getElementById('openWorkspaceBackupBtn');
  const uiStudioBtn = document.getElementById('uiStudioBtn');
  const brandDoodleProfileBtn = document.getElementById('brandDoodleProfileBtn');
  const canBrandAdmin = canEditGlobalBranding();
  if (adminBtn) adminBtn.classList.toggle('hidden', !isAdmin());
  if (adminTabBtn) adminTabBtn.classList.toggle('hidden', !isAdmin());
  if (resetBtn) resetBtn.classList.toggle('hidden', !isAdmin());
  if (workspaceBackupBtn) workspaceBackupBtn.classList.toggle('hidden', !isAdmin());
  if (!isAdmin()) updateBrowserTabTitle(0, false);
  if (uiStudioBtn) uiStudioBtn.classList.toggle('hidden', !canBrandAdmin);
  if (brandDoodleProfileBtn) brandDoodleProfileBtn.classList.toggle('hidden', !canBrandAdmin);
  if (!canBrandAdmin) {
    window.closeUiStudioPopover?.();
    window.closeBrandDoodlePopover?.();
  }

  const devBanner = document.getElementById('devRoleOnboardingBanner');
  if (devBanner) {
    const dismissed = localStorage.getItem('axisnet_dev_banner_dismissed') === '1';
    devBanner.classList.toggle('hidden', !(role === 'dev' && !dismissed));
  }

  const sess = currentSession || readLocalSession();
  const lastLoginEl = document.getElementById('profileLastLogin');
  const expiresEl = document.getElementById('profileExpiresAt');
  const remEl = document.getElementById('profileRemainingDays');
  if (sess) {
    if (lastLoginEl) lastLoginEl.textContent = formatDateShort(sess.loginAt);
    if (expiresEl) expiresEl.textContent = formatDateShort(sess.expiresAt);
    if (remEl) remEl.textContent = `Sisa ${getRemainingDays(sess.expiresAt)} hari`;
  }

  const addBacklogBtn = document.getElementById('addBacklogBtn');
  const importCsvBtn = document.getElementById('openImportCsvBtn');
  const addFinishedBtn = document.getElementById('addFinishedBtn');
  const sprintSettingsBtn = document.getElementById('openSprintSettingsBtn');
  const carryOverBtn = document.getElementById('openCarryOverBtn');
  const jiraSettingsBtn = document.getElementById('openJiraSettingsBtn');
  const rosterSettingsBtn = document.getElementById('openRosterSettingsBtn');
  const manageRelBtn = document.getElementById('manageReleaseVersionsBtn');
  const autoAssignWrap = document.getElementById('releaseAutoAssignWrapper');
  if (addBacklogBtn) addBacklogBtn.classList.toggle('hidden', !canEditAllTabs());
  if (importCsvBtn) importCsvBtn.classList.toggle('hidden', !canEditAllTabs());
  if (addFinishedBtn) addFinishedBtn.classList.toggle('hidden', !canEditDeployItems());
  if (sprintSettingsBtn) sprintSettingsBtn.classList.toggle('hidden', !canManageSprints());
  if (carryOverBtn) carryOverBtn.classList.toggle('hidden', !canManageSprints());
  if (jiraSettingsBtn) jiraSettingsBtn.classList.toggle('hidden', !canEditAllTabs());
  if (rosterSettingsBtn) rosterSettingsBtn.classList.toggle('hidden', !canEditAllTabs());
  if (manageRelBtn) manageRelBtn.classList.toggle('hidden', !canEditAllTabs());
  if (autoAssignWrap) autoAssignWrap.classList.toggle('hidden', !canEditAllTabs());
}

function refreshAllViews() {
  populateGlobalFilters();
  populateBacklogPicFilter();
  updateTabBadges();
  updateNextReleaseBanner(ctx);
  renderSprintBanner();
  if (activeTab === 'dashboard') {
    renderDashboard(ctx);
  }
  renderBacklogTable();
  renderFinishedTable(ctx);
  renderReleaseItemsView(ctx);
}

function buildReleaseItemPayload(item) {
  const relId = `rel_${item.id}`;
  const existing = releaseItems.find(r => r.id === relId || r.backlogId === item.id);
  const platforms = getFrontendPlatforms(item);
  const feDevs = [
    ...(item.androDev || []).map(d => `${d} (Android)`),
    ...(item.iosDev || []).map(d => `${d} (iOS)`)
  ];
  const assignedRelease = existing?.releaseVersion
    || (autoAssignNextRelease ? getDefaultNextReleaseVersion() : (item.release || getDefaultNextReleaseVersion()));

  return {
    id: existing?.id || relId,
    backlogId: item.id,
    name: item.name,
    sprint: item.sprint || '',
    jiraKey: item.jiraKey || '',
    category: item.category || 'Uncategorized',
    fePlatforms: platforms,
    feDevs: feDevs,
    releaseVersion: assignedRelease,
    releaseNotes: existing?.releaseNotes ?? item.notes ?? '',
    addedAt: existing?.addedAt || Date.now()
  };
}

async function upsertReleaseItemFromBacklog(item) {
  if (!hasFrontendWork(item) || !db || !canEditAllTabs()) return;
  const payload = buildReleaseItemPayload(item);
  try {
    await setDoc(docRef('release_items', payload.id), payload, { merge: true });
  } catch (e) {
    console.error('upsertReleaseItem error:', e);
  }
}

async function removeReleaseItemForBacklog(backlogId) {
  if (!backlogId || !db || !canEditAllTabs()) return;
  try {
    await deleteDoc(docRef('release_items', `rel_${backlogId}`));
  } catch (e) {}
}

// =========================================================================
// 6. LIVE PRESENCE (REAL-TIME FIRESTORE HEARTBEAT)
// =========================================================================
function getTabDisplayName(tabKey) {
  const map = {
    dashboard: 'Dashboard',
    backlog: 'Sprint Backlog',
    finished: 'Deploy Items',
    releases: 'Release Items',
    accounts: 'Account Management'
  };
  return map[tabKey] || tabKey || 'Dashboard';
}

async function sendPresenceHeartbeat() {
  if (!currentUserProfile || currentUserProfile.status !== 'approved' || !db || !firebaseUser) return;
  try {
    await setDoc(docRef('presence', currentUserProfile.email), {
      email: currentUserProfile.email,
      displayName: currentUserProfile.displayName || currentUserProfile.email.split('@')[0],
      photoURL: sanitizeHttpUrl(currentUserProfile.photoURL || currentSession?.photoURL || ''),
      role: getUserRole(),
      activeTab: activeTab,
      lastSeen: Date.now()
    });
  } catch (e) {}
}

async function removeMyPresence() {
  if (!currentUserProfile || !db) return;
  try {
    await deleteDoc(docRef('presence', currentUserProfile.email));
  } catch (e) {}
}

function startPresenceHeartbeat() {
  sendPresenceHeartbeat();
  if (presenceInterval) clearInterval(presenceInterval);
  presenceInterval = setInterval(sendPresenceHeartbeat, 20000);
  if (presenceRefreshInterval) clearInterval(presenceRefreshInterval);
  presenceRefreshInterval = setInterval(renderLivePresence, 10000);
}

function renderLivePresence() {
  const now = Date.now();
  const active = liveVisitors.filter(v => now - (v.lastSeen || 0) < 60000);

  if (currentUserProfile && !active.some(a => a.email === currentUserProfile.email)) {
    active.unshift({
      email: currentUserProfile.email,
      displayName: currentUserProfile.displayName,
      photoURL: sanitizeHttpUrl(currentUserProfile.photoURL || currentSession?.photoURL || ''),
      role: getUserRole(),
      activeTab: activeTab,
      lastSeen: now
    });
  }

  const countEl = document.getElementById('liveCountText');
  const popCountEl = document.getElementById('livePopoverCount');
  const stackEl = document.getElementById('liveAvatarsStack');
  const listEl = document.getElementById('liveVisitorsList');

  if (countEl) countEl.textContent = `${active.length} Live`;
  if (popCountEl) popCountEl.textContent = `${active.length} online now`;

  const colors = ['bg-axis-600', 'bg-emerald-700', 'bg-sky-700', 'bg-amber-700', 'bg-rose-700', 'bg-cyan-700'];
  if (stackEl) {
    stackEl.innerHTML = active.slice(0, 4).map((v, i) => {
      const initials = getInitials(v.displayName || v.email || 'U');
      const safePhoto = sanitizeHttpUrl(v.photoURL);
      if (safePhoto) {
        return `<img src="${escapeAttr(safePhoto)}" alt="${escapeAttr(v.displayName || v.email)}" loading="lazy" referrerpolicy="no-referrer" class="w-5 h-5 rounded-full object-cover ring-2 ring-[#1e1338] dark:ring-[#130d24]" title="${escapeHtml(v.displayName || v.email)}" />`;
      }
      return `<span class="w-5 h-5 rounded-full ${colors[i % colors.length]} text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-[#1e1338] dark:ring-[#130d24]" title="${escapeHtml(v.displayName || v.email)}">${initials}</span>`;
    }).join('') + (active.length > 4 ? `<span class="w-5 h-5 rounded-full bg-slate-700 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-[#1e1338] dark:ring-[#130d24]">+${active.length - 4}</span>` : '');
  }

  if (listEl) {
    if (active.length === 0) {
      listEl.innerHTML = `<div class="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">No active visitors right now.</div>`;
    } else {
      listEl.innerHTML = active.map((v, idx) => {
        const name = v.displayName || v.email;
        const role = normalizeRole(v.role);
        const safePhoto = sanitizeHttpUrl(v.photoURL);
        const avatar = safePhoto
          ? `<img src="${escapeAttr(safePhoto)}" alt="${escapeAttr(name)}" loading="lazy" referrerpolicy="no-referrer" class="w-8 h-8 rounded-xl object-cover shrink-0" />`
          : `<span class="w-8 h-8 rounded-xl ${colors[idx % colors.length]} text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">${getInitials(name)}</span>`;
        return `
          <div class="flex items-center gap-3 px-3 py-2.5">
            ${avatar}
            <div class="min-w-0 flex-1">
              <div class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(name)}</div>
              <div class="text-[11px] text-slate-600 dark:text-slate-400 truncate">${getRoleLabel(role)} • ${getTabDisplayName(v.activeTab)}</div>
            </div>
            <span class="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
          </div>`;
      }).join('');
    }
  }
}

window.toggleLivePopover = function(e) {
  e.stopPropagation();
  window.closeBrandDoodlePopover?.();
  window.closeUiStudioPopover?.();
  const pp = document.getElementById('profilePopover');
  if (pp) pp.classList.add('hidden');
  const lp = document.getElementById('liveVisitorsPopover');
  if (lp) lp.classList.toggle('hidden');
};

window.toggleProfilePopover = function(e) {
  e.stopPropagation();
  window.closeBrandDoodlePopover?.();
  window.closeUiStudioPopover?.();
  const lp = document.getElementById('liveVisitorsPopover');
  if (lp) lp.classList.add('hidden');
  const pp = document.getElementById('profilePopover');
  if (pp) pp.classList.toggle('hidden');
};

// =========================================================================
// 8. SPRINT SCHEDULE BANNER & SETTINGS
// =========================================================================
function getActiveSprintObj() {
  const list = sprintSchedules.length > 0 ? sprintSchedules : INITIAL_SPRINTS;
  return list.find(s => s.isActive) || list[0];
}

function renderSprintBanner() {
  const sp = getActiveSprintObj();
  if (!sp) return;

  const nameEl = document.getElementById('bannerActiveSprintName');
  const datesEl = document.getElementById('bannerActiveSprintDates');
  const barEl = document.getElementById('bannerSprintProgressBar');
  const cdEl = document.getElementById('bannerSprintCountdown');
  const filterChip = document.getElementById('bannerFilteredSprintChip');
  const filterText = document.getElementById('bannerFilteredSprintText');

  if (nameEl) nameEl.textContent = `SPRINT AKTIF: ${sp.name}`;
  if (datesEl) datesEl.textContent = `${formatSprintDateIndo(sp.startDate)} – ${formatSprintDateIndo(sp.endDate)}`;

  if (sp.startDate && sp.endDate) {
    const start = new Date(sp.startDate + 'T00:00:00').getTime();
    const end = new Date(sp.endDate + 'T23:59:59').getTime();
    const now = Date.now();
    const totalDays = Math.max(1, Math.round((end - start) / (24 * 60 * 60 * 1000)));
    if (now < start) {
      const daysBefore = Math.ceil((start - now) / (24 * 60 * 60 * 1000));
      if (barEl) barEl.style.width = '0%';
      if (cdEl) cdEl.textContent = `Mulai dalam ${daysBefore} hari`;
    } else if (now > end) {
      if (barEl) barEl.style.width = '100%';
      if (cdEl) cdEl.textContent = `Selesai (${totalDays} hari)`;
    } else {
      const elapsed = Math.max(1, Math.ceil((now - start) / (24 * 60 * 60 * 1000)));
      const pct = Math.max(0, Math.min(100, Math.round(((now - start) / Math.max(1, end - start)) * 100)));
      if (barEl) barEl.style.width = `${pct}%`;
      if (cdEl) cdEl.textContent = `Hari ke-${Math.min(totalDays, elapsed)} dari ${totalDays} (${pct}%)`;
    }
  }

  if (filterChip && filterText) {
    if (globalSprint !== 'ALL' && globalSprint !== sp.name) {
      const fSp = sprintSchedules.find(s => s.name === globalSprint);
      filterChip.classList.remove('hidden');
      filterText.textContent = fSp
        ? `Filter: ${fSp.name} (${formatSprintDateIndo(fSp.startDate)} – ${formatSprintDateIndo(fSp.endDate)})`
        : `Filter: ${globalSprint}`;
    } else {
      filterChip.classList.add('hidden');
    }
  }
}

function renderSprintScheduleModalList() {
  const container = document.getElementById('sprintScheduleList');
  if (!container) return;
  const list = sprintSchedules.length > 0 ? sprintSchedules : INITIAL_SPRINTS;
  container.innerHTML = list.map(sp => `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-2xl border ${sp.isActive ? 'bg-axis-50/70 dark:bg-axis-950/30 border-axis-300 dark:border-axis-700' : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'}">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">${escapeHtml(sp.name)}</span>
          ${sp.isActive
            ? '<span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-axis-600 text-white">SPRINT AKTIF</span>'
            : `<button type="button" data-sprint-action="activate" data-id="${escapeAttr(sp.id)}" class="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-axis-100 dark:hover:bg-axis-950/60 text-slate-700 dark:text-slate-200 cursor-pointer">Set Aktif</button>`}
        </div>
        <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">${formatSprintDateIndo(sp.startDate)} – ${formatSprintDateIndo(sp.endDate)}</div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <input type="date" value="${escapeAttr(sp.startDate || '')}" data-sprint-date="startDate" data-id="${escapeAttr(sp.id)}" aria-label="Tanggal mulai ${escapeAttr(sp.name)}"
          class="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 dark:[color-scheme:dark]" />
        <span class="text-slate-500 dark:text-slate-400 text-xs">s/d</span>
        <input type="date" value="${escapeAttr(sp.endDate || '')}" data-sprint-date="endDate" data-id="${escapeAttr(sp.id)}" aria-label="Tanggal selesai ${escapeAttr(sp.name)}"
          class="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 dark:[color-scheme:dark]" />
      </div>
    </div>
  `).join('');
}

window.openSprintSettingsModal = function() {
  if (!canManageSprints()) {
    showToast('Hanya Admin & AO yang dapat mengatur jadwal sprint.');
    return;
  }
  renderSprintScheduleModalList();
  const modal = document.getElementById('sprintSettingsModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
  safeCreateIcons();
};

window.closeSprintSettingsModal = function() {
  const modal = document.getElementById('sprintSettingsModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};

window.handleAddNewSprint = async function(e) {
  e.preventDefault();
  if (!canManageSprints() || !db) return;
  const name = (document.getElementById('newSprintName')?.value || '').trim();
  const startDate = document.getElementById('newSprintStart')?.value || '';
  const endDate = document.getElementById('newSprintEnd')?.value || '';
  if (!name || !startDate || !endDate) return;
  if (endDate < startDate) {
    showToast('Tanggal Berakhir harus sama atau setelah Tanggal Mulai.');
    return;
  }

  indicateSaving('Saving Sprint...');
  try {
    const existing = sprintSchedules.find(s => s.name === name);
    const docId = existing ? existing.id : sanitizeDocId(name);
    await setDoc(docRef('sprints', docId), {
      id: docId,
      name,
      startDate,
      endDate,
      isActive: existing ? existing.isActive : (sprintSchedules.length === 0)
    });

    document.getElementById('newSprintName').value = '';
    document.getElementById('newSprintStart').value = '';
    document.getElementById('newSprintEnd').value = '';
    indicateSaved();
    showToast(`Jadwal ${name} berhasil ditambahkan`);
  } catch (err) {
    console.error('handleAddNewSprint error:', err);
    indicateSaveError(err);
  }
};

window.updateSprintDates = async function(id, field, value) {
  if (!canManageSprints() || !db) return;
  const sp = sprintSchedules.find(s => s.id === id) || INITIAL_SPRINTS.find(s => s.id === id);
  const nextStart = field === 'startDate' ? value : (sp?.startDate || '');
  const nextEnd = field === 'endDate' ? value : (sp?.endDate || '');
  if (nextStart && nextEnd && nextEnd < nextStart) {
    showToast('Tanggal Berakhir harus sama atau setelah Tanggal Mulai.');
    renderSprintScheduleModalList();
    return;
  }

  indicateSaving();
  try {
    await setDoc(docRef('sprints', id), { ...(sp || { id, name: id }), [field]: value }, { merge: true });
    indicateSaved();
    showToast(`Tanggal ${sp?.name || id} diperbarui`);
  } catch (e) {
    indicateSaveError(e);
  }
};

window.setActiveSprint = async function(id) {
  if (!canManageSprints() || !db) return;
  indicateSaving();
  try {
    const batch = writeBatch(db);
    const list = sprintSchedules.length > 0 ? sprintSchedules : INITIAL_SPRINTS;
    const targetSp = list.find(s => s.id === id);
    for (const sp of list) {
      batch.set(docRef('sprints', sp.id), { ...sp, isActive: sp.id === id }, { merge: true });
    }
    await batch.commit();
    indicateSaved();
    showToast(`${targetSp?.name || id} ditetapkan sebagai Sprint Aktif`);
  } catch (e) {
    indicateSaveError(e);
  }
};

// =========================================================================
// 9. INSTANT AUTO-SAVE SYNC INDICATOR & INLINE MUTATIONS (FIRESTORE)
// =========================================================================
function indicateSaving(label = 'Auto-Saving...') {
  if (syncSavedTimeout) clearTimeout(syncSavedTimeout);
  const pill = document.getElementById('syncIndicatorPill');
  const text = document.getElementById('syncStatusText');
  const dot = document.getElementById('syncStatusDot');
  if (pill) {
    pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
  }
  if (text) text.textContent = label;
  if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping';
}

function indicateSaved() {
  if (syncSavedTimeout) clearTimeout(syncSavedTimeout);
  syncSavedTimeout = setTimeout(() => {
    const pill = document.getElementById('syncIndicatorPill');
    const text = document.getElementById('syncStatusText');
    const dot = document.getElementById('syncStatusDot');
    if (pill) {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
    }
    if (text) text.textContent = 'Instant Auto-Save ✓';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-500';
  }, 220);
}

function indicateSaveError(err) {
  if (syncSavedTimeout) clearTimeout(syncSavedTimeout);
  const pill = document.getElementById('syncIndicatorPill');
  const text = document.getElementById('syncStatusText');
  const dot = document.getElementById('syncStatusDot');
  if (pill) {
    pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60';
  }
  if (text) text.textContent = 'Save Failed ⚠️';
  if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-500';
  const msg = (err && err.code === 'permission-denied')
    ? 'Gagal menyimpan: Akses Firestore ditolak (cek Firestore Rules di Firebase Console).'
    : `Gagal menyimpan ke database: ${(err && err.message) || 'Unknown error'}`;
  showToast(msg);
}

window.updateBacklogField = async function(id, field, value) {
  if (!canEditBacklogField(field)) {
    showToast('Role Dev hanya dapat mengedit Category, Developer & Notes.');
    renderBacklogTable();
    return;
  }

  if (field === 'overallStatus' && value === 'Done') {
    const item = backlogItems.find(b => b.id === id);
    if (item) {
      await moveBacklogToFinished(id, true);
      return;
    }
  }

  const normalizedValue = Array.isArray(value) ? [...value] : value;

  const prevItem = backlogItems.find(b => b.id === id);
  const oldVal = prevItem ? cloneData(prevItem[field]) : '';
  const patch = {
    [field]: Array.isArray(normalizedValue) ? [...normalizedValue] : normalizedValue,
    updatedAt: Date.now()
  };
  if (!prevItem) patch.id = id;
  if (prevItem) {
    prevItem[field] = Array.isArray(normalizedValue) ? [...normalizedValue] : normalizedValue;
  }

  indicateSaving();
  try {
    await setDoc(docRef('backlog', id), patch, { merge: true });
    if (prevItem) {
      const fieldLabels = {
        category: 'Category',
        uiDesigner: 'UI Designer',
        androDev: 'Android Dev', iosDev: 'iOS Dev', beDev: 'BE Dev', qaDev: 'QA Dev',
        androStatus: 'Android Status', iosStatus: 'iOS Status', beStatus: 'BE Status', qaStatus: 'QA Status',
        overallStatus: 'Overall Status'
      };
      const fmtOld = Array.isArray(oldVal) ? (oldVal.join(', ') || '-') : (oldVal ?? '-');
      const fmtNew = Array.isArray(normalizedValue) ? (normalizedValue.join(', ') || '-') : (normalizedValue ?? '-');
      if (String(fmtOld) !== String(fmtNew)) {
        await recordActivity(
          'UPDATE',
          prevItem.jiraKey || prevItem.sprint,
          prevItem.name,
          `mengubah ${fieldLabels[field] || field}: "${fmtOld}" -> "${fmtNew}"`
        );
      }
      if (prevItem.overallStatus === 'Done' && hasFrontendWork(prevItem) && canEditAllTabs()) {
        await upsertReleaseItemFromBacklog(prevItem);
      }
    }
    indicateSaved();
  } catch (e) {
    console.error('updateBacklogField error:', e);
    if (prevItem) prevItem[field] = oldVal;
    renderBacklogTable();
    indicateSaveError(e);
  }
};

window.updateFigmaStatus = async function(id, needed) {
  if (!canEditBacklogField('figma')) {
    showToast('Hanya Admin & AO yang dapat mengubah status Figma.');
    renderBacklogTable();
    return;
  }

  const nextNeed = Boolean(needed);
  const prevItem = backlogItems.find(b => b.id === id);
  const oldFigma = prevItem ? Boolean(prevItem.figma) : false;
  const oldUrl = prevItem?.figmaUrl || '';
  const oldEditing = editingFigmaUrlId;

  const patch = {
    figma: nextNeed,
    updatedAt: Date.now()
  };
  if (!nextNeed) {
    patch.figmaUrl = '';
    if (editingFigmaUrlId === id) editingFigmaUrlId = null;
  } else if (!sanitizeHttpUrl(oldUrl)) {
    editingFigmaUrlId = id;
  }

  if (prevItem) {
    prevItem.figma = nextNeed;
    if (!nextNeed) prevItem.figmaUrl = '';
  }

  renderBacklogTable();
  if (nextNeed && !sanitizeHttpUrl(oldUrl)) {
    setTimeout(() => {
      const inp = typeof document.querySelector === 'function'
        ? document.querySelector(`input[data-figma-url-input="${id}"]`)
        : null;
      inp?.focus?.();
    }, 20);
  }

  indicateSaving();
  try {
    await setDoc(docRef('backlog', id), patch, { merge: true });
    if (prevItem && oldFigma !== nextNeed) {
      await recordActivity(
        'UPDATE',
        prevItem.jiraKey || prevItem.sprint,
        prevItem.name,
        `mengubah Figma Status: "${oldFigma ? 'Need' : 'No Need'}" -> "${nextNeed ? 'Need' : 'No Need'}"`
      );
    }
    indicateSaved();
  } catch (e) {
    console.error('updateFigmaStatus error:', e);
    if (prevItem) {
      prevItem.figma = oldFigma;
      prevItem.figmaUrl = oldUrl;
    }
    editingFigmaUrlId = oldEditing;
    renderBacklogTable();
    indicateSaveError(e);
  }
};

window.saveFigmaUrl = async function(id, rawValue) {
  if (!canEditBacklogField('figmaUrl')) {
    showToast('Hanya Admin & AO yang dapat mengubah link Figma.');
    renderBacklogTable();
    return;
  }

  const raw = String(rawValue ?? '').trim();
  let figmaUrl = '';
  if (raw) {
    figmaUrl = normalizeFigmaUrlInput(raw);
    if (!figmaUrl) {
      showToast('URL Figma tidak valid. Gunakan link https:// atau http://');
      return;
    }
    if (figmaUrl.length > 1000) {
      showToast('URL Figma terlalu panjang (maks. 1000 karakter).');
      return;
    }
  }

  const prevItem = backlogItems.find(b => b.id === id);
  const oldFigma = prevItem ? Boolean(prevItem.figma) : false;
  const oldUrl = prevItem?.figmaUrl || '';
  const oldEditing = editingFigmaUrlId;

  const patch = {
    figma: true,
    figmaUrl,
    updatedAt: Date.now()
  };

  if (prevItem) {
    prevItem.figma = true;
    prevItem.figmaUrl = figmaUrl;
  }
  editingFigmaUrlId = null;
  renderBacklogTable();

  indicateSaving();
  try {
    await setDoc(docRef('backlog', id), patch, { merge: true });
    if (prevItem && (oldUrl !== figmaUrl || !oldFigma)) {
      await recordActivity(
        'UPDATE',
        prevItem.jiraKey || prevItem.sprint,
        prevItem.name,
        figmaUrl ? 'memperbarui Link Figma' : 'mengosongkan Link Figma'
      );
    }
    indicateSaved();
    showToast(figmaUrl ? 'Link Figma tersimpan' : 'Link Figma dikosongkan');
  } catch (e) {
    console.error('saveFigmaUrl error:', e);
    if (prevItem) {
      prevItem.figma = oldFigma;
      prevItem.figmaUrl = oldUrl;
    }
    editingFigmaUrlId = oldEditing;
    renderBacklogTable();
    indicateSaveError(e);
  }
};

window.startEditingFigmaUrl = function(id) {
  if (!canEditBacklogField('figmaUrl')) return;
  editingFigmaUrlId = id;
  renderBacklogTable();
  setTimeout(() => {
    const inp = typeof document.querySelector === 'function'
      ? document.querySelector(`input[data-figma-url-input="${id}"]`)
      : null;
    inp?.focus?.();
    inp?.select?.();
  }, 20);
};

window.cancelEditingFigmaUrl = function(id) {
  if (editingFigmaUrlId === id) editingFigmaUrlId = null;
  renderBacklogTable();
};

window.handleNoteTyping = function(id, value) {
  if (!canEditBacklogField('notes')) return;
  pendingNotesDraft[id] = value;
  const item = backlogItems.find(b => b.id === id);
  if (item) item.notes = value;

  indicateSaving('Auto-Saving...');
  const badge = document.getElementById(`note-status-${id}`);
  if (badge) badge.textContent = 'Saving...';

  if (noteTimers[id]) clearTimeout(noteTimers[id]);
  noteTimers[id] = setTimeout(() => {
    flushNoteSave(id);
  }, 600);
};

window.flushNoteSave = async function(id, isBlur = false) {
  if (noteTimers[id]) {
    clearTimeout(noteTimers[id]);
    delete noteTimers[id];
  }
  if (Object.prototype.hasOwnProperty.call(pendingNotesDraft, id)) {
    const value = pendingNotesDraft[id];
    const item = backlogItems.find(b => b.id === id);
    const prevSaved = Object.prototype.hasOwnProperty.call(lastSavedNotes, id)
      ? lastSavedNotes[id]
      : '';
    if (value === prevSaved) {
      delete pendingNotesDraft[id];
      indicateSaved();
      const badge = document.getElementById(`note-status-${id}`);
      if (badge) badge.textContent = '';
    } else {
      try {
        if (item) item.notes = value;
        await setDoc(docRef('backlog', id), { notes: value, updatedAt: Date.now() }, { merge: true });
        lastSavedNotes[id] = value;
        if (pendingNotesDraft[id] === value) {
          delete pendingNotesDraft[id];
        }
        await recordActivity('NOTES', item?.jiraKey || item?.sprint || '', item?.name || '', 'memperbarui Standup Notes');
        indicateSaved();
        const badge = document.getElementById(`note-status-${id}`);
        if (badge) badge.textContent = 'Saved ✓';
      } catch (e) {
        console.error('Note save error:', e);
        indicateSaveError(e);
        const badge = document.getElementById(`note-status-${id}`);
        if (badge) badge.textContent = 'Error ⚠️';
      }
    }
  }
  if (isBlur && pendingBacklogRerender) {
    pendingBacklogRerender = false;
    renderBacklogTable();
  }
};

function flushAllPendingNotes() {
  Object.keys(pendingNotesDraft).forEach(id => flushNoteSave(id, false));
  Object.keys(pendingReleaseNotesDraft).forEach(id => window.flushReleaseNoteSave?.(id, false));
}

window.insertDsStampForBacklog = function(id) {
  if (!canEditBacklogField('notes')) return;
  const item = backlogItems.find(b => b.id === id);
  const ta = typeof document.querySelector === 'function'
    ? document.querySelector(`textarea[data-backlog-note-id="${id}"]`)
    : null;
  const cur = ta ? String(ta.value ?? '') : String((Object.prototype.hasOwnProperty.call(pendingNotesDraft, id) ? pendingNotesDraft[id] : item?.notes) || '');
  const stamp = `[${formatDsDateStamp()}] `;
  const trimmedEnd = cur.replace(/\s+$/, '');
  const nextVal = (trimmedEnd ? `${trimmedEnd}\n${stamp}` : stamp).slice(0, 5000);

  if (ta) {
    ta.value = nextVal;
    ta.focus?.();
    if (typeof ta.setSelectionRange === 'function') {
      ta.setSelectionRange(nextVal.length, nextVal.length);
    }
  }
  handleNoteTyping(id, nextVal);
};

window.updateNotesModalCharCount = function() {
  const ta = document.getElementById('nm-notes');
  const cnt = document.getElementById('nm-charCount');
  if (cnt && ta) {
    cnt.textContent = `${String(ta.value || '').length} / 5000`;
  }
};

window.openNotesModal = function(id) {
  const item = backlogItems.find(b => b.id === id);
  if (!item) return;
  const canEdit = canEditBacklogField('notes');
  const modal = document.getElementById('notesModal');
  if (!modal) return;

  const currentVal = Object.prototype.hasOwnProperty.call(pendingNotesDraft, id)
    ? pendingNotesDraft[id]
    : (item.notes || '');

  const idEl = document.getElementById('nm-id');
  const titleEl = document.getElementById('nm-title');
  const metaEl = document.getElementById('nm-meta');
  const taEl = document.getElementById('nm-notes');
  const dsBtn = document.getElementById('nm-insertDsBtn');
  const saveBtn = document.getElementById('nm-saveBtn');

  if (idEl) idEl.value = item.id;
  if (titleEl) titleEl.textContent = item.name || '';
  if (metaEl) metaEl.textContent = [extractJiraDisplayKey(item.jiraKey), item.sprint, item.overallStatus].filter(Boolean).join(' • ');
  if (taEl) {
    taEl.value = currentVal;
    taEl.disabled = !canEdit;
  }
  if (dsBtn) dsBtn.classList.toggle('hidden', !canEdit);
  if (saveBtn) saveBtn.classList.toggle('hidden', !canEdit);
  updateNotesModalCharCount();

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  if (canEdit && taEl) {
    setTimeout(() => {
      taEl.focus?.();
      if (typeof taEl.setSelectionRange === 'function') {
        const len = String(taEl.value || '').length;
        taEl.setSelectionRange(len, len);
      }
    }, 20);
  }
};

window.closeNotesModal = function() {
  const modal = document.getElementById('notesModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.insertDsStampInNotesModal = function() {
  if (!canEditBacklogField('notes')) return;
  const ta = document.getElementById('nm-notes');
  if (!ta) return;
  const cur = String(ta.value ?? '');
  const stamp = `[${formatDsDateStamp()}] `;
  const trimmedEnd = cur.replace(/\s+$/, '');
  const nextVal = (trimmedEnd ? `${trimmedEnd}\n${stamp}` : stamp).slice(0, 5000);
  ta.value = nextVal;
  updateNotesModalCharCount();
  ta.focus?.();
  if (typeof ta.setSelectionRange === 'function') {
    ta.setSelectionRange(nextVal.length, nextVal.length);
  }
};

window.saveNotesModal = async function(e) {
  if (e?.preventDefault) e.preventDefault();
  if (!canEditBacklogField('notes') || !db) return;
  const id = document.getElementById('nm-id')?.value;
  if (!id) return;

  const val = String(document.getElementById('nm-notes')?.value || '').slice(0, 5000);
  const item = backlogItems.find(b => b.id === id);
  const prevNotes = item ? (item.notes || '') : '';
  const prevSaved = Object.prototype.hasOwnProperty.call(lastSavedNotes, id) ? lastSavedNotes[id] : prevNotes;

  if (noteTimers[id]) {
    clearTimeout(noteTimers[id]);
    delete noteTimers[id];
  }
  delete pendingNotesDraft[id];

  if (item) item.notes = val;
  indicateSaving('Saving Standup Notes...');
  try {
    await setDoc(docRef('backlog', id), { notes: val, updatedAt: Date.now() }, { merge: true });
    lastSavedNotes[id] = val;
    if (val !== prevSaved) {
      await recordActivity('NOTES', item?.jiraKey || item?.sprint || '', item?.name || '', 'memperbarui Standup Notes');
    }
    indicateSaved();
    closeNotesModal();
    renderBacklogTable();
    showToast('Standup notes tersimpan');
  } catch (err) {
    console.error('saveNotesModal error:', err);
    if (item) item.notes = prevNotes;
    renderBacklogTable();
    indicateSaveError(err);
  }
};

// =========================================================================
// 10. CLICK-AND-PICK POPOVER (DEVS PER DISCIPLINE & UI DESIGNER)
// =========================================================================
window.openDevPicker = function(event, itemId, field, anchor = null) {
  event?.stopPropagation?.();
  if (!canEditBacklogField(field)) {
    showToast('Kamu tidak memiliki izin mengedit kolom ini.');
    return;
  }
  const anchorEl = anchor || (event?.currentTarget instanceof Element ? event.currentTarget : event?.target?.closest?.('button'));
  if (!anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') return;

  if (activePicker && activePicker.type === 'dev' && activePicker.itemId === itemId && activePicker.field === field) {
    closePickerPopover();
    return;
  }

  const item = backlogItems.find(b => b.id === itemId);
  const cfg = DEV_OPTIONS[field];
  if (!item || !cfg) return;

  activePicker = { type: 'dev', itemId, field };
  const pop = document.getElementById('pickerPopover');
  const title = document.getElementById('pickerTitle');
  const opts = document.getElementById('pickerOptions');
  const clearBtn = document.getElementById('pickerClearBtn');

  title.textContent = cfg.label;
  const currentSelected = Array.isArray(item[field]) ? item[field] : [];
  const allChoices = Array.from(new Set([...cfg.choices, ...currentSelected]));

  opts.innerHTML = allChoices.map(dev => {
    const selected = currentSelected.includes(dev);
    return `
      <button type="button" data-dev-choice="${escapeAttr(dev)}" class="px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1 ${selected ? 'bg-axis-600 text-white border-axis-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-axis-400'}">
        <span>${selected ? '✓' : '+'}</span>
        <span>${escapeHtml(dev)}</span>
      </button>`;
  }).join('');

  clearBtn.onclick = () => {
    updateBacklogField(itemId, field, []);
    closePickerPopover();
  };

  positionPopover(pop, anchorEl);
};

window.toggleDevChoice = function(devName) {
  if (!activePicker || activePicker.type !== 'dev') return;
  const { itemId, field } = activePicker;
  const item = backlogItems.find(b => b.id === itemId);
  if (!item) return;

  const current = Array.isArray(item[field]) ? [...item[field]] : [];
  const idx = current.indexOf(devName);
  if (idx >= 0) current.splice(idx, 1);
  else current.push(devName);

  // Let updateBacklogField capture oldVal before applying optimistic mutation & persisting
  updateBacklogField(itemId, field, current);
  renderBacklogTable();

  const cfg = DEV_OPTIONS[field];
  const opts = document.getElementById('pickerOptions');
  if (opts && cfg) {
    const allChoices = Array.from(new Set([...cfg.choices, ...current]));
    opts.innerHTML = allChoices.map(dev => {
      const selected = current.includes(dev);
      return `
        <button type="button" data-dev-choice="${escapeAttr(dev)}" class="px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1 ${selected ? 'bg-axis-600 text-white border-axis-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-axis-400'}">
          <span>${selected ? '✓' : '+'}</span>
          <span>${escapeHtml(dev)}</span>
        </button>`;
    }).join('');
  }
};

window.openUiDesignerPicker = function(event, itemId, anchor = null) {
  event?.stopPropagation?.();
  if (!canEditBacklogField('uiDesigner')) {
    showToast('Hanya Admin & AO yang dapat mengganti UI Designer.');
    return;
  }
  const anchorEl = anchor || (event?.currentTarget instanceof Element ? event.currentTarget : event?.target?.closest?.('button'));
  if (!anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') return;

  if (activePicker && activePicker.type === 'ui' && activePicker.itemId === itemId) {
    closePickerPopover();
    return;
  }

  const item = backlogItems.find(b => b.id === itemId);
  if (!item) return;

  activePicker = { type: 'ui', itemId };
  const pop = document.getElementById('pickerPopover');
  const title = document.getElementById('pickerTitle');
  const opts = document.getElementById('pickerOptions');
  const clearBtn = document.getElementById('pickerClearBtn');

  title.textContent = 'Select UI Designer';
  opts.innerHTML = UI_DESIGNER_OPTIONS.map(designer => {
    const selected = (item.uiDesigner || 'N/A') === designer;
    return `
      <button type="button" data-ui-choice="${escapeAttr(designer)}" aria-pressed="${selected ? 'true' : 'false'}" class="px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${selected ? 'bg-axis-600 text-white border-axis-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-axis-500'}">
        ${designer === 'N/A' ? 'N/A' : `🎨 ${escapeHtml(designer)}`}
      </button>`;
  }).join('');

  clearBtn.onclick = () => {
    updateBacklogField(itemId, 'uiDesigner', 'N/A');
    closePickerPopover();
  };

  positionPopover(pop, anchorEl);
};

window.selectUiDesigner = function(designer) {
  if (!activePicker || activePicker.type !== 'ui') return;
  updateBacklogField(activePicker.itemId, 'uiDesigner', designer);
  closePickerPopover();
};

function positionPopover(pop, anchorEl) {
  if (!pop || !anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') return;
  pop.classList.remove('hidden');
  const rect = anchorEl.getBoundingClientRect();
  const popWidth = pop.offsetWidth || 224;
  const popHeight = pop.offsetHeight || 170;
  let left = rect.left;
  if (left + popWidth > window.innerWidth - 12) {
    left = window.innerWidth - popWidth - 12;
  }
  let top = rect.bottom + 6;
  if (top + popHeight > window.innerHeight - 12) {
    top = Math.max(12, rect.top - popHeight - 6);
  }
  pop.style.left = `${Math.max(12, left)}px`;
  pop.style.top = `${Math.max(12, top)}px`;
  safeCreateIcons();
}

window.closePickerPopover = function() {
  const pop = document.getElementById('pickerPopover');
  if (pop) pop.classList.add('hidden');
  activePicker = null;
};

// =========================================================================
// 11. FILTERS, TABS & HELPERS
// =========================================================================
function getFilteredBacklog() {
  return backlogItems.filter(item => {
    if (globalSprint !== 'ALL' && (item.sprint || 'Unassigned') !== globalSprint) return false;
    if (globalRelease !== 'ALL' && (item.release || 'Unassigned') !== globalRelease) return false;
    return true;
  });
}

function getFilteredFinished() {
  return deployItems.filter(item => {
    if (globalSprint !== 'ALL' && (item.sprint || 'Unassigned') !== globalSprint) return false;
    if (globalRelease !== 'ALL' && (item.release || 'Unassigned') !== globalRelease) return false;
    return true;
  });
}

function populateGlobalFilters() {
  const sprints = new Set(sprintSchedules.map(s => s.name));
  const releases = new Set(releaseVersions.map(r => r.version));
  backlogItems.forEach(i => { if (i.sprint) sprints.add(i.sprint); if (i.release) releases.add(i.release); });
  deployItems.forEach(i => { if (i.sprint) sprints.add(i.sprint); if (i.release) releases.add(i.release); });

  let viewStateChanged = false;
  if (backlogLoaded && sprintsLoaded && releasesLoaded) {
    if (globalSprint !== 'ALL' && !sprints.has(globalSprint)) {
      globalSprint = 'ALL';
      viewStateChanged = true;
    }
    if (globalRelease !== 'ALL' && !releases.has(globalRelease)) {
      globalRelease = 'ALL';
      viewStateChanged = true;
    }
    if (viewStateChanged) saveViewState();
  }

  const sprintSelect = document.getElementById('globalSprintFilter');
  const releaseSelect = document.getElementById('globalReleaseFilter');
  if (!sprintSelect || !releaseSelect) return;

  const sortedSprints = Array.from(sprints).sort(compareNaturalDesc);
  const sortedReleases = Array.from(releases).sort(compareNaturalDesc);

  sprintSelect.innerHTML = `<option value="ALL">All Sprints</option>` +
    sortedSprints.map(s => `<option value="${escapeAttr(s)}" ${globalSprint === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('');

  releaseSelect.innerHTML = `<option value="ALL">All Versions</option>` +
    sortedReleases.map(r => `<option value="${escapeAttr(r)}" ${globalRelease === r ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('');

  const clearBtn = document.getElementById('clearGlobalFiltersBtn');
  if (clearBtn) clearBtn.classList.toggle('hidden', globalSprint === 'ALL' && globalRelease === 'ALL');
}

function populateBacklogPicFilter() {
  const pics = new Set([
    ...DEV_OPTIONS.androDev.choices,
    ...DEV_OPTIONS.iosDev.choices,
    ...DEV_OPTIONS.beDev.choices,
    ...DEV_OPTIONS.qaDev.choices
  ]);
  backlogItems.forEach(item => {
    ['androDev', 'iosDev', 'beDev', 'qaDev'].forEach(field => {
      (item[field] || []).forEach(p => { if (p && p !== '-') pics.add(p); });
    });
  });
  const select = document.getElementById('backlogPicFilter');
  if (!select) return;
  const currentVal = select.value;
  const sortedPics = Array.from(pics).sort((a, b) => a.localeCompare(b));
  select.innerHTML = `<option value="ALL">All PICs / Devs</option>` +
    sortedPics.map(p => `<option value="${escapeAttr(p)}" ${currentVal === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('');
}

window.onGlobalFilterChange = function() {
  globalSprint = document.getElementById('globalSprintFilter').value;
  globalRelease = document.getElementById('globalReleaseFilter').value;
  saveViewState();
  const clearBtn = document.getElementById('clearGlobalFiltersBtn');
  if (clearBtn) clearBtn.classList.toggle('hidden', globalSprint === 'ALL' && globalRelease === 'ALL');
  renderSprintBanner();
  if (activeTab === 'dashboard') renderDashboard(ctx);
  renderBacklogTable();
  renderFinishedTable(ctx);
  renderReleaseItemsView(ctx);
};

window.clearGlobalFilters = function() {
  globalSprint = 'ALL';
  globalRelease = 'ALL';
  saveViewState();
  const sf = document.getElementById('globalSprintFilter');
  const rf = document.getElementById('globalReleaseFilter');
  const cb = document.getElementById('clearGlobalFiltersBtn');
  if (sf) sf.value = 'ALL';
  if (rf) rf.value = 'ALL';
  if (cb) cb.classList.add('hidden');
  renderSprintBanner();
  if (activeTab === 'dashboard') renderDashboard(ctx);
  renderBacklogTable();
  renderFinishedTable(ctx);
  renderReleaseItemsView(ctx);
};

window.switchTab = function(tab) {
  if (tab === 'accounts' && !isAdmin()) {
    tab = 'dashboard';
  }
  activeTab = tab;
  saveViewState();
  ['dashboard', 'backlog', 'finished', 'releases', 'accounts'].forEach(t => {
    const view = document.getElementById(`view-${t}`);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (view) {
      const wasHidden = view.classList.contains('hidden');
      view.classList.toggle('hidden', t !== tab);
      if (t === tab && wasHidden && view.classList) {
        view.classList.remove('ui-view-enter');
        try { void view.offsetWidth; } catch (e) {}
        view.classList.add('ui-view-enter');
      }
    }
    if (btn) {
      if (t === 'accounts' && !isAdmin()) {
        btn.classList.add('hidden');
        btn.removeAttribute('aria-current');
        return;
      }
      if (t === tab) {
        btn.className = 'tab-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-axis-600 text-white shadow-sm transition cursor-pointer whitespace-nowrap';
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.className = 'tab-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer whitespace-nowrap';
        btn.removeAttribute('aria-current');
      }
    }
  });
  if (tab === 'dashboard') renderDashboard(ctx);
  if (tab === 'releases') {
    syncReleaseRolloverIfNeeded(ctx);
    renderReleaseItemsView(ctx);
  }
  if (tab === 'accounts' && isAdmin()) window.updateAdminBadgesAndLists?.();
  sendPresenceHeartbeat();
  safeCreateIcons();
};

function updateTabBadges() {
  const bEl = document.getElementById('badge-backlog-count');
  const fEl = document.getElementById('badge-finished-count');
  const rEl = document.getElementById('badge-releases-count');
  const sEl = document.getElementById('badge-stored-count');
  if (bEl) bEl.textContent = backlogItems.length;
  if (fEl) fEl.textContent = deployItems.length;
  if (rEl) rEl.textContent = releaseItems.length;
  if (sEl) sEl.textContent = storedDeployItems.length;
}

// =========================================================================
// 13. SPRINT BACKLOG TABLE & KANBAN BOARD
// =========================================================================
function renderDisciplineCell(item, devKey, statusKey) {
  const devs = Array.isArray(item[devKey]) ? item[devKey] : [];
  const status = item[statusKey] || 'N/A';
  const statuses = ['N/A', 'To Do', 'In Progress', 'Selftest', 'Waiting', 'Done'];
  const canEditDev = canEditBacklogField(devKey);
  const canEditSts = canEditBacklogField(statusKey);

  const statusColors = {
    'Done': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    'In Progress': 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    'Selftest': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    'Waiting': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    'To Do': 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    'N/A': 'bg-slate-50 text-slate-500 border-slate-200/70 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800'
  };

  const devPills = devs.length > 0
    ? devs.map(d => `<span class="px-1.5 py-0.5 rounded-md text-xs font-bold bg-axis-50 text-axis-700 dark:bg-axis-950/70 dark:text-axis-300 border border-axis-200/70 dark:border-axis-800">${escapeHtml(d)}</span>`).join('')
    : `<span class="text-xs text-slate-500 dark:text-slate-400 italic">${canEditDev ? '+ Assign' : '—'}</span>`;

  return `
    <div class="space-y-1.5">
      <div>
        <select ${canEditSts ? '' : 'disabled'} data-select-id="${escapeAttr(item.id)}" data-select-field="${statusKey}" aria-label="Status ${escapeAttr(statusKey.replace('Status', ''))} untuk ${escapeAttr(item.name)}"
          class="inline-select w-full px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed ${statusColors[status] || statusColors['N/A']}">
          ${statuses.map(s => `<option value="${s}" ${status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      ${canEditDev ? `
        <button type="button" data-dev-picker-id="${escapeAttr(item.id)}" data-dev-picker-field="${devKey}"
          class="w-full min-h-[26px] px-1.5 py-1 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 hover:border-axis-400 dark:hover:border-axis-500 hover:bg-axis-50/40 dark:hover:bg-axis-950/20 flex flex-wrap items-center gap-1 text-left transition cursor-pointer" title="Click to select ${DEV_OPTIONS[devKey]?.label || 'Developer'}">
          ${devPills}
        </button>
      ` : `
        <div class="w-full min-h-[26px] px-1.5 py-1 rounded-lg border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center gap-1 text-left opacity-80">
          ${devPills}
        </div>
      `}
    </div>`;
}

function getFilteredBacklogForView() {
  const search = (document.getElementById('backlogSearchInput')?.value || '').toLowerCase().trim();
  const catFilter = document.getElementById('backlogCategoryFilter')?.value || 'ALL';
  const statusFilter = document.getElementById('backlogStatusFilter')?.value || 'ALL';
  const picFilter = document.getElementById('backlogPicFilter')?.value || 'ALL';

  return getFilteredBacklog().filter(item => {
    if (catFilter !== 'ALL' && (item.category || 'Uncategorized') !== catFilter) return false;
    if (statusFilter === 'Blockers') {
      if (!isBlockerItem(item)) return false;
    } else if (statusFilter !== 'ALL' && (item.overallStatus || 'To Do') !== statusFilter) {
      return false;
    }
    const allPics = [...(item.androDev || []), ...(item.iosDev || []), ...(item.beDev || []), ...(item.qaDev || [])];
    if (picFilter !== 'ALL') {
      if (!allPics.includes(picFilter)) return false;
    }
    if (myTasksOnly) {
      const matchedPics = getMatchedCurrentUserPics();
      if (matchedPics.length > 0) {
        if (!allPics.some(p => matchedPics.includes(p))) return false;
      } else {
        const firstToken = String(currentUserProfile?.displayName || '').toLowerCase().split(/\s+/)[0];
        if (!firstToken || !allPics.some(p => p.toLowerCase().includes(firstToken))) return false;
      }
    }
    if (search) {
      const hay = [
        item.name, item.jiraKey, item.sprint, item.release, item.uiDesigner, item.notes,
        ...allPics
      ].join(' ').toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function resetLocalBacklogFilters() {
  const s = document.getElementById('backlogSearchInput');
  const c = document.getElementById('backlogCategoryFilter');
  const st = document.getElementById('backlogStatusFilter');
  const p = document.getElementById('backlogPicFilter');
  if (s) s.value = '';
  if (c) c.value = 'ALL';
  if (st) st.value = 'ALL';
  if (p) p.value = 'ALL';
  if (myTasksOnly) {
    myTasksOnly = false;
    saveViewState();
    updateMyTasksButtonUI();
  }
}

window.resetBacklogFilters = function() {
  resetLocalBacklogFilters();
  clearGlobalFilters();
};

function renderBacklogTable() {
  if (backlogViewMode === 'kanban') {
    renderBacklogKanban();
    return;
  }

  const activeEl = document.activeElement;
  if (activeEl && activeEl.hasAttribute('data-backlog-note-id')) {
    pendingBacklogRerender = true;
    return;
  }

  const tbody = document.getElementById('backlogTableBody');
  if (!tbody) return;

  const items = getFilteredBacklogForView();

  if (items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="13" class="px-6 py-12 text-center">
          <div class="max-w-sm mx-auto space-y-2.5">
            <div class="w-10 h-10 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
              <i data-lucide="search-x" class="w-5 h-5"></i>
            </div>
            <div class="text-sm font-bold text-slate-700 dark:text-slate-200">Tidak ada backlog item yang cocok</div>
            <p class="text-xs text-slate-400">Coba ubah kata kunci pencarian atau reset semua filter aktif.</p>
            <button type="button" onclick="resetBacklogFilters()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-axis-600 hover:bg-axis-700 text-white shadow-sm cursor-pointer transition">
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>Reset Semua Filter</span>
            </button>
          </div>
        </td>
      </tr>`;
    safeCreateIcons();
    return;
  }

  const overallStatuses = ['To Do', 'In Progress', 'Done', 'Hold'];
  const categories = ['Uncategorized', 'New Feature', 'Improvement', 'Tech Debt', 'Bugfix'];
  const overallColors = {
    'Done': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    'In Progress': 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    'To Do': 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    'Hold': 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
  };

  const canEditCat = canEditBacklogField('category');
  const canEditUi = canEditBacklogField('uiDesigner');
  const canEditFigma = canEditBacklogField('figma');
  const canEditOverall = canEditBacklogField('overallStatus');
  const canEditNotes = canEditBacklogField('notes');
  const canManageRows = canEditAllTabs();

  tbody.innerHTML = items.map((item, idx) => {
    const ui = item.uiDesigner || 'N/A';
    const uiBadgeCls = ui === 'Bimbim'
      ? 'bg-axis-50 text-axis-700 border-axis-200 dark:bg-axis-950/60 dark:text-axis-200 dark:border-axis-800'
      : ui === 'Insaan'
      ? 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800'
      : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

    return `
      <tr id="backlog-row-${escapeAttr(item.id)}" class="group hover:bg-slate-50/80 dark:hover:bg-[#1c2538]/80 transition-colors align-top">
        <td class="px-2.5 py-3 text-center font-semibold font-mono text-slate-500 dark:text-slate-400 sticky-no-col bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538]">${idx + 1}</td>
        <td class="px-3.5 py-3 sticky-col bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538] md:border-r border-slate-100 dark:border-slate-800">
          <div class="font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
            ${item.jiraKey ? renderJiraLink(item.jiraKey) : ''}
            ${item.isCarryOver ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-bold" title="Carry over dari ${escapeAttr(item.carriedFromSprint || 'sprint sebelumnya')}">↪ Carry-over</span>` : ''}
          </div>
        </td>
        <td class="px-2.5 py-3 whitespace-nowrap">
          <div class="font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(item.sprint || '—')}</div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(item.release || 'No Rel')}</div>
        </td>
        <td class="px-2.5 py-3 whitespace-nowrap">
          ${canEditUi ? `
            <button type="button" data-ui-picker-id="${escapeAttr(item.id)}" aria-label="Pilih UI Designer untuk ${escapeAttr(item.name)}"
              class="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer hover:ring-2 hover:ring-axis-400/50 transition ${uiBadgeCls}" title="Click to choose Bimbim / Insaan">
              ${ui === 'N/A' ? 'N/A ▾' : `🎨 ${escapeHtml(ui)} ▾`}
            </button>
          ` : `
            <span class="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold border opacity-80 ${uiBadgeCls}">
              ${ui === 'N/A' ? 'N/A' : `🎨 ${escapeHtml(ui)}`}
            </span>
          `}
        </td>
        <td class="px-2.5 py-3 align-top">${renderFigmaCell(item, canEditFigma)}</td>
        <td class="px-2.5 py-3 whitespace-nowrap">
          <select ${canEditCat ? '' : 'disabled'} data-select-id="${escapeAttr(item.id)}" data-select-field="category" aria-label="Category untuk ${escapeAttr(item.name)}"
            class="inline-select px-2 py-1 rounded-lg text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed">
            ${categories.map(c => `<option value="${c}" ${(item.category || 'Uncategorized') === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'androDev', 'androStatus')}</td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'iosDev', 'iosStatus')}</td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'beDev', 'beStatus')}</td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'qaDev', 'qaStatus')}</td>
        <td class="px-2.5 py-3 align-top backlog-notes-col sticky-col-right-notes bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538]">
          <div class="relative">
            <textarea rows="${wideNotesCol ? 6 : 4}" maxlength="5000" ${canEditNotes ? '' : 'disabled'} data-backlog-note-id="${escapeAttr(item.id)}" aria-label="Standup Notes untuk ${escapeAttr(item.name)}" placeholder="${canEditNotes ? 'Tulis update DS & blockers (auto-save)...' : 'No notes'}"
              class="backlog-notes-textarea w-full px-2.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 resize-y leading-relaxed disabled:opacity-80 disabled:cursor-not-allowed">${escapeHtml(item.notes || '')}</textarea>
            <div class="mt-1 flex items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5">
                ${canEditNotes ? `<button type="button" data-note-stamp-id="${escapeAttr(item.id)}" aria-label="Tambah tanggal DS ke catatan ${escapeAttr(item.name)}" class="px-1.5 py-0.5 rounded bg-axis-50 dark:bg-axis-950/60 hover:bg-axis-100 dark:hover:bg-axis-900/60 text-axis-700 dark:text-axis-300 border border-axis-200/70 dark:border-axis-800/70 text-[11px] font-bold cursor-pointer transition" title="Tambah tanggal DS hari ini (WIB)">+ DS</button>` : ''}
                <span id="note-status-${escapeAttr(item.id)}" class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"></span>
              </div>
              <button type="button" data-note-expand-id="${escapeAttr(item.id)}" aria-label="Perbesar editor Standup Notes untuk ${escapeAttr(item.name)}" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 hover:text-axis-600 dark:text-slate-300 dark:hover:text-axis-300 text-[11px] font-semibold cursor-pointer transition" title="Buka editor Standup Notes layar penuh">
                <span>Perbesar</span>
              </button>
            </div>
          </div>
        </td>
        <td class="px-2.5 py-3 whitespace-nowrap sticky-col-right-status bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538]">
          <select ${canEditOverall ? '' : 'disabled'} data-select-id="${escapeAttr(item.id)}" data-select-field="overallStatus" aria-label="Overall Status untuk ${escapeAttr(item.name)}"
            class="inline-select w-full px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed ${overallColors[item.overallStatus] || overallColors['To Do']}">
            ${overallStatuses.map(s => `<option value="${s}" ${(item.overallStatus || 'To Do') === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </td>
        <td class="px-2.5 py-3 text-right whitespace-nowrap sticky-col-right-actions bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538]">
          ${canManageRows ? `
            <div class="inline-flex items-center gap-1">
              <button type="button" data-action="edit-backlog" data-id="${escapeAttr(item.id)}" aria-label="Edit ${escapeAttr(item.name)}" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-axis-600 dark:hover:text-axis-300 cursor-pointer" title="Edit Full Details">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" data-action="move-deploy" data-id="${escapeAttr(item.id)}" aria-label="Pindahkan ${escapeAttr(item.name)} ke Deploy Items" class="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer" title="Mark Done &amp; Move to Deploy Items">
                <i data-lucide="rocket" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" data-action="delete-backlog" data-id="${escapeAttr(item.id)}" aria-label="Hapus ${escapeAttr(item.name)}" class="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer" title="Delete Item">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          ` : `
            <span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300" title="Dev Access: Category, Dev & Notes">
              <i data-lucide="lock" class="w-3 h-3"></i>
              <span>Dev Mode</span>
            </span>
          `}
        </td>
      </tr>`;
  }).join('');

  safeCreateIcons();
}
window.renderBacklogTable = renderBacklogTable;

function renderBacklogKanban() {
  const container = document.getElementById('backlogKanbanContainer');
  if (!container) return;

  const items = getFilteredBacklogForView();
  const canDrag = canEditBacklogField('overallStatus');
  const columns = [
    { status: 'To Do', title: 'To Do', dot: 'bg-slate-400', headerCls: 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200' },
    { status: 'In Progress', title: 'In Progress', dot: 'bg-blue-500', headerCls: 'bg-blue-50/90 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300' },
    { status: 'Hold', title: 'Hold / Blocker', dot: 'bg-rose-500', headerCls: 'bg-rose-50/90 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300' },
    { status: 'Done', title: 'Done (Move to Deploy)', dot: 'bg-emerald-500', headerCls: 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300' }
  ];

  container.innerHTML = columns.map(col => {
    const colItems = items.filter(i => (i.overallStatus || 'To Do') === col.status);

    const cardsHtml = colItems.length > 0 ? colItems.map(item => {
      const allPics = [
        ...(item.androDev || []).map(d => ({ name: d, tag: 'Andro' })),
        ...(item.iosDev || []).map(d => ({ name: d, tag: 'iOS' })),
        ...(item.beDev || []).map(d => ({ name: d, tag: 'BE' })),
        ...(item.qaDev || []).map(d => ({ name: d, tag: 'QA' }))
      ];
      return `
        <div ${canDrag ? `draggable="true" data-kanban-id="${escapeAttr(item.id)}"` : ''}
          class="p-3.5 rounded-xl bg-white dark:bg-[#161d2e] border border-slate-200 dark:border-slate-700/80 shadow-sm hover:border-axis-400 dark:hover:border-axis-500 transition space-y-2.5 ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''}">
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${item.jiraKey ? renderJiraLink(item.jiraKey) : '<span class="text-[11px] font-mono text-slate-500 dark:text-slate-400">NO-JIRA</span>'}
              ${renderFigmaBadge(item)}
              <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</span>
            </div>
          </div>
          <div class="text-xs font-bold text-slate-900 dark:text-white leading-snug">${escapeHtml(item.name)}</div>
          ${item.notes ? `<div class="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">${escapeHtml(item.notes)}</div>` : ''}
          <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div class="flex flex-wrap gap-1 min-w-0">
              ${allPics.slice(0, 4).map(p => `<span class="px-1.5 py-0.5 rounded bg-axis-50 dark:bg-axis-950/60 text-axis-700 dark:text-axis-300 text-[11px] font-bold">${escapeHtml(p.name)}</span>`).join('') || '<span class="text-[11px] text-slate-500 dark:text-slate-400 italic">Unassigned</span>'}
              ${allPics.length > 4 ? `<span class="text-[11px] font-bold text-slate-500 dark:text-slate-400">+${allPics.length - 4}</span>` : ''}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              ${canDrag ? `
                <select data-select-id="${escapeAttr(item.id)}" data-select-field="overallStatus" aria-label="Pindah status Kanban untuk ${escapeAttr(item.name)}"
                  class="inline-select px-1.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500">
                  ${['To Do', 'In Progress', 'Done', 'Hold'].map(s => `<option value="${s}" ${(item.overallStatus || 'To Do') === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              ` : ''}
              <button type="button" data-note-expand-id="${escapeAttr(item.id)}" aria-label="Perbesar Standup Notes untuk ${escapeAttr(item.name)}" class="px-1.5 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-axis-600 dark:hover:text-axis-300 text-[11px] font-semibold cursor-pointer" title="Perbesar Standup Notes">Notes</button>
              ${canEditAllTabs() ? `
                <button type="button" data-action="edit-backlog" data-id="${escapeAttr(item.id)}" aria-label="Edit backlog ${escapeAttr(item.name)}" class="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-axis-600 dark:hover:text-axis-300 cursor-pointer" title="Edit">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
              ` : ''}
            </div>
          </div>
        </div>`;
    }).join('') : `
      <div class="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-[11px] text-slate-400">
        ${col.status === 'Done' ? 'Drop task ke sini untuk menandai Done & pindah ke Deploy Items' : 'Tidak ada item di kolom ini'}
      </div>`;

    return `
      <div data-kanban-status="${escapeAttr(col.status)}"
        class="bg-slate-100/60 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[75vh]">
        <div class="px-4 py-3 rounded-t-2xl border-b border-slate-200 dark:border-slate-800 flex items-center justify-between ${col.headerCls}">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full ${col.dot}"></span>
            <span class="text-xs font-extrabold">${col.title}</span>
          </div>
          <span class="text-[11px] font-bold opacity-80">${colItems.length} ${colItems.length === 1 ? 'item' : 'items'}</span>
        </div>
        <div class="p-3 space-y-2.5 overflow-y-auto flex-1">
          ${cardsHtml}
        </div>
      </div>`;
  }).join('');

  safeCreateIcons();
}

function handleKanbanDragStart(e, id) {
  draggedBacklogId = id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }
}

function handleKanbanDragOver(e) {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
}

function handleKanbanDrop(e, targetStatus) {
  e.preventDefault();
  const id = draggedBacklogId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
  draggedBacklogId = null;
  if (!id) return;
  const item = backlogItems.find(b => b.id === id);
  if (!item || item.overallStatus === targetStatus) return;
  updateBacklogField(id, 'overallStatus', targetStatus);
}

// =========================================================================
// 14. BACKLOG MODAL & AUTO-MOVE TO DEPLOY ITEMS (+ AUTO RELEASE ITEMS)
// =========================================================================
window.toggleBacklogModalFigmaUrl = function() {
  const statusEl = document.getElementById('bf-figmaStatus');
  const wrapEl = document.getElementById('bf-figmaUrlWrap');
  if (!statusEl || !wrapEl) return;
  wrapEl.classList.toggle('hidden', statusEl.value !== 'need');
};

window.openBacklogModal = function(id) {
  if (!canEditAllTabs()) {
    showToast('Hanya Admin & AO yang dapat menambah atau mengedit detail lengkap item.');
    return;
  }
  const modal = document.getElementById('backlogModal');
  const title = document.getElementById('backlogModalTitle');
  const figmaStatusEl = document.getElementById('bf-figmaStatus');
  if (id) {
    const item = backlogItems.find(b => b.id === id);
    if (!item) return;
    title.textContent = 'Edit Backlog Item';
    document.getElementById('bf-id').value = item.id;
    document.getElementById('bf-name').value = item.name || '';
    document.getElementById('bf-sprint').value = item.sprint || '';
    document.getElementById('bf-release').value = item.release || '';
    document.getElementById('bf-jira').value = item.jiraKey || '';
    document.getElementById('bf-category').value = item.category || 'Uncategorized';
    const uiVal = item.uiDesigner || 'N/A';
    populateUiDesignerSelect(uiVal);
    document.getElementById('bf-ui').value = uiVal;
    document.getElementById('bf-overallStatus').value = item.overallStatus || 'To Do';
    if (figmaStatusEl) figmaStatusEl.value = isFigmaNeeded(item) ? 'need' : 'no_need';
    document.getElementById('bf-figmaUrl').value = item.figmaUrl || '';
    document.getElementById('bf-notes').value = item.notes || '';
  } else {
    title.textContent = 'Add Backlog Item';
    document.getElementById('bf-id').value = '';
    document.getElementById('bf-name').value = '';
    document.getElementById('bf-sprint').value = getActiveSprintObj().name || 'Sprint 119';
    document.getElementById('bf-release').value = getDefaultNextReleaseVersion();
    document.getElementById('bf-jira').value = '';
    document.getElementById('bf-category').value = 'New Feature';
    populateUiDesignerSelect('N/A');
    document.getElementById('bf-ui').value = 'N/A';
    document.getElementById('bf-overallStatus').value = 'To Do';
    if (figmaStatusEl) figmaStatusEl.value = 'no_need';
    document.getElementById('bf-figmaUrl').value = '';
    document.getElementById('bf-notes').value = '';
  }
  toggleBacklogModalFigmaUrl();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
};

window.closeBacklogModal = function() {
  const modal = document.getElementById('backlogModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.saveBacklogModal = async function(e) {
  e.preventDefault();
  if (!canEditAllTabs() || !db) return;
  const id = document.getElementById('bf-id').value;
  const overallStatus = document.getElementById('bf-overallStatus').value;
  const figmaStatusEl = document.getElementById('bf-figmaStatus');
  const needFigma = figmaStatusEl ? figmaStatusEl.value === 'need' : Boolean(document.getElementById('bf-figmaUrl').value.trim());
  const rawFigma = needFigma ? document.getElementById('bf-figmaUrl').value.trim() : '';
  const figmaUrl = needFigma ? normalizeFigmaUrlInput(rawFigma) : '';
  if (needFigma && rawFigma && !figmaUrl) {
    showToast('URL Figma harus diawali dengan https:// atau http://');
    return;
  }
  if (needFigma && figmaUrl.length > 1000) {
    showToast('URL Figma terlalu panjang (maks. 1000 karakter).');
    return;
  }

  const existing = id ? backlogItems.find(b => b.id === id) : null;
  const payload = {
    name: document.getElementById('bf-name').value.trim(),
    sprint: document.getElementById('bf-sprint').value.trim(),
    release: document.getElementById('bf-release').value.trim(),
    jiraKey: document.getElementById('bf-jira').value.trim(),
    category: document.getElementById('bf-category').value,
    uiDesigner: document.getElementById('bf-ui').value,
    overallStatus,
    figmaUrl,
    figma: needFigma,
    notes: document.getElementById('bf-notes').value.trim()
  };

  indicateSaving('Saving Backlog Item...');
  try {
    if (id) {
      const previousStatus = existing ? existing.overallStatus : 'To Do';
      if (noteTimers[id]) { clearTimeout(noteTimers[id]); delete noteTimers[id]; }
      delete pendingNotesDraft[id];

      if (overallStatus === 'Done' && existing) {
        closeBacklogModal();
        await moveBacklogToFinished(id, true, { ...cloneData(existing), ...payload, overallStatus: previousStatus }, false);
        return;
      }

      const merged = existing ? { ...cloneData(existing), ...payload, updatedAt: Date.now() } : { id, ...payload, updatedAt: Date.now() };
      await setDoc(docRef('backlog', id), merged, { merge: true });
      lastSavedNotes[id] = payload.notes;
      await recordActivity('UPDATE', payload.jiraKey || payload.sprint, payload.name, 'mengedit detail backlog item');
      indicateSaved();
      showToast('Backlog item updated');
    } else {
      const newId = 'b_' + Date.now();
      const newItem = {
        id: newId,
        order: getNextOrder(backlogItems),
        androDev: [], androStatus: 'N/A',
        iosDev: [], iosStatus: 'N/A',
        beDev: [], beStatus: 'N/A',
        qaDev: [], qaStatus: 'N/A',
        ...payload
      };
      if (overallStatus === 'Done') {
        closeBacklogModal();
        await moveBacklogToFinished(newId, true, { ...newItem, overallStatus: 'In Progress' }, true);
        return;
      }
      await setDoc(docRef('backlog', newId), newItem);
      lastSavedNotes[newId] = payload.notes;
      await recordActivity('CREATE', payload.jiraKey || payload.sprint, payload.name, 'menambahkan backlog item baru');
      indicateSaved();
      showToast('New backlog item added');
    }
    closeBacklogModal();
  } catch (err) {
    console.error('saveBacklogModal error:', err);
    indicateSaveError(err);
  }
};

window.moveBacklogToFinished = async function(id, triggeredByDoneStatus = false, overrideItem = null, isNewUnsavedItem = false) {
  if (!canEditAllTabs() || !db) {
    showToast('Hanya Admin & AO yang dapat memindahkan item ke Deploy Items.');
    return;
  }
  if (noteTimers[id]) {
    clearTimeout(noteTimers[id]);
    delete noteTimers[id];
  }
  delete pendingNotesDraft[id];

  const item = overrideItem || backlogItems.find(b => b.id === id);
  if (!item) return;

  const backupItem = cloneData(item);
  if (backupItem.overallStatus === 'Done') {
    backupItem.overallStatus = 'In Progress';
  }

  const newDeployId = 'f_' + Date.now();
  const isFe = hasFrontendWork(item);
  const targetRelease = isFe
    ? (autoAssignNextRelease ? getDefaultNextReleaseVersion() : (item.release || getDefaultNextReleaseVersion()))
    : (item.release || getDefaultNextReleaseVersion());

  const deployPayload = {
    id: newDeployId,
    order: getNextOrder(deployItems),
    name: item.name,
    sprint: item.sprint || getActiveSprintObj().name || 'Sprint 119',
    release: targetRelease,
    jiraKey: item.jiraKey || '',
    deploymentStatus: 'Waiting',
    deploymentDate: '',
    pentestStatus: 'Waiting',
    fromBacklog: backupItem
  };

  const relPayload = isFe ? buildReleaseItemPayload({ ...item, overallStatus: 'Done', release: targetRelease }) : null;

  indicateSaving('Moving to Deploy Items...');
  try {
    const batch = writeBatch(db);
    batch.set(docRef('finished', newDeployId), deployPayload);
    if (isFe && relPayload) {
      batch.set(docRef('release_items', relPayload.id), relPayload, { merge: true });
    }
    if (!isNewUnsavedItem) {
      batch.delete(docRef('backlog', id));
    }
    await batch.commit();
    delete lastSavedNotes[id];
    await recordActivity('DEPLOY', item.jiraKey || item.sprint, item.name, `menyelesaikan task (Done) & memindahkan ke Deploy Items${isFe ? ' + Release Items' : ''}`);
    indicateSaved();
    window.celebrateTaskCompletion?.();

    const toastMsg = triggeredByDoneStatus
      ? `Status "Done" -> "${item.name}" otomatis dipindah ke Deploy Items${isFe ? ' & Release Items (FE)' : ''}.`
      : `Moved "${item.name}" to Deploy Items${isFe ? ' & Release Items (FE)' : ''}.`;

    let undone = false;
    showToast(toastMsg, {
      actionLabel: 'Undo',
      onAction: async () => {
        if (undone) return;
        undone = true;
        indicateSaving('Undoing...');
        try {
          const undoBatch = writeBatch(db);
          undoBatch.delete(docRef('finished', newDeployId));
          if (isFe && relPayload) {
            undoBatch.delete(docRef('release_items', relPayload.id));
          }
          undoBatch.set(docRef('backlog', backupItem.id), backupItem);
          await undoBatch.commit();
          await recordActivity('RESTORE', backupItem.jiraKey || backupItem.sprint, backupItem.name, 'membatalkan perpindahan ke Deploy Items (Undo)');
          indicateSaved();
          showToast(`Dikembalikan "${backupItem.name}" ke Sprint Backlog`);
        } catch (err) {
          console.error('Undo moveBacklogToFinished error:', err);
          indicateSaveError(err);
        }
      },
      secondaryLabel: 'Buka Deploy Items',
      onSecondary: () => switchTab('finished')
    });
  } catch (e) {
    console.error('moveBacklogToFinished error:', e);
    renderBacklogTable();
    indicateSaveError(e);
  }
};

window.restoreFinishedToBacklog = async function(finishedId) {
  if (!canEditDeployItems() || !db) {
    showToast('Hanya Admin & AO yang dapat mengembalikan item ke Backlog.');
    return;
  }
  const finItem = deployItems.find(f => f.id === finishedId);
  if (!finItem) return;

  const restoredBacklog = finItem.fromBacklog
    ? { ...cloneData(finItem.fromBacklog), overallStatus: 'In Progress' }
    : {
        id: 'b_' + Date.now(),
        order: getNextOrder(backlogItems),
        name: finItem.name,
        sprint: finItem.sprint || getActiveSprintObj().name || 'Sprint 119',
        release: finItem.release || getDefaultNextReleaseVersion(),
        uiDesigner: 'N/A',
        jiraKey: finItem.jiraKey || '',
        figma: false,
        category: 'Uncategorized',
        androDev: [], androStatus: 'N/A',
        iosDev: [], iosStatus: 'N/A',
        beDev: [], beStatus: 'N/A',
        qaDev: [], qaStatus: 'N/A',
        overallStatus: 'In Progress',
        notes: ''
      };

  indicateSaving('Restoring to Backlog...');
  try {
    const batch = writeBatch(db);
    if (finItem.fromBacklog?.id) {
      const linkedRel = releaseItems.find(r => r.backlogId === finItem.fromBacklog.id || r.id === `rel_${finItem.fromBacklog.id}`);
      const relDocId = linkedRel ? linkedRel.id : `rel_${finItem.fromBacklog.id}`;
      batch.delete(docRef('release_items', relDocId));
    }
    batch.set(docRef('backlog', restoredBacklog.id), restoredBacklog);
    batch.delete(docRef('finished', finishedId));
    await batch.commit();
    await recordActivity('RESTORE', finItem.jiraKey || finItem.sprint, finItem.name, 'mengembalikan item dari Deploy Items ke Sprint Backlog');
    indicateSaved();
    showToast(`"${finItem.name}" dikembalikan ke Sprint Backlog`);
  } catch (e) {
    console.error('restoreFinishedToBacklog error:', e);
    indicateSaveError(e);
  }
};

// =========================================================================
// 16B. 1-CLICK CARRY OVER SPRINT & JIRA URL SETTINGS
// =========================================================================
window.openCarryOverModal = function() {
  if (!canManageSprints()) {
    showToast('Hanya Admin & AO yang dapat melakukan Carry Over Sprint.');
    return;
  }
  const sourceSel = document.getElementById('coSourceSprint');
  const targetInp = document.getElementById('coTargetSprint');
  const activeSp = getActiveSprintObj();
  const sprints = new Set(sprintSchedules.map(s => s.name));
  backlogItems.forEach(b => { if (b.sprint) sprints.add(b.sprint); });
  const sorted = Array.from(sprints).sort(compareNaturalDesc);

  if (sourceSel) {
    sourceSel.innerHTML = sorted.map(s => `<option value="${escapeAttr(s)}" ${s === activeSp?.name ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('');
  }
  if (targetInp && activeSp) {
    const numMatch = activeSp.name.match(/(\d+)/);
    targetInp.value = numMatch ? activeSp.name.replace(/(\d+)/, String(Number(numMatch[1]) + 1)) : 'Sprint 120';
  }
  renderCarryOverPreview();
  const modal = document.getElementById('carryOverModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
  safeCreateIcons();
};

window.closeCarryOverModal = function() {
  const modal = document.getElementById('carryOverModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};

window.renderCarryOverPreview = function() {
  const source = document.getElementById('coSourceSprint')?.value || '';
  const countEl = document.getElementById('coPreviewCount');
  const listEl = document.getElementById('coPreviewList');
  const pendingItems = backlogItems.filter(b => b.sprint === source && b.overallStatus !== 'Done');

  if (countEl) countEl.textContent = `${pendingItems.length} Item${pendingItems.length === 1 ? '' : 's'}`;
  if (!listEl) return;

  if (pendingItems.length === 0) {
    listEl.innerHTML = `<div class="p-4 text-center text-xs text-slate-500 dark:text-slate-400">Tidak ada item yang tertunda di ${escapeHtml(source)}.</div>`;
    return;
  }

  listEl.innerHTML = pendingItems.map(item => `
    <div class="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
      <div class="min-w-0">
        ${item.jiraKey ? renderJiraLink(item.jiraKey, 'mr-1.5') : '<span class="font-mono text-xs font-bold text-axis-600 dark:text-axis-400 mr-1.5">NO-JIRA</span>'}
        <span class="font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(item.name)}</span>
      </div>
      <span class="shrink-0">${renderStatusBadge(item.overallStatus)}</span>
    </div>`).join('');
  safeCreateIcons();
};

window.executeCarryOverSprint = async function() {
  if (!canManageSprints() || !db) return;
  const source = document.getElementById('coSourceSprint')?.value || '';
  const target = (document.getElementById('coTargetSprint')?.value || '').trim();
  const makeActive = document.getElementById('coSetTargetActive')?.checked;

  if (!source || !target) {
    showToast('Pilih Source Sprint dan isi Target Sprint.');
    return;
  }
  if (source === target) {
    showToast('Target Sprint harus berbeda dengan Source Sprint.');
    return;
  }

  const toMove = backlogItems.filter(b => b.sprint === source && b.overallStatus !== 'Done');
  if (toMove.length === 0) {
    showToast(`Tidak ada task yang perlu di-carry over dari ${source}.`);
    return;
  }

  indicateSaving('Carrying Over Sprint...');
  try {
    const now = Date.now();
    const ops = toMove.map(item => ({
      type: 'set',
      ref: docRef('backlog', item.id),
      data: {
        sprint: target,
        isCarryOver: true,
        carriedFromSprint: source,
        updatedAt: now
      },
      options: { merge: true }
    }));

    const existingTarget = sprintSchedules.find(s => s.name === target);
    const targetDocId = existingTarget ? existingTarget.id : sanitizeDocId(target);

    if (!existingTarget) {
      const start = new Date();
      const end = new Date(Date.now() + 11 * 24 * 60 * 60 * 1000);
      ops.push({
        type: 'set',
        ref: docRef('sprints', targetDocId),
        data: {
          id: targetDocId,
          name: target,
          startDate: formatLocalIsoDate(start),
          endDate: formatLocalIsoDate(end),
          isActive: Boolean(makeActive)
        }
      });
    }
    if (makeActive) {
      for (const sp of sprintSchedules) {
        ops.push({
          type: 'set',
          ref: docRef('sprints', sp.id),
          data: { isActive: sp.id === targetDocId || sp.name === target },
          options: { merge: true }
        });
      }
    }

    await commitBatchedOps(ops);
    await recordActivity('CARRY_OVER', `${source} -> ${target}`, `${toMove.length} Backlog Items`, `melakukan Carry Over ${toMove.length} task dari ${source} ke ${target}`);
    indicateSaved();
    closeCarryOverModal();
    showToast(`✅ Berhasil Carry Over ${toMove.length} item dari ${source} ke ${target}!`);
  } catch (e) {
    console.error('executeCarryOverSprint error:', e);
    indicateSaveError(e);
  }
};

window.openJiraSettingsModal = function() {
  if (!canEditAllTabs()) {
    showToast('Hanya Admin & AO yang dapat mengatur Base URL JIRA.');
    return;
  }
  const inp = document.getElementById('jiraBaseUrlInput');
  if (inp) inp.value = workspaceSettings.jiraBaseUrl || 'https://jira.xl.co.id/browse/';
  const modal = document.getElementById('jiraSettingsModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
  safeCreateIcons();
};

window.closeJiraSettingsModal = function() {
  const modal = document.getElementById('jiraSettingsModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};

window.saveJiraSettings = async function(e) {
  e.preventDefault();
  if (!canEditAllTabs() || !db) return;
  const rawUrl = (document.getElementById('jiraBaseUrlInput')?.value || '').trim();
  let url = sanitizeHttpUrl(rawUrl);
  if (!url) {
    showToast('URL JIRA harus diawali dengan https:// atau http://');
    return;
  }
  if (!url.endsWith('/')) url += '/';
  indicateSaving('Saving JIRA URL...');
  try {
    await setDoc(docRef('settings', 'workspace'), { jiraBaseUrl: url }, { merge: true });
    workspaceSettings.jiraBaseUrl = url;
    indicateSaved();
    closeJiraSettingsModal();
    refreshAllViews();
    showToast('Base URL JIRA berhasil disimpan!');
  } catch (err) {
    console.error('saveJiraSettings error:', err);
    indicateSaveError(err);
  }
};

// =========================================================================
// 17. CONFIRMATION MODALS, STANDUP BRIEFING, CSV EXPORT & THEME
// =========================================================================
function openConfirmModal(title, message, actionLabel, onConfirm) {
  document.getElementById('confirmModalTitle').textContent = title;
  document.getElementById('confirmModalMessage').textContent = message;
  const btn = document.getElementById('confirmModalActionBtn');
  btn.textContent = actionLabel;
  btn.onclick = () => {
    closeConfirmModal();
    onConfirm();
  };
  const modal = document.getElementById('confirmModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

window.closeConfirmModal = function() {
  const modal = document.getElementById('confirmModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.confirmDeleteBacklog = function(id) {
  if (!canEditAllTabs() || !db) return;
  const item = backlogItems.find(b => b.id === id);
  openConfirmModal('Delete Backlog Item', `Delete "${item?.name || 'this item'}"?`, 'Delete', async () => {
    indicateSaving('Deleting...');
    try {
      if (noteTimers[id]) { clearTimeout(noteTimers[id]); delete noteTimers[id]; }
      delete pendingNotesDraft[id];
      delete lastSavedNotes[id];
      await deleteDoc(docRef('backlog', id));
      indicateSaved();
      showToast('Backlog item deleted');
    } catch (e) {
      console.error('confirmDeleteBacklog error:', e);
      indicateSaveError(e);
    }
  });
};

window.confirmDeleteFinished = function(id) {
  if (!canEditDeployItems() || !db) return;
  const item = deployItems.find(f => f.id === id);
  openConfirmModal('Delete Deploy Item', `Delete "${item?.name || 'this item'}"?`, 'Delete', async () => {
    indicateSaving('Deleting...');
    try {
      await deleteDoc(docRef('finished', id));
      indicateSaved();
      showToast('Deploy item deleted');
    } catch (e) {
      console.error('confirmDeleteFinished error:', e);
      indicateSaveError(e);
    }
  });
};

window.confirmResetData = function() {
  if (!isAdmin() || !db) {
    showToast('Hanya Admin yang dapat melakukan reset data.');
    return;
  }
  openConfirmModal('Reset Workspace Data', 'Restore all Sprint Backlog, Deploy Items, Release Versions & Sprint Schedules back to initial Google Sheet seed data?', 'Reset Data', async () => {
    indicateSaving('Resetting Workspace...');
    try {
      clearPendingNotesAndTimers();

      const ops = [
        ...backlogItems.map(item => ({ type: 'delete', ref: docRef('backlog', item.id) })),
        ...deployItems.map(item => ({ type: 'delete', ref: docRef('finished', item.id) })),
        ...storedDeployItems.map(item => ({ type: 'delete', ref: docRef('stored_deploy_items', item.id) })),
        ...releaseItems.map(item => ({ type: 'delete', ref: docRef('release_items', item.id) })),
        ...sprintSchedules.map(sp => ({ type: 'delete', ref: docRef('sprints', sp.id) })),
        ...releaseVersions.map(rv => ({ type: 'delete', ref: docRef('release_versions', rv.id) })),
        { type: 'delete', ref: docRef('settings', 'seed_meta') }
      ];
      await commitBatchedOps(ops);
      await seedIfEmpty(true);
      indicateSaved();
      showToast('Workspace reset to default Google Sheet data');
    } catch (e) {
      console.error('confirmResetData error:', e);
      indicateSaveError(e);
    }
  });
};

window.openStandupModal = function() {
  updateTodayDateDisplays();
  const items = getFilteredBacklog();
  const activeSp = getActiveSprintObj();
  const inProgress = items.filter(i => i.overallStatus === 'In Progress');
  const blockers = items.filter(isBlockerItem);
  const toDo = items.filter(i => i.overallStatus === 'To Do');

  const content = document.getElementById('standupContent');
  content.innerHTML = `
    <div class="p-3.5 rounded-2xl bg-axis-50/70 dark:bg-axis-950/30 border border-axis-200 dark:border-axis-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div>
        <span class="font-extrabold text-axis-700 dark:text-axis-300">${escapeHtml(activeSp.name)}</span>
        <span class="text-slate-500 ml-2">(${formatSprintDateIndo(activeSp.startDate)} – ${formatSprintDateIndo(activeSp.endDate)})</span>
      </div>
      <span class="font-semibold text-slate-600 dark:text-slate-300">Scope: ${escapeHtml(globalSprint)} • ${escapeHtml(globalRelease)}</span>
    </div>
    <div class="grid grid-cols-3 gap-3 text-center">
      <div class="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50">
        <div class="text-xl font-extrabold text-blue-600 dark:text-blue-400">${inProgress.length}</div>
        <div class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">In Progress</div>
      </div>
      <div class="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50">
        <div class="text-xl font-extrabold text-rose-600 dark:text-rose-400">${blockers.length}</div>
        <div class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Blockers / Hold</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
        <div class="text-xl font-extrabold text-slate-700 dark:text-slate-200">${toDo.length}</div>
        <div class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">To Do Queue</div>
      </div>
    </div>
    <div>
      <h4 class="font-bold text-rose-600 dark:text-rose-400 mb-2">🛑 Blockers &amp; Hold Items (${blockers.length})</h4>
      <div class="space-y-2">
        ${blockers.length ? blockers.map(b => `
          <div class="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/40">
            <div class="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-1">${b.jiraKey ? renderJiraLink(b.jiraKey, 'mr-1.5') : '<span class="font-mono text-xs text-slate-500 dark:text-slate-400 mr-1.5">NO-JIRA</span>'}<span>— ${escapeHtml(b.name)}</span></div>
            <div class="text-xs text-slate-600 dark:text-slate-300 mt-1">${escapeHtml(b.notes || 'Status: Hold')}</div>
          </div>`).join('') : '<p class="text-slate-400 text-xs">No blockers reported.</p>'}
      </div>
    </div>
    <div>
      <h4 class="font-bold text-blue-600 dark:text-blue-400 mb-2">🚀 Active In Progress (${inProgress.length})</h4>
      <div class="space-y-2">
        ${inProgress.map(i => {
          const pics = [...(i.androDev || []), ...(i.iosDev || []), ...(i.beDev || []), ...(i.qaDev || [])].join(', ') || 'Unassigned';
          return `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <div class="flex flex-wrap items-center gap-1.5">
                ${i.jiraKey ? renderJiraLink(i.jiraKey) : '<span class="font-mono text-[11px] font-bold text-axis-600 dark:text-axis-400">—</span>'}
                <span class="font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(i.name)}</span>
              </div>
              <span class="text-[11px] font-medium text-slate-500 shrink-0">PIC: ${escapeHtml(pics)}</span>
            </div>`;
        }).join('')}
      </div>
    </div>`;

  const modal = document.getElementById('standupModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  safeCreateIcons();
};

window.closeStandupModal = function() {
  const modal = document.getElementById('standupModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.copyStandupSummary = async function() {
  const items = getFilteredBacklog();
  const activeSp = getActiveSprintObj();
  const blockers = items.filter(isBlockerItem);
  const inProgress = items.filter(i => i.overallStatus === 'In Progress');

  const text = [
    `📋 *AXISNET DAILY STANDUP (10:30 WIB • ${formatTodayWibIndo()})*`,
    `Active Sprint: ${activeSp.name} (${formatSprintDateIndo(activeSp.startDate)} – ${formatSprintDateIndo(activeSp.endDate)})`,
    `Filter Scope: ${globalSprint} | Version: ${globalRelease}`,
    `Total Active: ${items.length} | In Progress: ${inProgress.length} | Blockers/Hold: ${blockers.length}`,
    ``,
    `⚠️ *BLOCKERS & HOLD:*`,
    ...(blockers.length ? blockers.map(b => `• [${extractJiraDisplayKey(b.jiraKey) || 'N/A'}] ${b.name} — ${b.notes || b.overallStatus}`) : ['• None']),
    ``,
    `🚀 *IN PROGRESS:*`,
    ...inProgress.map(i => `• [${extractJiraDisplayKey(i.jiraKey) || 'N/A'}] ${i.name}`)
  ].join('\n');

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast('Standup summary copied to clipboard!');
  } catch (e) {
    showToast('Gagal menyalin ke clipboard.');
  }
};

window.exportActiveTabCSV = function() {
  let headers = [];
  let rows = [];
  let filename = 'axisnet_export.csv';

  if (activeTab === 'finished') {
    filename = 'axisnet_deploy_items.csv';
    headers = ['No', 'Feature / Backlog Item', 'Sprint', 'Release Version', 'JIRA Key', 'Deployment Status', 'Deployment Date', 'Pentest Status'];
    rows = getFilteredFinished().map((i, idx) => [
      idx + 1, i.name, i.sprint, i.release, i.jiraKey, i.deploymentStatus, i.deploymentDate, i.pentestStatus
    ]);
  } else if (activeTab === 'releases') {
    filename = 'axisnet_release_items.csv';
    headers = ['No', 'Feature / Backlog Item', 'Sprint', 'JIRA Key', 'FE Platforms', 'FE Developers', 'Category', 'Release Version', 'Release Notes'];
    rows = getFilteredReleaseItems(ctx).map((i, idx) => [
      idx + 1, i.name, i.sprint, i.jiraKey, (i.fePlatforms || []).join(', '), (i.feDevs || []).join(', '), i.category, i.releaseVersion, i.releaseNotes
    ]);
  } else {
    filename = 'axisnet_sprint_backlog.csv';
    headers = ['No', 'Feature / Backlog Item', 'Sprint', 'Release', 'UI Designer', 'Figma Status', 'Figma URL', 'JIRA Key', 'Category', 'Andro Dev', 'Andro Status', 'iOS Dev', 'iOS Status', 'BE Dev', 'BE Status', 'QA Dev', 'QA Status', 'Overall Status', 'Notes'];
    rows = getFilteredBacklog().map((i, idx) => [
      idx + 1, i.name, i.sprint, i.release, i.uiDesigner, isFigmaNeeded(i) ? 'Need' : 'No Need', i.figmaUrl || '', i.jiraKey, i.category,
      (i.androDev || []).join(', '), i.androStatus,
      (i.iosDev || []).join(', '), i.iosStatus,
      (i.beDev || []).join(', '), i.beStatus,
      (i.qaDev || []).join(', '), i.qaStatus,
      i.overallStatus, i.notes
    ]);
  }

  const csvContent = '\uFEFF' + [headers, ...rows]
    .map(row => row.map(csvEscape).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Exported ${filename}`);
};

function applyTheme(isDark, persist = false) {
  const html = document.documentElement;
  if (!html) return;
  const dark = Boolean(isDark);
  html.classList.toggle('dark', dark);
  html.classList.toggle('light', !dark);
  if (html.style) html.style.colorScheme = dark ? 'dark' : 'light';
  if (persist) {
    try {
      localStorage.setItem('axisnet_theme', dark ? 'dark' : 'light');
    } catch (e) {}
  }

  const label = dark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  const btnSet = new Set();
  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('.theme-toggle-btn').forEach(btn => btnSet.add(btn));
  }
  ['themeToggleBtn', 'authThemeToggleBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) btnSet.add(el);
  });
  btnSet.forEach(btn => {
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  });
}

window.toggleTheme = function() {
  const html = document.documentElement;
  const isDark = html.classList.contains('dark');
  applyTheme(!isDark, true);
  if (activeTab === 'dashboard' && dashboardInitialized) renderDashboard(ctx);
};

(function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem('axisnet_theme');
  } catch (e) {}
  const prefersDark = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const initialDark = saved === 'dark' || (!saved && prefersDark);
  applyTheme(initialDark, false);
})();

function showToast(message, options = null) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium shadow-xl border border-slate-700/80 transition-all duration-300';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  toast.appendChild(textSpan);

  if (options?.actionLabel && options?.onAction) {
    const btn = document.createElement('button');
    btn.textContent = options.actionLabel;
    btn.className = 'px-2.5 py-1 rounded-lg bg-axis-600 hover:bg-axis-500 text-white font-bold cursor-pointer shrink-0';
    btn.onclick = () => { options.onAction(); toast.remove(); };
    toast.appendChild(btn);
  }

  if (options?.secondaryLabel && options?.onSecondary) {
    const btn2 = document.createElement('button');
    btn2.textContent = options.secondaryLabel;
    btn2.className = 'px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold cursor-pointer shrink-0';
    btn2.onclick = () => { options.onSecondary(); toast.remove(); };
    toast.appendChild(btn2);
  }

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 300);
  }, options ? 6000 : 3200);
}

function renderStatusBadge(status) {
  const map = {
    'Done': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    'In Progress': 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    'To Do': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    'Hold': 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
  };
  return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${map[status] || map['To Do']}">${escapeHtml(status || 'To Do')}</span>`;
}

// =========================================================================
// 18. EVENT DELEGATION & KEYBOARD SHORTCUTS (SAFE FROM INLINE QUOTE XSS)
// =========================================================================
document.addEventListener('keydown', (e) => {
  if (e.target?.hasAttribute?.('data-figma-url-input')) {
    const figmaId = e.target.getAttribute('data-figma-url-input');
    if (e.key === 'Enter') {
      e.preventDefault();
      saveFigmaUrl(figmaId, e.target.value);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelEditingFigmaUrl(figmaId);
      return;
    }
  }

  if (e.key === 'Escape') {
    closePickerPopover();
    closeBacklogModal();
    closeNotesModal();
    window.closeFinishedModal?.();
    closeSprintSettingsModal();
    window.closeReleaseVersionModal?.();
    closeStandupModal();
    closeCarryOverModal();
    closeJiraSettingsModal();
    window.closeStoredItemsModal?.();
    window.closeRosterSettingsModal?.();
    window.closeWorkspaceBackupModal?.();
    window.closeImportCsvModal?.();
    closeConfirmModal();
    window.closeBrandDoodlePopover?.();
    window.closeUiStudioPopover?.();
    const lp = document.getElementById('liveVisitorsPopover');
    if (lp) lp.classList.add('hidden');
    const pp = document.getElementById('profilePopover');
    if (pp) pp.classList.add('hidden');
    return;
  }

  if (e.key === 'Enter' || e.key === ' ') {
    const actTarget = e.target?.closest?.('[data-drill-category], [data-drill-status], [data-jump-backlog]');
    const activeTag = (e.target?.tagName || '').toLowerCase();
    if (actTarget && !['input', 'textarea', 'select', 'button', 'a'].includes(activeTag)) {
      e.preventDefault();
      actTarget.click();
      return;
    }
  }

  const tag = (document.activeElement?.tagName || '').toLowerCase();
  const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
  if ((e.key === '/' && !isTyping) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
    const searchMap = {
      backlog: 'backlogSearchInput',
      finished: 'finishedSearchInput',
      releases: 'releaseSearchInput',
      accounts: 'accountSearchInput'
    };
    const targetId = searchMap[activeTab];
    const inp = targetId ? document.getElementById(targetId) : null;
    if (inp) {
      e.preventDefault();
      inp.focus();
      inp.select();
    }
  }
});

document.addEventListener('click', (e) => {
  const pop = document.getElementById('pickerPopover');
  const clickedPickerTrigger = e.target.closest('[data-dev-picker-id], [data-ui-picker-id]');
  if (pop && !pop.classList.contains('hidden') && !pop.contains(e.target) && !clickedPickerTrigger) {
    closePickerPopover();
  }
  const lp = document.getElementById('liveVisitorsPopover');
  if (lp && !lp.classList.contains('hidden') && !lp.contains(e.target)) {
    lp.classList.add('hidden');
  }
  const pp = document.getElementById('profilePopover');
  if (pp && !pp.classList.contains('hidden') && !pp.contains(e.target)) {
    pp.classList.add('hidden');
  }

  const target = e.target.closest('[data-action], [data-dev-picker-id], [data-ui-picker-id], [data-dev-choice], [data-ui-choice], [data-admin-action], [data-sprint-action], [data-rel-action], [data-jump-backlog], [data-kpi-drill], [data-drill-category], [data-drill-status], [data-pic-card], [data-figma-edit-id], [data-figma-save-id], [data-figma-cancel-id], [data-note-stamp-id], [data-note-expand-id]');
  if (!target) return;

  if (target.hasAttribute('data-kpi-drill')) {
    window.drillDownKPI?.(target.getAttribute('data-kpi-drill'));
    return;
  }
  if (target.hasAttribute('data-drill-category')) {
    window.drillDownCategory?.(target.getAttribute('data-drill-category'));
    return;
  }
  if (target.hasAttribute('data-drill-status')) {
    window.drillDownStatus?.(target.getAttribute('data-drill-status'));
    return;
  }
  if (target.hasAttribute('data-pic-card')) {
    window.filterBacklogByPic?.(target.getAttribute('data-pic-card'));
    return;
  }
  if (target.hasAttribute('data-dev-picker-id')) {
    openDevPicker(e, target.getAttribute('data-dev-picker-id'), target.getAttribute('data-dev-picker-field'), target);
    return;
  }
  if (target.hasAttribute('data-ui-picker-id')) {
    openUiDesignerPicker(e, target.getAttribute('data-ui-picker-id'), target);
    return;
  }
  if (target.hasAttribute('data-dev-choice')) {
    toggleDevChoice(target.getAttribute('data-dev-choice'));
    return;
  }
  if (target.hasAttribute('data-ui-choice')) {
    selectUiDesigner(target.getAttribute('data-ui-choice'));
    return;
  }
  if (target.hasAttribute('data-jump-backlog')) {
    window.jumpToBacklogItem?.(target.getAttribute('data-jump-backlog'));
    return;
  }
  if (target.hasAttribute('data-note-stamp-id')) {
    insertDsStampForBacklog(target.getAttribute('data-note-stamp-id'));
    return;
  }
  if (target.hasAttribute('data-note-expand-id')) {
    openNotesModal(target.getAttribute('data-note-expand-id'));
    return;
  }
  if (target.hasAttribute('data-figma-edit-id')) {
    startEditingFigmaUrl(target.getAttribute('data-figma-edit-id'));
    return;
  }
  if (target.hasAttribute('data-figma-save-id')) {
    const fid = target.getAttribute('data-figma-save-id');
    const inp = typeof document.querySelector === 'function'
      ? document.querySelector(`input[data-figma-url-input="${fid}"]`)
      : null;
    saveFigmaUrl(fid, inp ? inp.value : '');
    return;
  }
  if (target.hasAttribute('data-figma-cancel-id')) {
    cancelEditingFigmaUrl(target.getAttribute('data-figma-cancel-id'));
    return;
  }

  const action = target.getAttribute('data-action');
  const id = target.getAttribute('data-id');
  if (action === 'edit-backlog') openBacklogModal(id);
  else if (action === 'move-deploy') moveBacklogToFinished(id, false);
  else if (action === 'delete-backlog') confirmDeleteBacklog(id);
  else if (action === 'store-deploy') window.storeDeployItem?.(id);
  else if (action === 'restore-stored') window.restoreStoredItem?.(id);
  else if (action === 'restore-finished') restoreFinishedToBacklog(id);
  else if (action === 'edit-finished') window.openFinishedModal?.(id);
  else if (action === 'delete-finished') confirmDeleteFinished(id);
  else if (action === 'remove-release') {
    const relItem = releaseItems.find(r => r.id === id);
    openConfirmModal('Hapus Release Item', `Hapus "${relItem?.name || 'item ini'}" dari daftar Release Items?`, 'Hapus', () => window.removeReleaseItem?.(id));
  }

  const adminAct = target.getAttribute('data-admin-action');
  const email = target.getAttribute('data-email');
  if (adminAct === 'approve') window.approveUserWithRole?.(email, target.getAttribute('data-role') || 'dev');
  else if (adminAct === 'reject') {
    openConfirmModal('Tolak / Revoke Akses', `Tolak atau cabut akses dashboard untuk ${email}?`, 'Revoke', () => window.rejectUser?.(email));
  } else if (adminAct === 'relogin') {
    openConfirmModal('Paksa Login Ulang', `Paksa ${email} melakukan login ulang pada akses berikutnya?`, 'Paksa Re-login', () => window.forceUserRelogin?.(email));
  } else if (adminAct === 'resend-email') window.resendApprovalEmail?.(email);

  if (target.getAttribute('data-sprint-action') === 'activate') {
    setActiveSprint(target.getAttribute('data-id'));
  }
  if (target.getAttribute('data-rel-action') === 'default') {
    window.setDefaultNextRelease?.(target.getAttribute('data-id'));
  }
});

document.addEventListener('change', (e) => {
  const target = e.target;
  if (target.hasAttribute('data-select-id')) {
    updateBacklogField(target.getAttribute('data-select-id'), target.getAttribute('data-select-field'), target.value);
  } else if (target.hasAttribute('data-figma-status-id')) {
    updateFigmaStatus(target.getAttribute('data-figma-status-id'), target.value === 'need');
  } else if (target.hasAttribute('data-deploy-select-id')) {
    window.updateFinishedField?.(target.getAttribute('data-deploy-select-id'), target.getAttribute('data-deploy-select-field'), target.value);
  } else if (target.hasAttribute('data-deploy-date-id')) {
    window.updateFinishedField?.(target.getAttribute('data-deploy-date-id'), 'deploymentDate', target.value);
  } else if (target.hasAttribute('data-release-ver-id')) {
    window.updateReleaseItemVersion?.(target.getAttribute('data-release-ver-id'), target.value);
  } else if (target.hasAttribute('data-admin-role-email')) {
    window.changeUserRole?.(target.getAttribute('data-admin-role-email'), target.value);
  } else if (target.hasAttribute('data-sprint-date')) {
    updateSprintDates(target.getAttribute('data-id'), target.getAttribute('data-sprint-date'), target.value);
  } else if (target.hasAttribute('data-rel-target-id')) {
    window.updateReleaseVersionTarget?.(target.getAttribute('data-rel-target-id'), target.value);
  } else if (target.hasAttribute('data-rel-date-id')) {
    window.updateReleaseVersionDate?.(target.getAttribute('data-rel-date-id'), target.value);
  }
});

document.addEventListener('input', (e) => {
  const target = e.target;
  if (target.hasAttribute('data-backlog-note-id')) {
    handleNoteTyping(target.getAttribute('data-backlog-note-id'), target.value);
  } else if (target.hasAttribute('data-release-note-id')) {
    window.handleReleaseNoteTyping?.(target.getAttribute('data-release-note-id'), target.value);
  }
});

document.addEventListener('focusout', (e) => {
  const target = e.target;
  if (target.hasAttribute('data-backlog-note-id')) {
    flushNoteSave(target.getAttribute('data-backlog-note-id'), true);
  } else if (target.hasAttribute('data-release-note-id')) {
    window.flushReleaseNoteSave?.(target.getAttribute('data-release-note-id'), true);
  }
});

document.addEventListener('dragstart', (e) => {
  const card = e.target?.closest?.('[data-kanban-id]');
  if (card) {
    handleKanbanDragStart(e, card.getAttribute('data-kanban-id'));
  }
});

document.addEventListener('dragover', (e) => {
  const col = e.target?.closest?.('[data-kanban-status]');
  if (col) {
    handleKanbanDragOver(e);
  }
});

document.addEventListener('drop', (e) => {
  const col = e.target?.closest?.('[data-kanban-status]');
  if (col) {
    handleKanbanDrop(e, col.getAttribute('data-kanban-status'));
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushAllPendingNotes();
    if (pendingBrandingSave) flushGlobalBrandingSave(true);
  } else if (document.visibilityState === 'visible') {
    updateTodayDateDisplays();
    if (dashboardInitialized) syncReleaseRolloverIfNeeded(ctx);
  }
});

window.addEventListener('pagehide', () => {
  flushAllPendingNotes();
  if (pendingBrandingSave) flushGlobalBrandingSave(true);
});

window.addEventListener('beforeunload', () => {
  flushAllPendingNotes();
  if (pendingBrandingSave) flushGlobalBrandingSave(true);
  try { removeMyPresence(); } catch (e) {}
});

const ctx = {
  get currentUserProfile() { return currentUserProfile; },
  set currentUserProfile(v) { currentUserProfile = v; },
  get backlogItems() { return backlogItems; },
  set backlogItems(v) { backlogItems = v; },
  get deployItems() { return deployItems; },
  set deployItems(v) { deployItems = v; },
  get storedDeployItems() { return storedDeployItems; },
  set storedDeployItems(v) { storedDeployItems = v; },
  get releaseItems() { return releaseItems; },
  set releaseItems(v) { releaseItems = v; },
  get releaseVersions() { return releaseVersions; },
  set releaseVersions(v) { releaseVersions = v; },
  get sprintSchedules() { return sprintSchedules; },
  set sprintSchedules(v) { sprintSchedules = v; },
  get allUsers() { return allUsers; },
  set allUsers(v) { allUsers = v; },
  get liveVisitors() { return liveVisitors; },
  get loginLogs() { return loginLogs; },
  get activityLogs() { return activityLogs; },
  get workspaceSettings() { return workspaceSettings; },
  set workspaceSettings(v) { workspaceSettings = v; },
  get emailNotifSettings() { return emailNotifSettings; },
  set emailNotifSettings(v) { emailNotifSettings = v; },
  get globalSprint() { return globalSprint; },
  set globalSprint(v) { globalSprint = v; },
  get globalRelease() { return globalRelease; },
  set globalRelease(v) { globalRelease = v; },
  get backlogViewMode() { return backlogViewMode; },
  get workloadDisciplineFilter() { return workloadDisciplineFilter; },
  set workloadDisciplineFilter(v) { workloadDisciplineFilter = v; },
  get autoAssignNextRelease() { return autoAssignNextRelease; },
  set autoAssignNextRelease(v) { autoAssignNextRelease = v; },
  get pendingReleaseRerender() { return pendingReleaseRerender; },
  set pendingReleaseRerender(v) { pendingReleaseRerender = v; },
  releaseNoteTimers,
  pendingReleaseNotesDraft,
  lastSavedReleaseNotes,
  isAdmin,
  canEditAllTabs,
  canEditDeployItems,
  getUserRole,
  saveViewState,
  resetLocalBacklogFilters,
  getFilteredBacklog,
  getFilteredBacklogForView,
  getFilteredFinished,
  getActiveSprintObj,
  getDefaultNextReleaseVersion,
  getFrontendPlatforms,
  getDefaultDashboardUrl,
  defaultEmailNotifSettings,
  commitBatchedOps,
  recordActivity,
  logAuthEvent,
  indicateSaving,
  indicateSaved,
  indicateSaveError,
  showToast,
  safeCreateIcons,
  openConfirmModal,
  refreshAllViews,
  updateMyTasksButtonUI,
  renderJiraLink,
  renderStatusBadge,
  clearPendingNotesAndTimers
};

initRosterModule(ctx);
initDataPortabilityModule(ctx);
initAdminModule(ctx);
initDashboardModule(ctx);
initDeployModule(ctx);
initReleasesModule(ctx);

bindGlobalBrandingControls();
updateTodayDateDisplays();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => bootstrapFirebaseAuth());
} else {
  bootstrapFirebaseAuth();
}

export const __test = {
  escapeAttr,
  formatLocalIsoDate,
  commitBatchedOps,
  renderPendingScreen,
  renderDashboard: () => renderDashboard(ctx),
  renderBacklogTable,
  mapAuthError,
  sendApprovalEmailNotification: (targetUser, role, options = {}) => sendApprovalEmailNotification(targetUser, role, options, ctx),
  applyTheme,
  toggleTheme: window.toggleTheme,
  applyNotesColumnPrefs,
  toggleFreezeNotes: window.toggleFreezeNotes,
  toggleWideNotes: window.toggleWideNotes,
  formatDsDateStamp,
  insertDsStampForBacklog: window.insertDsStampForBacklog,
  openNotesModal: window.openNotesModal,
  closeNotesModal: window.closeNotesModal,
  saveNotesModal: window.saveNotesModal,
  normalizeFigmaUrlInput,
  isFigmaNeeded,
  renderFigmaCell,
  updateFigmaStatus: window.updateFigmaStatus,
  saveFigmaUrl: window.saveFigmaUrl,
  openDevPicker: window.openDevPicker,
  openUiDesignerPicker: window.openUiDesignerPicker,
  toggleDevChoice: window.toggleDevChoice,
  updateBacklogField: window.updateBacklogField,
  handleGoogleAuth: window.handleGoogleAuth,
  handleEmailSignIn: window.handleEmailSignIn,
  handleEmailSignUp: window.handleEmailSignUp,
  handleForgotPassword: window.handleForgotPassword,
  switchAuthMode: window.switchAuthMode,
  recheckPendingApprovalStatus: window.recheckPendingApprovalStatus,
  approveUserWithRole: window.approveUserWithRole,
  saveEmailNotificationSettings: window.saveEmailNotificationSettings,
  updateHeaderForUser,
  canEditGlobalBranding,
  buildGlobalBrandingPayload,
  handleLogout: window.handleLogout,
  getBacklogItems: () => backlogItems,
  getDeployItems: () => deployItems,
  setCurrentUserProfile: (p) => { currentUserProfile = p; },
  setDashboardInitialized: (v) => { dashboardInitialized = v; },
  setFilters: (s) => { globalSprint = s; },
  DEV_OPTIONS,
  UI_DESIGNER_OPTIONS,
  applyRosterSettings,
  resetLocalRosterToDefaults,
  populateUiDesignerSelect,
  openRosterSettingsModal: window.openRosterSettingsModal,
  closeRosterSettingsModal: window.closeRosterSettingsModal,
  addRosterMember: window.addRosterMember,
  removeRosterMember: window.removeRosterMember,
  saveRosterSettings: window.saveRosterSettings,
  buildWorkspaceBackupObject: () => buildWorkspaceBackupObject(ctx),
  parseWorkspaceBackupJson,
  openWorkspaceBackupModal: window.openWorkspaceBackupModal,
  closeWorkspaceBackupModal: window.closeWorkspaceBackupModal,
  handleBackupJsonFileSelect: window.handleBackupJsonFileSelect,
  executeWorkspaceBackupRestore: window.executeWorkspaceBackupRestore,
  parseCsvText,
  mapCsvRowsToBacklogItems,
  openImportCsvModal: window.openImportCsvModal,
  closeImportCsvModal: window.closeImportCsvModal,
  handleImportCsvFileSelect: window.handleImportCsvFileSelect,
  executeImportCsv: window.executeImportCsv,
  updateBrowserTabTitle,
  BASE_DOCUMENT_TITLE,
  updateAdminBadgesAndLists: window.updateAdminBadgesAndLists,
  setAllUsers: (u) => { allUsers = u; },
  getAllUsers: () => allUsers,
  setSprintSchedules: (s) => { sprintSchedules = s; },
  setReleaseVersions: (r) => { releaseVersions = r; },
  setBacklogItems: (b) => { backlogItems = b; },
  setDeployItems: (d) => { deployItems = d; },
  setReleaseItems: (r) => { releaseItems = r; },
  setStoredDeployItems: (s) => { storedDeployItems = s; },
  getTodayWibIsoDate,
  diffDaysIso,
  incrementReleaseVersion,
  formatMonthYearFromIso,
  resolveActiveReleaseSchedule,
  sanitizeReleaseVersionDoc,
  getActiveReleaseSchedule: (todayIso) => getActiveReleaseSchedule(ctx, todayIso),
  syncReleaseRolloverIfNeeded: (todayIso) => syncReleaseRolloverIfNeeded(ctx, todayIso),
  updateActiveReleaseDate: window.updateActiveReleaseDate,
  updateReleaseVersionDate: window.updateReleaseVersionDate,
  showAllReleaseVersions: window.showAllReleaseVersions,
  renderReleaseItemsView: () => renderReleaseItemsView(ctx),
  getFilteredReleaseItems: () => getFilteredReleaseItems(ctx),
  getDefaultNextReleaseVersion,
  resetReleaseRolloverGuard,
  extractJiraDisplayKey,
  normalizeJiraUrlInput,
  getJiraUrl,
  renderJiraLink,
  renderBacklogKanban,
  renderFinishedTable: () => renderFinishedTable(ctx),
  renderStoredItemsModal: () => renderStoredItemsModal(ctx),
  renderRecentActivity: () => renderRecentActivity(ctx),
  renderCarryOverPreview: window.renderCarryOverPreview,
  openStandupModal: window.openStandupModal,
  copyStandupSummary: window.copyStandupSummary,
  setActivityLogs: (l) => { activityLogs = l; },
  formatTodayWibIndo,
  updateTodayDateDisplays,
  canEditBacklogField,
  hasFrontendWork,
  csvEscape,
  validatePasswordStrength,
  SESSION_DURATION_MS,
  resendVerificationEmail: window.resendVerificationEmail,
  recheckEmailVerification: window.recheckEmailVerification,
  updateSignUpPasswordStrength: window.updateSignUpPasswordStrength,
  rejectUser: window.rejectUser,
  changeUserRole: window.changeUserRole,
  resetVerifyCooldown: () => { lastVerificationEmailSentAt = 0; }
};
