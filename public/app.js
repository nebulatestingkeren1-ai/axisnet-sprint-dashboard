import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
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
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

// =========================================================================
// 1. FIREBASE CONFIG & CONSTANTS
// =========================================================================
const MANUAL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBmOqAnBS05VHx1NslW_C4o6M8jtG7Y3vM",
  authDomain: "axisnet-sprint-dashboard.firebaseapp.com",
  projectId: "axisnet-sprint-dashboard",
  storageBucket: "axisnet-sprint-dashboard.firebasestorage.app",
  messagingSenderId: "848742425254",
  appId: "1:848742425254:web:aee647833bf9d510a5ca67",
  measurementId: "G-X85M72MPXN"
};

const APP_NAMESPACE = 'axisnet-dashboard';
const SESSION_KEY = 'axisnet_dashboard_session_v2';
const VIEW_STATE_KEY = 'axisnet_dashboard_view_state_v1';
const SESSION_DURATION_MS = 60 * 24 * 60 * 60 * 1000; // 60 days
const EMPTY_AVATAR_SRC = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

let app = null;
let auth = null;
let db = null;
let firebaseUser = null;

try {
  app = initializeApp(MANUAL_FIREBASE_CONFIG);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch (cacheErr) {
    db = getFirestore(app);
  }
} catch (initErr) {
  console.error('Firebase init error:', initErr);
}

const colRef = (name) => collection(db, 'artifacts', APP_NAMESPACE, 'public', 'data', name);
const docRef = (name, id) => doc(db, 'artifacts', APP_NAMESPACE, 'public', 'data', name, id);

// =========================================================================
// 2. DEVELOPER ROSTER, UI DESIGNERS & INITIAL SEED DATA
// =========================================================================
const DEV_OPTIONS = {
  androDev: { label: 'Android Developers', choices: ['Ilham', 'Taufik', 'Rofy'] },
  iosDev: { label: 'iOS Developers', choices: ['Marcel', 'Endang'] },
  beDev: { label: 'Backend (BE) Developers', choices: ['Hari', 'Riyad', 'Kiki', 'Adiv', 'Fahmi'] },
  qaDev: { label: 'QA Engineers', choices: ['Faiz', 'Syifa', 'Dewi', 'Robby', 'Aurell'] }
};

const UI_DESIGNER_OPTIONS = ['Bimbim', 'Insaan', 'N/A'];

const INITIAL_SPRINTS = [
  { id: 'Sprint 119', name: 'Sprint 119', startDate: '2026-12-07', endDate: '2026-12-18', isActive: true },
  { id: 'Sprint 118', name: 'Sprint 118', startDate: '2026-11-23', endDate: '2026-12-04', isActive: false },
  { id: 'Sprint 117', name: 'Sprint 117', startDate: '2026-11-09', endDate: '2026-11-20', isActive: false },
  { id: 'Sprint 116', name: 'Sprint 116', startDate: '2026-10-26', endDate: '2026-11-06', isActive: false },
  { id: 'Sprint 115', name: 'Sprint 115', startDate: '2026-10-12', endDate: '2026-10-23', isActive: false },
  { id: 'Sprint 114', name: 'Sprint 114', startDate: '2026-09-28', endDate: '2026-10-09', isActive: false }
];

const INITIAL_RELEASE_VERSIONS = [
  { id: 'v.11.4', version: 'v.11.4', targetMonth: 'January 2027', isNextRelease: true },
  { id: 'v.11.3', version: 'v.11.3', targetMonth: 'December 2026', isNextRelease: false },
  { id: 'v.11.2', version: 'v.11.2', targetMonth: 'November 2026', isNextRelease: false },
  { id: 'v.11.1', version: 'v.11.1', targetMonth: 'October 2026', isNextRelease: false }
];

const INITIAL_BACKLOG = [
  {
    id: 'b1', order: 1,
    name: '[BE] Implementation alifetime CLM to benefit seru and contextual information',
    sprint: 'Sprint 116', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-52692', figma: false, category: 'Bugfix',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari', 'Adiv'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Dewi', 'Syifa'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: 'nunggu new clm nya naik'
  },
  {
    id: 'b2', order: 2,
    name: 'Revamp Lifestyle Page - Restructuring Category',
    sprint: 'Sprint 118', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54271', figma: true, category: 'New Feature',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'Hold', notes: 'Waiting email konfirmasi dari mas eka'
  },
  {
    id: 'b3', order: 3,
    name: 'IOU Data Loan - Phase 2',
    sprint: 'Sprint 118', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-52540', figma: true, category: 'New Feature',
    androPts: 8, androDev: ['Taufik'], androStatus: 'Done',
    iosPts: 8, iosDev: ['Endang'], iosStatus: 'Done',
    bePts: 8, beDev: ['Riyad', 'Kiki'], beStatus: 'Done',
    qaPts: 5, qaDev: ['Dewi', 'Robby'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b4', order: 4,
    name: '[BE] Implementation new goutils (Security Update HMAC Handshake Time Zone to UTC 0 to Services Axisnet, unmask request body, fixing firebase monitoring, improvement performance goutil)',
    sprint: 'Sprint 118', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-52691', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Fahmi'], beStatus: 'In Progress',
    qaPts: 0, qaDev: [], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: 'Phase 2 PIC Fahmi\n- new-access (Done)\n- digital-voucher (Done)\n- flashwar (Done)\n- user (in progress)'
  },
  {
    id: 'b5', order: 5,
    name: '[BE] Fixing SonarQube (Phase 1)',
    sprint: 'Sprint 114', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-51611', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari', 'Riyad', 'Kiki', 'Adiv'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Dewi'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: 'TLS phase 1:\n1. pl-iou -> bss done\n2. balance -> done\n3. new-quota -> done\n4. profile -> done'
  },
  {
    id: 'b6', order: 6,
    name: '[BE] Fixing SonarQube (Phase 2)',
    sprint: 'Sprint 114', release: 'v.11.3', uiDesigner: 'N/A', jiraKey: 'NSA-51611', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari', 'Riyad', 'Kiki'], beStatus: 'In Progress',
    qaPts: 0, qaDev: ['Dewi'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: 'Phase 2:\n1. Flash War (done)\n2. user (done)\n3. New Access (In Progress)\n4. Digital Voucher (done)'
  },
  {
    id: 'b7', order: 7,
    name: 'Support DXP TNPS',
    sprint: 'Sprint 118', release: '', uiDesigner: 'N/A', jiraKey: '', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: ['Ilham'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Marcel'], iosStatus: 'In Progress',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b8', order: 8,
    name: 'Improvement Chips in Hanya Untukmu Homepage (iOS)',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54676', figma: false, category: 'New Feature',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: ['Endang'], iosStatus: 'To Do',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'To Do', notes: 'Regression Release'
  },
  {
    id: 'b9', order: 9,
    name: 'Add Surprize Widget & Contextual Info',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54672', figma: false, category: 'New Feature',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Adiv'], beStatus: 'In Progress',
    qaPts: 0, qaDev: ['Robby'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: 'Waiting design dari bim - 29/30 Oct'
  },
  {
    id: 'b10', order: 10,
    name: 'Improvement Capability Redirection Widget (Gemini Widget Enhancement)',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Insaan', jiraKey: 'NSA-54702', figma: false, category: 'Improvement',
    androPts: 0, androDev: ['Taufik'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Endang'], iosStatus: 'Selftest',
    bePts: 0, beDev: ['Adiv'], beStatus: 'In Progress',
    qaPts: 0, qaDev: ['Faiz', 'Aurell'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b11', order: 11,
    name: 'Update SDK & Logic Mini Games',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54708', figma: false, category: 'Improvement',
    androPts: 0, androDev: ['Rofy'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Marcel'], iosStatus: 'In Progress',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: ['Syifa'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b12', order: 12,
    name: 'Suka Suka Add On Improvement',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54705', figma: true, category: 'New Feature',
    androPts: 0, androDev: ['Ilham'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Marcel'], iosStatus: 'To Do',
    bePts: 0, beDev: ['Hari'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Dewi'], qaStatus: 'Waiting',
    overallStatus: 'To Do', notes: ''
  },
  {
    id: 'b13', order: 13,
    name: '[BE] Catur Dayung BSS',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54709', figma: false, category: 'Uncategorized',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Riyad'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Faiz', 'Syifa', 'Dewi', 'Robby', 'Aurell'], qaStatus: 'To Do',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b14', order: 14,
    name: 'Improvement Transfer Kuota',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54712', figma: false, category: 'Uncategorized',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Riyad'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Aurell'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b15', order: 15,
    name: 'Optimize Api Inqury for Gifting mccm',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54714', figma: false, category: 'Uncategorized',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Faiz'], qaStatus: 'To Do',
    overallStatus: 'In Progress', notes: ''
  }
];

const INITIAL_FINISHED = [
  { id: 'f1', order: 1, name: 'Disney+ Multiple Purchase Error Message', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-53872', deploymentStatus: 'Waiting', deploymentDate: '2026-11-05', pentestStatus: 'Done' },
  { id: 'f2', order: 2, name: 'Security Update HMAC Handshake Time Zone to UTC 0', sprint: 'Sprint 114', release: 'v.11.2', jiraKey: 'NSA-51314', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Done' },
  { id: 'f3', order: 3, name: 'Integration iwhalecloud DXP SDK', sprint: 'Sprint 112', release: 'v.11.2', jiraKey: 'NSA-49808', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f4', order: 4, name: 'Migrasi Loyalty CLM', sprint: 'Sprint 114', release: 'v.11.2', jiraKey: 'NSA-51707', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f5', order: 5, name: '[BE] IOU Pulsa - New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52340', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f6', order: 6, name: '[BE] Campaign - New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52341', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f7', order: 7, name: '[BE] BYOP - New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52339', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f8', order: 8, name: 'Inbox Notification – New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52342', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f9', order: 9, name: '[BE] IOU Data - New CLM - Phase 1', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-53885', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f10', order: 10, name: 'PDS Cloud Storage Free Plan', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-53871', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f11', order: 11, name: 'Implement trigger for update version', sprint: 'Sprint 118', release: 'v.11.2', jiraKey: 'NSA-54294', deploymentStatus: 'Done', deploymentDate: '2026-10-27', pentestStatus: 'Done' },
  { id: 'f12', order: 12, name: 'Add Configurable ON/OFF SDK Init', sprint: 'Sprint 117', release: 'v.11.1', jiraKey: 'NSA-54090', deploymentStatus: 'Regression Release', deploymentDate: '2026-10-29', pentestStatus: 'No Need' },
  { id: 'f13', order: 13, name: '[BE] Implementation new goutils (HMAC UTC 0 & performance)', sprint: 'Sprint 118', release: 'v.11.2', jiraKey: 'NSA-52691', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Waiting' },
  { id: 'f14', order: 14, name: '[AXISNET] Deep Link Enhancement', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-52562', deploymentStatus: 'Regression Release', deploymentDate: '2026-11-17', pentestStatus: 'No Need' },
  { id: 'f15', order: 15, name: 'Alifetime Landing Page (Profile)', sprint: 'Sprint 115', release: 'v.11.2', jiraKey: 'NSA-51015', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Waiting' }
];

// =========================================================================
// 3. APPLICATION STATE & CORE HELPERS
// =========================================================================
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

let backlogItems = JSON.parse(JSON.stringify(INITIAL_BACKLOG));
let deployItems = JSON.parse(JSON.stringify(INITIAL_FINISHED));
let storedDeployItems = [];
let releaseItems = [];
let releaseVersions = JSON.parse(JSON.stringify(INITIAL_RELEASE_VERSIONS));
let sprintSchedules = JSON.parse(JSON.stringify(INITIAL_SPRINTS));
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
let categoryChartInstance = null;
let statusChartInstance = null;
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

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function formatLocalIsoDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

function getNextOrder(items) {
  return Math.max(0, ...items.map(i => Number(i.order) || 0)) + 1;
}

function isBlockerItem(item) {
  if (!item) return false;
  return item.overallStatus === 'Hold' || Boolean(item.notes && /waiting|nunggu|blocker|hold/i.test(item.notes));
}

function sanitizeDocId(raw) {
  return String(raw || '').trim().replace(/[\/#?[\]]+/g, '_').slice(0, 120) || `doc_${Date.now()}`;
}

function sanitizeHttpUrl(url) {
  const val = String(url || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  return '';
}

function compareNaturalDesc(a, b) {
  return String(b || '').localeCompare(String(a || ''), undefined, { numeric: true, sensitivity: 'base' });
}

function withTimeout(promise, ms, timeoutMessage = 'Request timed out.') {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(timeoutMessage)), ms))
  ]);
}

function getDeviceInfo() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Safari';
  if (/Mac/i.test(ua)) return 'macOS Browser';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  if (/Linux/i.test(ua)) return 'Linux Browser';
  return 'Web Browser';
}

function getInitials(name) {
  const clean = String(name || 'U').trim();
  if (!clean) return 'U';
  const parts = clean.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function formatDateShort(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatSprintDateIndo(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getRemainingDays(expiresAt) {
  if (!expiresAt) return 0;
  const diff = expiresAt - Date.now();
  return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

// Role & Permission Guards (Admin / AO / Dev)
function normalizeRole(role) {
  const r = String(role || 'dev').toLowerCase().trim();
  if (r === 'admin' || r === 'ao' || r === 'dev') return r;
  return 'dev';
}

function getUserRole() {
  return normalizeRole(currentUserProfile?.role || 'dev');
}

function getRoleLabel(role) {
  const r = normalizeRole(role);
  if (r === 'admin') return 'Admin (PM)';
  if (r === 'ao') return 'AO';
  return 'Dev';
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
  const r = getUserRole();
  if (r === 'admin' || r === 'ao') return true;
  if (r === 'dev') {
    const devEditable = [
      'category',
      'androDev', 'iosDev', 'beDev', 'qaDev',
      'androPts', 'iosPts', 'bePts', 'qaPts',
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
    (Number(item.androPts) > 0) ||
    (item.androStatus && item.androStatus !== 'N/A');
  const hasIos = (Array.isArray(item.iosDev) && item.iosDev.length > 0) ||
    (Number(item.iosPts) > 0) ||
    (item.iosStatus && item.iosStatus !== 'N/A');
  return Boolean(hasAndro || hasIos);
}

function getFrontendPlatforms(item) {
  const plats = [];
  if (!item) return plats;
  const hasAndro = (Array.isArray(item.androDev) && item.androDev.length > 0) ||
    (Number(item.androPts) > 0) ||
    (item.androStatus && item.androStatus !== 'N/A');
  const hasIos = (Array.isArray(item.iosDev) && item.iosDev.length > 0) ||
    (Number(item.iosPts) > 0) ||
    (item.iosStatus && item.iosStatus !== 'N/A');
  if (hasAndro) plats.push('Android');
  if (hasIos) plats.push('iOS');
  return plats;
}

function getDefaultNextReleaseVersion() {
  const list = releaseVersions.length > 0 ? releaseVersions : INITIAL_RELEASE_VERSIONS;
  const next = list.find(r => r.isNextRelease) || list[0];
  return next ? next.version : 'v.11.4';
}

// Clickable JIRA & Figma Link Helpers
function getJiraUrl(jiraKey) {
  const key = String(jiraKey || '').trim();
  if (!key) return '';
  const directUrl = sanitizeHttpUrl(key);
  if (directUrl) return directUrl;
  let base = sanitizeHttpUrl(workspaceSettings.jiraBaseUrl) || 'https://jira.xl.co.id/browse/';
  if (!base.endsWith('/')) base += '/';
  return `${base}${encodeURIComponent(key)}`;
}

function renderJiraLink(jiraKey, extraClass = '') {
  const key = String(jiraKey || '').trim();
  if (!key) return '<span class="text-slate-500 dark:text-slate-400">—</span>';
  const url = getJiraUrl(key);
  return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-axis-50 dark:bg-axis-950/60 hover:bg-axis-100 dark:hover:bg-axis-900/70 text-axis-700 dark:text-axis-300 font-mono text-xs font-bold underline decoration-axis-400/60 hover:decoration-axis-600 transition ${extraClass}" title="Buka ${escapeAttr(key)} di JIRA">
    <span>${escapeHtml(key)}</span>
    <i data-lucide="external-link" class="w-2.5 h-2.5 opacity-75"></i>
  </a>`;
}

function normalizeFigmaUrlInput(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(val) && /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[\/?#].*)?$/i.test(val)) {
    return sanitizeHttpUrl(`https://${val}`);
  }
  return sanitizeHttpUrl(val);
}

function isFigmaNeeded(item) {
  return Boolean(item?.figma) || Boolean(sanitizeHttpUrl(item?.figmaUrl));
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
      targetKey: targetKey || '',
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
  ['loading', 'auth', 'pending', 'app'].forEach(n => {
    const el = document.getElementById(`screen-${n}`);
    if (el) el.classList.toggle('hidden', n !== name);
  });
  if (name !== 'app') {
    window.closeUiStudioPopover?.();
    window.closeBrandDoodlePopover?.();
    document.getElementById('uiStudioBtn')?.classList.add('hidden');
    document.getElementById('brandDoodleProfileBtn')?.classList.add('hidden');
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
      showAuthAlert('Sesi login kamu sudah habis (batas 2 bulan / 60 hari). Silakan login kembali dengan Email & Password atau Akun Google (Gmail).');
      showScreen('auth');
      return;
    }

    firebaseUser = activeUser;
    const activeProvider = detectedProvider || saved?.authProvider || 'google';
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
  if (password.length < 6) {
    showAuthError('Password minimal 6 karakter.');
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
  if (presenceInterval) { clearInterval(presenceInterval); presenceInterval = null; }
  if (presenceRefreshInterval) { clearInterval(presenceRefreshInterval); presenceRefreshInterval = null; }
  if (syncSavedTimeout) { clearTimeout(syncSavedTimeout); syncSavedTimeout = null; }

  Object.keys(noteTimers).forEach(k => { clearTimeout(noteTimers[k]); delete noteTimers[k]; });
  Object.keys(releaseNoteTimers).forEach(k => { clearTimeout(releaseNoteTimers[k]); delete releaseNoteTimers[k]; });
  Object.keys(pendingNotesDraft).forEach(k => delete pendingNotesDraft[k]);
  Object.keys(pendingReleaseNotesDraft).forEach(k => delete pendingReleaseNotesDraft[k]);
  Object.keys(lastSavedNotes).forEach(k => delete lastSavedNotes[k]);
  Object.keys(lastSavedReleaseNotes).forEach(k => delete lastSavedReleaseNotes[k]);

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
  document.getElementById('uiStudioBtn')?.classList.add('hidden');
  document.getElementById('brandDoodleProfileBtn')?.classList.add('hidden');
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
    updateAdminBadgesAndLists();
  }, (err) => console.error('Users listener error:', err));

  if (unsubLogs) unsubLogs();
  unsubLogs = onSnapshot(query(colRef('login_logs'), orderBy('timestamp', 'desc'), limit(200)), (snap) => {
    loginLogs = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (activeTab === 'accounts') renderLoginLogs();
  }, (err) => console.error('Logs listener error:', err));

  if (unsubEmailSettings) unsubEmailSettings();
  unsubEmailSettings = onSnapshot(docRef('admin_settings', 'email_notifications'), (snap) => {
    emailNotifSettings = snap.exists()
      ? { ...defaultEmailNotifSettings(), ...snap.data() }
      : defaultEmailNotifSettings();
    renderEmailNotifSettingsForm();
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
      renderStoredItemsModal();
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
    renderReleaseItemsView();
  }, (err) => console.error('Release items listener error:', err));

  if (unsubReleaseVersions) unsubReleaseVersions();
  unsubReleaseVersions = onSnapshot(colRef('release_versions'), (snap) => {
    releasesLoaded = true;
    releaseVersions = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => compareNaturalDesc(a.version, b.version));
    updateNextReleaseBanner();
    populateGlobalFilters();
    renderReleaseItemsView();
    renderReleaseVersionModalList();
    if (activeTab === 'dashboard') renderReleaseReadiness(getFilteredFinished());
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
    if (activeTab === 'dashboard') renderRecentActivity();
  }, (err) => console.error('Activity logs listener error:', err));

  if (unsubSettings) unsubSettings();
  unsubSettings = onSnapshot(docRef('settings', 'workspace'), (snap) => {
    if (snap.exists()) {
      workspaceSettings = { ...workspaceSettings, ...snap.data() };
      refreshAllViews();
    }
  }, (err) => console.error('Settings listener error:', err));
}

async function enterDashboard() {
  showScreen('app');
  updateHeaderForUser();

  if (!dashboardInitialized) {
    dashboardInitialized = true;
    await seedIfEmpty();
    startRealtimeListeners();
    startPresenceHeartbeat();
  }

  updateMyTasksButtonUI();
  setBacklogViewMode(backlogViewMode);
  refreshAllViews();
  if (isAdmin()) updateAdminBadgesAndLists();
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
  const uiStudioBtn = document.getElementById('uiStudioBtn');
  const brandDoodleProfileBtn = document.getElementById('brandDoodleProfileBtn');
  const canBrandAdmin = canEditGlobalBranding();
  if (adminBtn) adminBtn.classList.toggle('hidden', !isAdmin());
  if (adminTabBtn) adminTabBtn.classList.toggle('hidden', !isAdmin());
  if (resetBtn) resetBtn.classList.toggle('hidden', !isAdmin());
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
  const addFinishedBtn = document.getElementById('addFinishedBtn');
  const sprintSettingsBtn = document.getElementById('openSprintSettingsBtn');
  const carryOverBtn = document.getElementById('openCarryOverBtn');
  const jiraSettingsBtn = document.getElementById('openJiraSettingsBtn');
  const manageRelBtn = document.getElementById('manageReleaseVersionsBtn');
  const autoAssignWrap = document.getElementById('releaseAutoAssignWrapper');
  if (addBacklogBtn) addBacklogBtn.classList.toggle('hidden', !canEditAllTabs());
  if (addFinishedBtn) addFinishedBtn.classList.toggle('hidden', !canEditDeployItems());
  if (sprintSettingsBtn) sprintSettingsBtn.classList.toggle('hidden', !canManageSprints());
  if (carryOverBtn) carryOverBtn.classList.toggle('hidden', !canManageSprints());
  if (jiraSettingsBtn) jiraSettingsBtn.classList.toggle('hidden', !canEditAllTabs());
  if (manageRelBtn) manageRelBtn.classList.toggle('hidden', !canEditAllTabs());
  if (autoAssignWrap) autoAssignWrap.classList.toggle('hidden', !canEditAllTabs());
}

function refreshAllViews() {
  populateGlobalFilters();
  populateBacklogPicFilter();
  updateTabBadges();
  updateNextReleaseBanner();
  renderSprintBanner();
  if (activeTab === 'dashboard') {
    renderDashboard();
  }
  renderBacklogTable();
  renderFinishedTable();
  renderReleaseItemsView();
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
// 7. ACCOUNT MANAGEMENT (ADMIN ONLY)
// =========================================================================
window.switchAdminTab = function(tab) {
  const active = tab === 'logs' ? 'logs' : (tab === 'email' ? 'email' : 'users');
  const uTab = document.getElementById('adminTabUsers');
  const lTab = document.getElementById('adminTabLogs');
  const eTab = document.getElementById('adminTabEmail');
  const uBtn = document.getElementById('adminTabBtnUsers');
  const lBtn = document.getElementById('adminTabBtnLogs');
  const eBtn = document.getElementById('adminTabBtnEmail');

  if (uTab) uTab.classList.toggle('hidden', active !== 'users');
  if (lTab) lTab.classList.toggle('hidden', active !== 'logs');
  if (eTab) eTab.classList.toggle('hidden', active !== 'email');

  const activeCls = 'px-3.5 py-2 rounded-lg text-xs font-bold bg-white text-axis-800 shadow-sm cursor-pointer transition flex items-center gap-1.5';
  const inactiveCls = 'px-3.5 py-2 rounded-lg text-xs font-bold text-white/85 hover:text-white cursor-pointer transition flex items-center gap-1.5';
  if (uBtn) uBtn.className = active === 'users' ? activeCls : inactiveCls;
  if (lBtn) lBtn.className = active === 'logs' ? activeCls : inactiveCls;
  if (eBtn) eBtn.className = active === 'email' ? activeCls : inactiveCls;

  if (active === 'logs') renderLoginLogs();
  if (active === 'email') renderEmailNotifSettingsForm();
  safeCreateIcons();
};

window.updateAdminBadgesAndLists = function() {
  const pendingUsers = allUsers.filter(u => u.status === 'pending');
  const approvedUsers = allUsers.filter(u => u.status === 'approved');
  const rejectedUsers = allUsers.filter(u => u.status === 'rejected');
  const aoCount = approvedUsers.filter(u => normalizeRole(u.role) === 'ao').length;
  const devCount = approvedUsers.filter(u => normalizeRole(u.role) === 'dev').length;

  const badge = document.getElementById('adminPendingBadge');
  const tabBadge = document.getElementById('tab-accounts-pending-badge');
  const pendLabel = document.getElementById('adminPendingCountLabel');
  const appLabel = document.getElementById('adminApprovedCountLabel');
  const statPend = document.getElementById('statPendingUsers');
  const statApp = document.getElementById('statApprovedUsers');
  const statAo = document.getElementById('statAoUsers');
  const statDev = document.getElementById('statDevUsers');

  if (badge) {
    badge.textContent = pendingUsers.length;
    badge.classList.toggle('hidden', pendingUsers.length === 0 || !isAdmin());
  }
  if (tabBadge) {
    tabBadge.textContent = pendingUsers.length;
    tabBadge.classList.toggle('hidden', pendingUsers.length === 0 || !isAdmin());
  }
  if (pendLabel) pendLabel.textContent = pendingUsers.length;
  if (appLabel) appLabel.textContent = approvedUsers.length;
  if (statPend) statPend.textContent = pendingUsers.length;
  if (statApp) statApp.textContent = approvedUsers.length;
  if (statAo) statAo.textContent = aoCount;
  if (statDev) statDev.textContent = devCount;

  const pendingListEl = document.getElementById('adminPendingList');
  if (pendingListEl) {
    if (pendingUsers.length === 0) {
      pendingListEl.innerHTML = `<div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 text-center">Tidak ada pendaftaran akun baru yang menunggu approval.</div>`;
    } else {
      pendingListEl.innerHTML = pendingUsers.map(u => {
        const safePhoto = sanitizeHttpUrl(u.photoURL);
        const labelName = u.displayName || u.email.split('@')[0];
        return `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60">
          <div class="flex items-center gap-3">
            ${safePhoto ? `<img src="${escapeAttr(safePhoto)}" alt="${escapeAttr(labelName)}" loading="lazy" referrerpolicy="no-referrer" class="w-9 h-9 rounded-xl object-cover shrink-0" />` : ''}
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold text-slate-900 dark:text-white">${escapeHtml(labelName)}</span>
                ${getProviderBadgeHtml(u.authProvider, true)}
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">Default: Dev</span>
              </div>
              <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">${escapeHtml(u.email)}</div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="dev" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 hover:bg-teal-800 text-white cursor-pointer transition">✓ Approve as Dev</button>
            <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="ao" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white cursor-pointer transition">Assign AO</button>
            <button data-admin-action="reject" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-100 hover:bg-rose-200 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 cursor-pointer transition">Reject</button>
          </div>
        </div>`;
      }).join('');
    }
  }

  const searchTerm = (document.getElementById('accountSearchInput')?.value || '').toLowerCase().trim();
  const roleFilter = document.getElementById('accountRoleFilter')?.value || 'ALL';
  const filteredApproved = approvedUsers.filter(u => {
    const uRole = normalizeRole(u.role);
    if (roleFilter !== 'ALL' && uRole !== roleFilter) return false;
    if (searchTerm && !u.email.toLowerCase().includes(searchTerm) && !(u.displayName || '').toLowerCase().includes(searchTerm)) return false;
    return true;
  });

  const approvedListEl = document.getElementById('adminApprovedList');
  if (approvedListEl) {
    if (filteredApproved.length === 0) {
      approvedListEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-500 dark:text-slate-400">Tidak ada akun yang cocok dengan filter.</div>`;
    } else {
      approvedListEl.innerHTML = filteredApproved.map(u => {
        const isSelf = u.email === currentUserProfile?.email;
        const uRole = normalizeRole(u.role);
        const remDays = u.sessionExpiresAt ? getRemainingDays(u.sessionExpiresAt) : null;
        const safePhoto = sanitizeHttpUrl(u.photoURL);
        const labelName = u.displayName || u.email.split('@')[0];
        const roleBadgeStyle = uRole === 'admin'
          ? 'bg-axis-100 text-axis-800 dark:bg-axis-950/70 dark:text-axis-300 border-axis-200 dark:border-axis-800'
          : uRole === 'ao'
          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800'
          : 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 border-teal-200 dark:border-teal-800';
        const emailBadge = u.approvalEmailStatus === 'sent'
          ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" title="${u.approvalEmailSentAt ? `Terkirim ${formatDateShort(u.approvalEmailSentAt)}` : 'Notifikasi terkirim'}">✉️ Notif Terkirim</span>`
          : u.approvalEmailStatus === 'failed'
          ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" title="${escapeAttr(u.approvalEmailError || 'Gagal mengirim email notifikasi')}">⚠️ Notif Gagal</span>`
          : '';
        return `
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
            <div class="flex items-center gap-3">
              ${safePhoto ? `<img src="${escapeAttr(safePhoto)}" alt="${escapeAttr(labelName)}" loading="lazy" referrerpolicy="no-referrer" class="w-9 h-9 rounded-xl object-cover shrink-0" />` : ''}
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">${escapeHtml(labelName)}</span>
                  ${isSelf ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-axis-600 text-white">You</span>' : ''}
                  ${getProviderBadgeHtml(u.authProvider, false)}
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold border ${roleBadgeStyle}">${getRoleLabel(uRole)}</span>
                  ${emailBadge}
                </div>
                <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">${escapeHtml(u.email)}</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Last login: <span class="font-medium text-slate-700 dark:text-slate-300">${formatDateShort(u.lastLoginAt)}</span>
                  ${remDays !== null ? ` • Sesi tersisa: <span class="font-mono font-semibold text-emerald-700 dark:text-emerald-400">${remDays} hari</span>` : ''}
                </div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5">
                <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Role:</span>
                <select data-admin-role-email="${escapeAttr(u.email)}" aria-label="Role untuk ${escapeAttr(labelName)}" ${isSelf ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 cursor-pointer disabled:opacity-60">
                  <option value="dev" ${uRole === 'dev' ? 'selected' : ''}>Dev (Category, Dev, Pt, Notes)</option>
                  <option value="ao" ${uRole === 'ao' ? 'selected' : ''}>AO (Edit Sprint Backlog &amp; All Tabs)</option>
                  <option value="admin" ${uRole === 'admin' ? 'selected' : ''}>Admin (PM)</option>
                </select>
              </div>
              ${!isSelf ? `
                <button data-admin-action="resend-email" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-axis-50 hover:bg-axis-100 text-axis-700 dark:bg-axis-950/50 dark:text-axis-300 border border-axis-200 dark:border-axis-800 cursor-pointer" title="Kirim / kirim ulang notifikasi email persetujuan">Kirim Notif</button>
                <button data-admin-action="relogin" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 cursor-pointer" title="Paksa login ulang">Force Re-login</button>
                <button data-admin-action="reject" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 cursor-pointer">Revoke</button>
              ` : ''}
            </div>
          </div>`;
      }).join('');
    }
  }

  const rejectedSection = document.getElementById('adminRejectedSection');
  const rejectedCountLabel = document.getElementById('adminRejectedCountLabel');
  const rejectedListEl = document.getElementById('adminRejectedList');
  if (rejectedSection) rejectedSection.classList.toggle('hidden', rejectedUsers.length === 0);
  if (rejectedCountLabel) rejectedCountLabel.textContent = rejectedUsers.length;
  if (rejectedListEl && rejectedUsers.length > 0) {
    rejectedListEl.innerHTML = rejectedUsers.map(u => {
      const labelName = u.displayName || u.email.split('@')[0];
      return `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">${escapeHtml(labelName)}</span>
              ${getProviderBadgeHtml(u.authProvider, false)}
            </div>
            <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(u.email)}</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="dev" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer transition">Re-approve as Dev</button>
            <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="ao" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer transition">Assign AO</button>
          </div>
        </div>`;
    }).join('');
  }
  safeCreateIcons();
};

window.toggleEmailNotifModeFields = function() {
  const mode = document.getElementById('emailNotifMode')?.value || 'emailjs';
  const ejsWrap = document.getElementById('emailjsConfigFields');
  const whWrap = document.getElementById('webhookConfigFields');
  if (ejsWrap) ejsWrap.classList.toggle('hidden', mode !== 'emailjs');
  if (whWrap) whWrap.classList.toggle('hidden', mode !== 'webhook');
};

function renderEmailNotifStatusBanner(cfg) {
  const banner = document.getElementById('emailNotifStatusBanner');
  if (!banner) return;
  const active = Boolean(cfg?.enabled && cfg?.mode && cfg.mode !== 'disabled');
  if (active) {
    const modeName = cfg.mode === 'emailjs' ? 'EmailJS API' : 'HTTPS Webhook (Power Automate / Google Apps Script)';
    banner.className = 'p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/30 flex items-start gap-3';
    banner.innerHTML = `
      <i data-lucide="circle-check" class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"></i>
      <div>
        <div class="font-bold text-emerald-900 dark:text-emerald-200">Notifikasi Email Otomatis Aktif (${escapeHtml(modeName)})</div>
        <p class="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5 leading-relaxed">Setiap user baru yang disetujui Admin otomatis dikirimi email pemberitahuan ke alamat login mereka.</p>
      </div>`;
  } else {
    banner.className = 'p-4 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 flex items-start gap-3';
    banner.innerHTML = `
      <i data-lucide="info" class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"></i>
      <div>
        <div class="font-bold text-amber-900 dark:text-amber-200">Notifikasi Email Otomatis Belum Aktif</div>
        <p class="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5 leading-relaxed">Pilih mode <strong>EmailJS</strong> (gratis 200 email/bln) atau <strong>Webhook</strong> (Microsoft Power Automate / Google Apps Script) di bawah agar user menerima email saat disetujui Admin.</p>
      </div>`;
  }
  safeCreateIcons();
}

function renderEmailNotifSettingsForm() {
  const cfg = { ...defaultEmailNotifSettings(), ...(emailNotifSettings || {}) };
  const enabledEl = document.getElementById('emailNotifEnabled');
  const modeEl = document.getElementById('emailNotifMode');
  const ejsServiceEl = document.getElementById('emailjsServiceId');
  const ejsTemplateEl = document.getElementById('emailjsTemplateId');
  const ejsKeyEl = document.getElementById('emailjsPublicKey');
  const whUrlEl = document.getElementById('webhookUrl');
  const whSecretEl = document.getElementById('webhookSecret');
  const dashUrlEl = document.getElementById('emailDashboardUrl');
  const senderEl = document.getElementById('emailSenderName');
  const subjEl = document.getElementById('emailCustomSubject');

  if (enabledEl) enabledEl.checked = Boolean(cfg.enabled);
  if (modeEl) modeEl.value = cfg.mode || 'emailjs';
  if (ejsServiceEl) ejsServiceEl.value = cfg.emailjsServiceId || '';
  if (ejsTemplateEl) ejsTemplateEl.value = cfg.emailjsTemplateId || '';
  if (ejsKeyEl) ejsKeyEl.value = cfg.emailjsPublicKey || '';
  if (whUrlEl) whUrlEl.value = cfg.webhookUrl || '';
  if (whSecretEl) whSecretEl.value = cfg.webhookSecret || '';
  if (dashUrlEl) dashUrlEl.value = cfg.dashboardUrl || getDefaultDashboardUrl();
  if (senderEl) senderEl.value = cfg.senderName || 'AXISNET Sprint Dashboard';
  if (subjEl) subjEl.value = cfg.customSubject || '[AXISNET Dashboard] Akses Dashboard Kamu Sudah Disetujui!';

  toggleEmailNotifModeFields();
  renderEmailNotifStatusBanner(cfg);
}

function readEmailNotifFormValues() {
  const defaults = defaultEmailNotifSettings();
  return {
    enabled: Boolean(document.getElementById('emailNotifEnabled')?.checked),
    mode: document.getElementById('emailNotifMode')?.value || 'emailjs',
    emailjsServiceId: (document.getElementById('emailjsServiceId')?.value || '').trim(),
    emailjsTemplateId: (document.getElementById('emailjsTemplateId')?.value || '').trim(),
    emailjsPublicKey: (document.getElementById('emailjsPublicKey')?.value || '').trim(),
    webhookUrl: (document.getElementById('webhookUrl')?.value || '').trim(),
    webhookSecret: (document.getElementById('webhookSecret')?.value || '').trim(),
    dashboardUrl: (document.getElementById('emailDashboardUrl')?.value || '').trim() || defaults.dashboardUrl,
    senderName: (document.getElementById('emailSenderName')?.value || '').trim() || defaults.senderName,
    customSubject: (document.getElementById('emailCustomSubject')?.value || '').trim() || defaults.customSubject
  };
}

function validateEmailNotifConfig(cfg, requireActiveFields = true) {
  if (!requireActiveFields && (!cfg.enabled || cfg.mode === 'disabled')) return null;
  if (cfg.mode === 'emailjs') {
    if (!cfg.emailjsServiceId || !cfg.emailjsTemplateId || !cfg.emailjsPublicKey) {
      return 'Lengkapi Service ID, Template ID, dan Public Key EmailJS terlebih dahulu.';
    }
  } else if (cfg.mode === 'webhook') {
    if (!cfg.webhookUrl || !/^https:\/\/.+/i.test(cfg.webhookUrl)) {
      return 'Webhook URL wajib diawali https:// (mendukung Power Automate & Google Apps Script).';
    }
  } else if (requireActiveFields) {
    return 'Pilih metode pengiriman EmailJS atau Webhook terlebih dahulu.';
  }
  if (cfg.dashboardUrl && !/^https?:\/\/.+/i.test(cfg.dashboardUrl)) {
    return 'Dashboard Link harus berupa URL valid (http:// atau https://).';
  }
  return null;
}

window.saveEmailNotificationSettings = async function(e) {
  e?.preventDefault?.();
  if (!isAdmin() || !db) return;
  const formCfg = readEmailNotifFormValues();
  if (formCfg.enabled && formCfg.mode !== 'disabled') {
    const errMsg = validateEmailNotifConfig(formCfg, true);
    if (errMsg) {
      showToast(errMsg);
      return;
    }
  } else if (formCfg.webhookUrl && !/^https:\/\/.+/i.test(formCfg.webhookUrl)) {
    showToast('Webhook URL harus diawali https://.');
    return;
  }

  indicateSaving('Menyimpan Pengaturan Email...');
  try {
    const payload = {
      ...formCfg,
      updatedAt: Date.now(),
      updatedBy: currentUserProfile.email
    };
    await setDoc(docRef('admin_settings', 'email_notifications'), payload);
    emailNotifSettings = payload;
    renderEmailNotifStatusBanner(emailNotifSettings);
    indicateSaved();
    showToast('Pengaturan notifikasi email tersimpan.');
  } catch (err) {
    console.error('saveEmailNotificationSettings error:', err);
    indicateSaveError(err);
  }
};

window.copyAppsScriptSnippet = async function() {
  const pre = document.getElementById('appsScriptSnippet');
  const txt = pre?.textContent || '';
  if (!txt) return;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(txt);
      showToast('Snippet Google Apps Script disalin ke clipboard.');
      return;
    }
  } catch (e) {}
  showToast('Salin snippet secara manual dari kotak kode di bawah.');
};

function buildApprovalEmailParams(targetUser, role, cfg, isTest = false) {
  const cleanRole = normalizeRole(role);
  const roleLabel = getRoleLabel(cleanRole);
  const email = String(targetUser?.email || '').toLowerCase();
  const name = targetUser?.displayName || (email ? email.split('@')[0] : 'Team');
  const approvedBy = currentUserProfile?.displayName || currentUserProfile?.email || 'Admin (PM)';
  const dashUrl = cfg.dashboardUrl || getDefaultDashboardUrl();
  const senderName = cfg.senderName || 'AXISNET Sprint Dashboard';
  const baseSubject = cfg.customSubject || '[AXISNET Dashboard] Akses Dashboard Kamu Sudah Disetujui!';
  const subject = isTest ? `[TEST] ${baseSubject}` : baseSubject;
  const message =
    `Halo ${name},\n\n` +
    `${isTest ? '[INI EMAIL UJI COBA] ' : ''}Akses akun kamu (${email}) ke AXISNET Sprint & Release Management Dashboard telah disetujui oleh ${approvedBy}.\n\n` +
    `Role kamu: ${roleLabel}\n` +
    `Buka dashboard: ${dashUrl}\n\n` +
    `Silakan login menggunakan Email & Password atau Google (Gmail) yang kamu daftarkan.\n\n` +
    `Salam,\n${senderName}`;

  return {
    to_email: email,
    to_name: name,
    role: roleLabel,
    approved_by: approvedBy,
    dashboard_url: dashUrl,
    sender_name: senderName,
    app_name: 'AXISNET Sprint Dashboard',
    subject,
    message
  };
}

async function sendApprovalEmailNotification(targetUser, role, options = {}) {
  const cfg = { ...defaultEmailNotifSettings(), ...(options.overrideConfig || emailNotifSettings || {}) };
  if (!cfg.enabled || cfg.mode === 'disabled') {
    return { status: 'skipped', reason: 'not_configured' };
  }
  const validationError = validateEmailNotifConfig(cfg, true);
  if (validationError) {
    return { status: 'failed', error: validationError };
  }

  const params = buildApprovalEmailParams(targetUser, role, cfg, Boolean(options.isTest));
  try {
    if (cfg.mode === 'emailjs') {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: cfg.emailjsServiceId,
          template_id: cfg.emailjsTemplateId,
          user_id: cfg.emailjsPublicKey,
          template_params: params
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`EmailJS HTTP ${res.status}${errBody ? `: ${errBody}` : ''}`);
      }
      return { status: 'sent' };
    }

    if (cfg.mode === 'webhook') {
      const isAppsScript = /^https:\/\/script\.google\.com\//i.test(cfg.webhookUrl);
      const headers = isAppsScript
        ? { 'Content-Type': 'text/plain;charset=utf-8' }
        : { 'Content-Type': 'application/json' };
      const res = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          secret: cfg.webhookSecret || '',
          event: options.isTest ? 'TEST_NOTIFICATION' : 'USER_APPROVED',
          timestamp: Date.now(),
          ...params
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Webhook HTTP ${res.status}${errBody ? `: ${errBody}` : ''}`);
      }
      return { status: 'sent' };
    }

    return { status: 'skipped', reason: 'unsupported_mode' };
  } catch (err) {
    console.error('sendApprovalEmailNotification error:', err);
    return {
      status: 'failed',
      error: String(err?.message || err || 'Gagal mengirim email').slice(0, 280)
    };
  }
}

window.testEmailNotificationSettings = async function() {
  if (!isAdmin() || !currentUserProfile?.email) return;
  const formCfg = { ...readEmailNotifFormValues(), enabled: true };
  const errMsg = validateEmailNotifConfig(formCfg, true);
  if (errMsg) {
    showToast(errMsg);
    return;
  }
  const btn = document.getElementById('testEmailSettingsBtn');
  if (btn) btn.disabled = true;
  indicateSaving('Mengirim Test Email...');
  try {
    const res = await sendApprovalEmailNotification(currentUserProfile, getUserRole(), {
      overrideConfig: formCfg,
      isTest: true
    });
    if (res.status === 'sent') {
      indicateSaved();
      showToast(`✅ Test email berhasil dikirim ke ${currentUserProfile.email}`);
    } else {
      indicateSaveError(new Error(res.error || 'Gagal mengirim test email'));
      showToast(`Gagal mengirim test email: ${res.error || 'cek konfigurasi'}`);
    }
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.resendApprovalEmail = async function(email) {
  if (!isAdmin() || !db || !email) return;
  const targetUser = allUsers.find(u => u.email === email) || { email, displayName: email.split('@')[0], role: 'dev' };
  const role = normalizeRole(targetUser.role);
  const active = Boolean(emailNotifSettings?.enabled && emailNotifSettings?.mode !== 'disabled');

  if (!active) {
    const params = buildApprovalEmailParams(targetUser, role, defaultEmailNotifSettings(), false);
    const mailtoUrl = `mailto:${encodeURIComponent(params.to_email)}?subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.message)}`;
    try {
      const opened = window.open(mailtoUrl, '_blank');
      if (!opened) window.location.href = mailtoUrl;
    } catch (e) {}
    showToast('Email otomatis belum aktif — membuka mailto manual. Atur auto-send di tab Notifikasi Email.');
    return;
  }

  indicateSaving('Mengirim Notifikasi Email...');
  const mailRes = await sendApprovalEmailNotification(targetUser, role);
  try {
    await updateDoc(docRef('users', email), {
      approvalEmailStatus: mailRes.status,
      approvalEmailSentAt: Date.now(),
      approvalEmailError: mailRes.status === 'failed' ? (mailRes.error || 'Gagal mengirim email') : ''
    });
  } catch (e) {
    console.error('Failed to record email status:', e);
  }
  if (mailRes.status === 'sent') {
    indicateSaved();
    showToast(`✉️ Email notifikasi approval terkirim ke ${email}`);
  } else {
    indicateSaveError(new Error(mailRes.error || 'Gagal mengirim email'));
    showToast(`⚠️ Gagal mengirim email ke ${email}: ${mailRes.error || 'Cek pengaturan email'}`);
  }
};

window.renderLoginLogs = function() {
  const tbody = document.getElementById('loginLogsTableBody');
  if (!tbody) return;
  const search = (document.getElementById('loginLogsSearch')?.value || '').toLowerCase().trim();
  const evFilter = document.getElementById('loginLogsEventFilter')?.value || 'ALL';

  const filtered = loginLogs.filter(l => {
    if (evFilter !== 'ALL' && l.event !== evFilter) return false;
    if (search && !(l.email || '').toLowerCase().includes(search) && !(l.name || '').toLowerCase().includes(search)) return false;
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400">Belum ada riwayat login tercatat.</td></tr>`;
    return;
  }

  const eventMeta = {
    FRESH_LOGIN: { label: 'Login Baru', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    AUTO_LOGIN: { label: 'Auto-Login (2 Bln)', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
    SESSION_EXPIRED: { label: 'Expired (60 Hari)', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
    LOGOUT: { label: 'Sign Out', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
    FORCE_RELOGIN: { label: 'Force Re-login', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' }
  };

  tbody.innerHTML = filtered.slice(0, 100).map(l => {
    const meta = eventMeta[l.event] || { label: l.event, cls: 'bg-slate-100 text-slate-700' };
    return `
      <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
        <td class="px-3.5 py-2.5">
          <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(l.name || l.email)}</div>
          <div class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(l.email)}</div>
        </td>
        <td class="px-3.5 py-2.5 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded-full text-xs font-bold ${meta.cls}">${meta.label}</span>
        </td>
        <td class="px-3.5 py-2.5 whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">${formatDateShort(l.timestamp)}</td>
        <td class="px-3.5 py-2.5 whitespace-nowrap font-mono text-xs text-slate-500 dark:text-slate-400">${l.expiresAt ? formatDateShort(l.expiresAt) : '-'}</td>
        <td class="px-3.5 py-2.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">${escapeHtml(l.deviceInfo || '-')}</td>
      </tr>`;
  }).join('');
};

window.handlePreApproveEmail = async function(e) {
  e.preventDefault();
  if (!isAdmin() || !db) return;
  const input = document.getElementById('inviteEmailInput');
  const roleSelect = document.getElementById('inviteRoleSelect');
  const sendEmailCheck = document.getElementById('inviteSendEmailCheck');
  const email = (input?.value || '').trim().toLowerCase();
  const role = normalizeRole(roleSelect?.value || 'dev');
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    showToast('Masukkan alamat email yang valid.');
    return;
  }

  indicateSaving('Pre-approving Email...');
  try {
    const existing = allUsers.find(u => u.email === email);
    const payload = {
      email,
      displayName: existing?.displayName || '',
      status: 'approved',
      role,
      requestedAt: existing?.requestedAt || Date.now(),
      approvedAt: Date.now(),
      approvedBy: currentUserProfile.email
    };
    if (existing?.authProvider === 'google' || existing?.authProvider === 'password') {
      payload.authProvider = existing.authProvider;
    }
    if (existing?.photoURL) {
      const cleanPhoto = sanitizeHttpUrl(existing.photoURL);
      if (cleanPhoto) payload.photoURL = cleanPhoto;
    }

    await setDoc(docRef('users', email), payload, { merge: true });

    let emailMsg = '';
    if (sendEmailCheck?.checked && emailNotifSettings?.enabled && emailNotifSettings?.mode !== 'disabled') {
      const mailRes = await sendApprovalEmailNotification({ email, displayName: payload.displayName || email.split('@')[0] }, role);
      if (mailRes.status === 'sent' || mailRes.status === 'failed') {
        try {
          await updateDoc(docRef('users', email), {
            approvalEmailStatus: mailRes.status,
            approvalEmailSentAt: Date.now(),
            approvalEmailError: mailRes.status === 'failed' ? (mailRes.error || 'Gagal mengirim email') : ''
          });
        } catch (err) {}
      }
      emailMsg = mailRes.status === 'sent'
        ? ' • Email notif terkirim'
        : (mailRes.status === 'failed' ? ' • Email notif gagal' : '');
    }

    if (input) input.value = '';
    if (roleSelect) roleSelect.value = 'dev';
    indicateSaved();
    showToast(`Pre-approved ${email} sebagai ${getRoleLabel(role)}${emailMsg}`);
  } catch (err) {
    console.error('handlePreApproveEmail error:', err);
    indicateSaveError(err);
  }
};

window.approveUserWithRole = async function(email, role = 'dev') {
  if (!isAdmin() || !db || !email) return;
  const cleanRole = normalizeRole(role);
  indicateSaving('Approving User...');
  try {
    await updateDoc(docRef('users', email), {
      status: 'approved',
      role: cleanRole,
      approvedAt: Date.now(),
      approvedBy: currentUserProfile.email
    });

    const targetUser = allUsers.find(u => u.email === email) || { email, displayName: email.split('@')[0] };
    const mailRes = await sendApprovalEmailNotification(targetUser, cleanRole);

    if (mailRes.status === 'sent' || mailRes.status === 'failed') {
      try {
        await updateDoc(docRef('users', email), {
          approvalEmailStatus: mailRes.status,
          approvalEmailSentAt: Date.now(),
          approvalEmailError: mailRes.status === 'failed' ? (mailRes.error || 'Gagal mengirim email') : ''
        });
      } catch (statusErr) {
        console.error('Failed to store approvalEmailStatus:', statusErr);
      }
    }

    indicateSaved();
    if (mailRes.status === 'sent') {
      showToast(`Approved ${email} sebagai ${getRoleLabel(cleanRole)} • Email notifikasi terkirim`);
    } else if (mailRes.status === 'failed') {
      showToast(`Approved ${email} sebagai ${getRoleLabel(cleanRole)} • Email notif gagal: ${mailRes.error}`);
    } else {
      showToast(`Approved ${email} sebagai ${getRoleLabel(cleanRole)}`);
    }
  } catch (err) {
    console.error('approveUserWithRole error:', err);
    indicateSaveError(err);
  }
};

window.rejectUser = async function(email) {
  if (!isAdmin() || !db || !email) return;
  indicateSaving('Revoking Access...');
  try {
    await updateDoc(docRef('users', email), { status: 'rejected' });
    indicateSaved();
    showToast(`Access declined for ${email}`);
  } catch (err) {
    console.error('rejectUser error:', err);
    indicateSaveError(err);
  }
};

window.changeUserRole = async function(email, role) {
  if (!isAdmin() || !db || !email) return;
  const cleanRole = normalizeRole(role);
  indicateSaving('Updating Role...');
  try {
    await updateDoc(docRef('users', email), { role: cleanRole });
    indicateSaved();
    showToast(`Role ${email} diubah menjadi ${getRoleLabel(cleanRole)}`);
  } catch (err) {
    console.error('changeUserRole error:', err);
    updateAdminBadgesAndLists();
    indicateSaveError(err);
  }
};

window.forceUserRelogin = async function(email) {
  if (!isAdmin() || !db || !email) return;
  indicateSaving('Resetting Session...');
  try {
    await updateDoc(docRef('users', email), { forceReloginAfter: Date.now() });
    await logAuthEvent(email, email.split('@')[0], 'FORCE_RELOGIN', null);
    indicateSaved();
    showToast(`Sesi ${email} di-reset. User diminta login ulang.`);
  } catch (err) {
    console.error('forceUserRelogin error:', err);
    indicateSaveError(err);
  }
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
    showToast('Role Dev hanya dapat mengedit Category, Developer, Point & Notes.');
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

  const normalizedValue = field.endsWith('Pts')
    ? Math.max(0, Math.min(100, Number(value) || 0))
    : (Array.isArray(value) ? [...value] : value);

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
        androPts: 'Android Pts', iosPts: 'iOS Pts', bePts: 'BE Pts', qaPts: 'QA Pts',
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
  Object.keys(pendingReleaseNotesDraft).forEach(id => flushReleaseNoteSave(id, false));
}

const DS_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatDsDateStamp(date = new Date()) {
  const safe = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  let day = 1;
  let monthIdx = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(safe);
    const map = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }
    day = Number(map.day) || 1;
    monthIdx = Math.max(0, Math.min(11, (Number(map.month) || 1) - 1));
  } catch (e) {
    const wib = new Date(safe.getTime() + 7 * 60 * 60 * 1000);
    day = wib.getUTCDate();
    monthIdx = wib.getUTCMonth();
  }
  return `${day} ${DS_MONTH_SHORT[monthIdx]}`;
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
  if (metaEl) metaEl.textContent = [item.jiraKey, item.sprint, item.overallStatus].filter(Boolean).join(' • ');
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
  if (activeTab === 'dashboard') renderDashboard();
  renderBacklogTable();
  renderFinishedTable();
  renderReleaseItemsView();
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
  if (activeTab === 'dashboard') renderDashboard();
  renderBacklogTable();
  renderFinishedTable();
  renderReleaseItemsView();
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
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'releases') renderReleaseItemsView();
  if (tab === 'accounts' && isAdmin()) updateAdminBadgesAndLists();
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
// 12. DASHBOARD RENDERING & INTERACTIVE DRILL-DOWN ANALYTICS
// =========================================================================
window.drillDownKPI = function(type) {
  if (type === 'blockers') {
    resetLocalBacklogFilters();
    switchTab('backlog');
    const st = document.getElementById('backlogStatusFilter');
    if (st) st.value = 'Blockers';
    renderBacklogTable();
  } else if (type === 'pendingDeploy') {
    switchTab('finished');
    const dp = document.getElementById('finishedDeployFilter');
    if (dp) dp.value = 'Waiting';
    renderFinishedTable();
  } else if (type === 'backlog') {
    resetLocalBacklogFilters();
    switchTab('backlog');
  } else if (type === 'points' || type === 'completed' || type === 'rate') {
    const el = document.getElementById('disciplineVelocityCard');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

window.drillDownCategory = function(categoryName) {
  resetLocalBacklogFilters();
  switchTab('backlog');
  const cat = document.getElementById('backlogCategoryFilter');
  if (cat) cat.value = categoryName;
  renderBacklogTable();
};

window.drillDownStatus = function(statusName) {
  if (statusName === 'Done') {
    switchTab('finished');
    return;
  }
  resetLocalBacklogFilters();
  switchTab('backlog');
  const st = document.getElementById('backlogStatusFilter');
  if (st) st.value = statusName;
  renderBacklogTable();
};

function renderDashboard() {
  const filteredBacklog = getFilteredBacklog();
  const filteredFinished = getFilteredFinished();
  const scopeBadge = document.getElementById('disciplineScopeBadge');
  if (scopeBadge) {
    scopeBadge.textContent = `Scope: ${globalSprint === 'ALL' ? 'All Sprints' : globalSprint} • ${globalRelease === 'ALL' ? 'All Versions' : globalRelease}`;
  }

  const disciplines = [
    { key: 'andro', name: 'Frontend Android', pics: 'Ilham, Taufik, Rofy', ptsKey: 'androPts', devKey: 'androDev', statusKey: 'androStatus', icon: 'smartphone', color: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'ios', name: 'Frontend iOS', pics: 'Marcel, Endang', ptsKey: 'iosPts', devKey: 'iosDev', statusKey: 'iosStatus', icon: 'tablet-smartphone', color: 'text-blue-600 dark:text-blue-400' },
    { key: 'be', name: 'Backend (BE)', pics: 'Hari, Riyad, Kiki, Adiv, Fahmi', ptsKey: 'bePts', devKey: 'beDev', statusKey: 'beStatus', icon: 'server', color: 'text-axis-600 dark:text-axis-400' },
    { key: 'qa', name: 'QA Engineering', pics: 'Faiz, Syifa, Dewi, Robby, Aurell', ptsKey: 'qaPts', devKey: 'qaDev', statusKey: 'qaStatus', icon: 'shield-check', color: 'text-amber-600 dark:text-amber-400' }
  ];

  let totalCommitted = 0, totalCompleted = 0, totalInProgress = 0, totalToDo = 0;

  const disciplineStats = disciplines.map(d => {
    let committed = 0, completed = 0, inProgress = 0, toDo = 0, activeCount = 0;
    filteredBacklog.forEach(item => {
      const pts = Number(item[d.ptsKey]) || 0;
      const status = item[d.statusKey] || 'N/A';
      const devs = item[d.devKey] || [];
      if (status !== 'N/A' || devs.length > 0 || pts > 0) activeCount++;
      committed += pts;
      if (status === 'Done') completed += pts;
      else if (status === 'In Progress' || status === 'Selftest') inProgress += pts;
      else if (status === 'To Do' || status === 'Waiting') toDo += pts;
    });
    filteredFinished.forEach(fin => {
      const src = fin.fromBacklog;
      if (!src) return;
      const pts = Number(src[d.ptsKey]) || 0;
      const status = src[d.statusKey] || 'N/A';
      const devs = src[d.devKey] || [];
      if (status !== 'N/A' || devs.length > 0 || pts > 0) activeCount++;
      committed += pts;
      completed += pts;
    });

    totalCommitted += committed;
    totalCompleted += completed;
    totalInProgress += inProgress;
    totalToDo += toDo;

    const rate = committed > 0 ? (completed / committed) * 100 : 0;
    let health = { label: '⚪ No Pts', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
    if (committed > 0) {
      if (rate >= 75) health = { label: '🟢 On Track', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
      else if (rate >= 40) health = { label: '🟡 In Progress', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' };
      else health = { label: '🔴 Attention', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
    }
    return { ...d, committed, completed, inProgress, toDo, rate, health, activeCount };
  });

  const overallRate = totalCommitted > 0 ? (totalCompleted / totalCommitted) * 100 : 0;
  const doneTasksCount = filteredFinished.length;
  const totalScopeTasks = filteredBacklog.length + doneTasksCount;
  const finishedWithBacklogCount = filteredFinished.filter(f => Boolean(f.fromBacklog)).length;
  const blockers = filteredBacklog.filter(isBlockerItem);
  const pendingDeploy = filteredFinished.filter(item => item.deploymentStatus !== 'Done').length;

  const kpis = [
    { drill: 'backlog', title: 'TOTAL BACKLOG ITEMS', value: filteredBacklog.length, rawNum: filteredBacklog.length, suffix: '', decimals: 0, sub: 'Klik untuk buka Sprint Backlog ↗', icon: 'layers', accent: 'text-axis-700 dark:text-axis-300', bg: 'bg-axis-50 dark:bg-axis-950/50' },
    { drill: 'points', title: 'TOTAL STORY POINTS', value: totalCommitted, rawNum: totalCommitted, suffix: '', decimals: 0, sub: 'FE, BE & QA Capacity', icon: 'zap', accent: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/50' },
    { drill: 'completed', title: 'COMPLETED POINTS', value: totalCompleted, rawNum: totalCompleted, suffix: '', decimals: 0, sub: `${doneTasksCount} tasks selesai di Deploy`, icon: 'circle-check', accent: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/50' },
    { drill: 'rate', title: 'COMPLETION RATE', value: `${overallRate.toFixed(1)}%`, rawNum: Number(overallRate.toFixed(1)), suffix: '%', decimals: 1, sub: `${doneTasksCount} dari ${totalScopeTasks} total tasks selesai`, icon: 'trending-up', accent: 'text-indigo-700 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/50' },
    { drill: 'blockers', title: 'CRITICAL BLOCKERS', value: blockers.length, rawNum: blockers.length, suffix: '', decimals: 0, sub: 'Klik untuk filter Hold/Blocker ↗', icon: 'octagon-alert', accent: blockers.length > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300', bg: blockers.length > 0 ? 'bg-rose-50 dark:bg-rose-950/50' : 'bg-slate-100 dark:bg-slate-800' },
    { drill: 'pendingDeploy', title: 'PENDING DEPLOYMENT', value: pendingDeploy, rawNum: pendingDeploy, suffix: '', decimals: 0, sub: 'Klik untuk cek Deploy Items ↗', icon: 'rocket', accent: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/50' }
  ];

  const kpiContainer = document.getElementById('kpiCardsContainer');
  if (kpiContainer) {
    kpiContainer.innerHTML = kpis.map((k, idx) => `
      <button type="button" data-kpi-drill="${k.drill}" aria-label="${k.title}: ${k.value}. ${k.sub}" style="--kpi-idx:${idx}" class="kpi-card w-full text-left bg-white dark:bg-[#161d2e] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-sm hover:border-axis-500 dark:hover:border-axis-400 transition-colors cursor-pointer">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold tracking-wider uppercase text-slate-600 dark:text-slate-400">${k.title}</span>
          <div class="kpi-icon w-8 h-8 rounded-xl ${k.bg} ${k.accent} flex items-center justify-center shrink-0">
            <i data-lucide="${k.icon}" class="w-4 h-4"></i>
          </div>
        </div>
        <div class="kpi-value mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white" data-kpi-key="${k.drill}" data-kpi-value="${k.rawNum}" data-kpi-suffix="${k.suffix}" data-kpi-decimals="${k.decimals}">${k.value}</div>
        <div class="mt-1 text-xs text-slate-600 dark:text-slate-400">${k.sub}</div>
      </button>`).join('');
    window.animateKpiCounters?.(kpiContainer);
  }

  const discBody = document.getElementById('disciplineTableBody');
  if (discBody) {
    let totalHealth = { label: '⚪ No Pts', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
    if (totalCommitted > 0) {
      if (overallRate >= 75) totalHealth = { label: '🟢 Healthy', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
      else if (overallRate >= 40) totalHealth = { label: '🟡 In Progress', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' };
      else totalHealth = { label: '🔴 Attention', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
    }

    discBody.innerHTML = disciplineStats.map(d => `
      <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-5 py-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
          <div class="flex items-center gap-2">
            <i data-lucide="${d.icon}" class="w-4 h-4 ${d.color}"></i>
            <span>${d.name}</span>
          </div>
        </td>
        <td class="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">${d.pics}</td>
        <td class="px-4 py-3.5 text-center font-semibold text-slate-700 dark:text-slate-200">${d.activeCount}</td>
        <td class="px-4 py-3.5 text-right font-bold text-slate-900 dark:text-white">${d.committed}</td>
        <td class="px-4 py-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">${d.completed}</td>
        <td class="px-4 py-3.5">
          <div class="flex items-center gap-2.5">
            <div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full rounded-full bg-axis-600 dark:bg-axis-500 transition-all duration-300" style="width: ${Math.min(100, d.rate)}%"></div>
            </div>
            <span class="text-xs font-bold w-11 text-right text-slate-700 dark:text-slate-200">${d.rate.toFixed(1)}%</span>
          </div>
        </td>
        <td class="px-4 py-3.5 text-right font-medium text-blue-600 dark:text-blue-400">${d.inProgress}</td>
        <td class="px-4 py-3.5 text-right font-medium text-slate-500 dark:text-slate-400">${d.toDo}</td>
        <td class="px-5 py-3.5 text-center whitespace-nowrap">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${d.health.cls}">${d.health.label}</span>
        </td>
      </tr>`).join('') + `
      <tr class="bg-slate-50/90 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-slate-700">
        <td class="px-5 py-3.5 text-slate-900 dark:text-white">TOTAL SPRINT SUMMARY</td>
        <td class="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">All Disciplines</td>
        <td class="px-4 py-3.5 text-center">${filteredBacklog.length + finishedWithBacklogCount}</td>
        <td class="px-4 py-3.5 text-right text-slate-900 dark:text-white">${totalCommitted}</td>
        <td class="px-4 py-3.5 text-right text-emerald-600 dark:text-emerald-400">${totalCompleted}</td>
        <td class="px-4 py-3.5">
          <div class="flex items-center gap-2.5">
            <div class="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div class="h-full rounded-full bg-emerald-500 transition-all duration-300" style="width: ${Math.min(100, overallRate)}%"></div>
            </div>
            <span class="text-xs font-extrabold w-11 text-right">${overallRate.toFixed(1)}%</span>
          </div>
        </td>
        <td class="px-4 py-3.5 text-right text-blue-600 dark:text-blue-400">${totalInProgress}</td>
        <td class="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">${totalToDo}</td>
        <td class="px-5 py-3.5 text-center whitespace-nowrap">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${totalHealth.cls}">${totalHealth.label}</span>
        </td>
      </tr>`;
  }

  renderCategoryBreakdown(filteredBacklog);
  renderStatusBreakdown(filteredBacklog, filteredFinished);
  renderIndividualWorkload(filteredBacklog, filteredFinished);
  renderReleaseReadiness(filteredFinished);
  renderBlockersWatchlist(blockers);
  renderRecentActivity();
  safeCreateIcons();
}

window.setWorkloadDisciplineFilter = function(disc) {
  workloadDisciplineFilter = disc;
  saveViewState();
  document.querySelectorAll('.wdisc-btn').forEach(btn => {
    const isSel = btn.getAttribute('data-wdisc') === disc;
    btn.className = isSel
      ? 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-axis-600 text-white cursor-pointer transition'
      : 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer transition';
  });
  renderIndividualWorkload(getFilteredBacklog(), getFilteredFinished());
  safeCreateIcons();
};

function renderIndividualWorkload(items, finishedItems = []) {
  const grid = document.getElementById('individualWorkloadGrid');
  if (!grid) return;

  document.querySelectorAll('.wdisc-btn').forEach(btn => {
    const isSel = btn.getAttribute('data-wdisc') === workloadDisciplineFilter;
    btn.className = isSel
      ? 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-axis-600 text-white cursor-pointer transition'
      : 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer transition';
  });

  const roster = [
    ...DEV_OPTIONS.androDev.choices.map(name => ({ name, disc: 'Android', devKey: 'androDev', ptsKey: 'androPts', statusKey: 'androStatus', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' })),
    ...DEV_OPTIONS.iosDev.choices.map(name => ({ name, disc: 'iOS', devKey: 'iosDev', ptsKey: 'iosPts', statusKey: 'iosStatus', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' })),
    ...DEV_OPTIONS.beDev.choices.map(name => ({ name, disc: 'BE', devKey: 'beDev', ptsKey: 'bePts', statusKey: 'beStatus', badge: 'bg-axis-50 text-axis-700 dark:bg-axis-950/60 dark:text-axis-300' })),
    ...DEV_OPTIONS.qaDev.choices.map(name => ({ name, disc: 'QA', devKey: 'qaDev', ptsKey: 'qaPts', statusKey: 'qaStatus', badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' }))
  ].filter(p => workloadDisciplineFilter === 'ALL' || p.disc === workloadDisciplineFilter);

  const stats = roster.map(person => {
    let totalTasks = 0, activeTasks = 0, doneTasks = 0, totalPts = 0;
    items.forEach(item => {
      const assigned = Array.isArray(item[person.devKey]) && item[person.devKey].includes(person.name);
      if (assigned) {
        totalTasks++;
        totalPts += Number(item[person.ptsKey]) || 0;
        const st = item[person.statusKey] || item.overallStatus;
        if (st === 'Done') doneTasks++;
        else activeTasks++;
      }
    });
    finishedItems.forEach(fin => {
      const src = fin.fromBacklog;
      if (!src) return;
      const assigned = Array.isArray(src[person.devKey]) && src[person.devKey].includes(person.name);
      if (assigned) {
        totalTasks++;
        doneTasks++;
        totalPts += Number(src[person.ptsKey]) || 0;
      }
    });
    return { ...person, totalTasks, activeTasks, doneTasks, totalPts };
  }).sort((a, b) => (b.activeTasks - a.activeTasks) || (b.totalPts - a.totalPts));

  const maxTasks = Math.max(1, ...stats.map(s => s.totalTasks));

  grid.innerHTML = stats.map(s => {
    const pct = Math.round((s.totalTasks / maxTasks) * 100);
    const isHighLoad = s.activeTasks >= 4;
    return `
      <button type="button" data-pic-card="${escapeAttr(s.name)}" aria-label="Filter Sprint Backlog berdasarkan PIC ${escapeAttr(s.name)}" class="w-full text-left p-3.5 rounded-xl border ${isHighLoad ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20' : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40'} hover:border-axis-500 dark:hover:border-axis-400 cursor-pointer transition space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-axis-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">${getInitials(s.name)}</span>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(s.name)}</div>
              <span class="inline-block px-1.5 py-0.5 rounded text-[11px] font-bold ${s.badge}">${s.disc}</span>
            </div>
          </div>
          ${isHighLoad ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 shrink-0">High Load</span>' : ''}
        </div>
        <div class="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 pt-1">
          <span>Aktif: <strong class="font-mono text-sky-700 dark:text-sky-400">${s.activeTasks}</strong> • Done: <strong class="font-mono text-emerald-700 dark:text-emerald-400">${s.doneTasks}</strong></span>
          <span class="font-mono font-extrabold text-slate-800 dark:text-slate-100">${s.totalPts} pts</span>
        </div>
        <div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div class="h-full rounded-full ${isHighLoad ? 'bg-amber-600' : 'bg-axis-600'}" style="width: ${pct}%"></div>
        </div>
      </button>`;
  }).join('');
}

window.filterBacklogByPic = function(picName) {
  resetLocalBacklogFilters();
  switchTab('backlog');
  const sel = document.getElementById('backlogPicFilter');
  if (sel) {
    sel.value = picName;
    renderBacklogTable();
  }
};

function renderRecentActivity() {
  const list = document.getElementById('recentActivityList');
  const badge = document.getElementById('activityCountBadge');
  if (badge) badge.textContent = `${activityLogs.length} Log${activityLogs.length === 1 ? '' : 's'}`;
  if (!list) return;

  if (activityLogs.length === 0) {
    list.innerHTML = `<div class="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">Belum ada aktivitas perubahan tercatat. Setiap edit status, point, PIC, atau notes akan otomatis muncul di sini.</div>`;
    return;
  }

  const actionIcons = {
    UPDATE: { icon: 'pen-line', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400' },
    NOTES: { icon: 'message-square', cls: 'bg-axis-50 text-axis-700 dark:bg-axis-950/60 dark:text-axis-300' },
    DEPLOY: { icon: 'rocket', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' },
    STORE: { icon: 'archive', cls: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400' },
    RESTORE: { icon: 'undo-2', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400' },
    CARRY_OVER: { icon: 'forward', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
    CREATE: { icon: 'circle-plus', cls: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400' }
  };

  list.innerHTML = activityLogs.slice(0, 30).map(log => {
    const meta = actionIcons[log.action] || actionIcons.UPDATE;
    return `
      <div class="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
        <div class="flex items-start gap-3 min-w-0">
          <div class="w-7 h-7 rounded-xl ${meta.cls} flex items-center justify-center shrink-0 mt-0.5">
            <i data-lucide="${meta.icon}" class="w-3.5 h-3.5"></i>
          </div>
          <div class="min-w-0 text-xs">
            <p class="text-slate-700 dark:text-slate-200 leading-snug">
              <span class="font-bold text-slate-900 dark:text-white">${escapeHtml(log.actorName || log.actorEmail)}</span>
              <span class="text-slate-600 dark:text-slate-400"> ${escapeHtml(log.detail)}</span>
              ${log.targetName ? ` pada <strong class="text-slate-800 dark:text-slate-100">${escapeHtml(log.targetName)}</strong>` : ''}
              ${log.targetKey ? ` <span class="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-axis-50 dark:bg-axis-950/60 text-axis-700 dark:text-axis-300">${escapeHtml(log.targetKey)}</span>` : ''}
            </p>
          </div>
        </div>
        <span class="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">${formatDateShort(log.timestamp)}</span>
      </div>`;
  }).join('');
  safeCreateIcons();
}

function getItemTotalPts(item) {
  return (Number(item.androPts) || 0) + (Number(item.iosPts) || 0) + (Number(item.bePts) || 0) + (Number(item.qaPts) || 0);
}

function hasAssignedDevelopers(item) {
  return (Array.isArray(item.androDev) && item.androDev.length > 0) ||
    (Array.isArray(item.iosDev) && item.iosDev.length > 0) ||
    (Array.isArray(item.beDev) && item.beDev.length > 0) ||
    (Array.isArray(item.qaDev) && item.qaDev.length > 0);
}

function renderCategoryBreakdown(items) {
  const categories = [
    { name: 'New Feature', focus: 'FE & BE Core', color: '#6d28d9' },
    { name: 'Improvement', focus: 'Mobile UX / SDK', color: '#0284c7' },
    { name: 'Tech Debt', focus: 'Architecture & Security', color: '#d97706' },
    { name: 'Bugfix', focus: 'Stability / QA', color: '#be123c' },
    { name: 'Uncategorized', focus: 'Needs Triage', color: '#64748b' }
  ];
  const totalItems = items.length;
  const rows = categories.map(c => {
    const matched = items.filter(i => (i.category || 'Uncategorized') === c.name);
    const pts = matched.reduce((acc, i) => acc + getItemTotalPts(i), 0);
    const share = totalItems > 0 ? (matched.length / totalItems) * 100 : 0;
    return { ...c, count: matched.length, pts, share };
  });

  const tbody = document.getElementById('categoryTableBody');
  if (tbody) {
    tbody.innerHTML = rows.map(r => `
      <tr data-drill-category="${escapeAttr(r.name)}" tabindex="0" role="button" aria-label="Filter Sprint Backlog berdasarkan kategori ${escapeAttr(r.name)}" class="hover:bg-axis-50/60 dark:hover:bg-axis-950/30 cursor-pointer transition-colors" title="Klik untuk filter ${escapeAttr(r.name)}">
        <td class="py-2 pr-2 font-semibold flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.color}"></span>
          <span>${r.name}</span>
        </td>
        <td class="py-2 px-2 text-right font-mono font-bold">${r.count}</td>
        <td class="py-2 px-2 text-right font-mono text-slate-600 dark:text-slate-400">${r.share.toFixed(1)}%</td>
        <td class="py-2 px-2 text-right font-mono font-semibold">${r.pts}</td>
        <td class="py-2 pl-2 text-slate-600 dark:text-slate-400 truncate max-w-[120px]">${r.focus}</td>
      </tr>`).join('');
  }

  const ctx = document.getElementById('categoryChart');
  if (ctx && typeof Chart !== 'undefined') {
    if (categoryChartInstance) categoryChartInstance.destroy();
    categoryChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: rows.map(r => r.name),
        datasets: [{ data: rows.map(r => r.count), backgroundColor: rows.map(r => r.color), borderWidth: 0, hoverOffset: 6 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        onClick: (_, elements) => {
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            if (rows[idx]) drillDownCategory(rows[idx].name);
          }
        },
        plugins: { legend: { display: false } }
      }
    });
  }
}

function renderStatusBreakdown(items, finishedItems = []) {
  const statuses = [
    { name: 'Done', phase: '✅ Completed', color: '#059669' },
    { name: 'In Progress', phase: '🚀 Active Dev', color: '#0284c7' },
    { name: 'To Do', phase: '⏳ In Backlog', color: '#64748b' },
    { name: 'Hold', phase: '🛑 Needs PM Action', color: '#be123c' }
  ];
  const totalItems = items.length + finishedItems.length;
  const rows = statuses.map(s => {
    const matched = items.filter(i => (i.overallStatus || 'To Do') === s.name);
    let count = matched.length;
    let pts = matched.reduce((acc, i) => acc + getItemTotalPts(i), 0);
    if (s.name === 'Done') {
      count += finishedItems.length;
      pts += finishedItems.reduce((acc, f) => acc + (f.fromBacklog ? getItemTotalPts(f.fromBacklog) : 0), 0);
    }
    const share = totalItems > 0 ? (count / totalItems) * 100 : 0;
    return { ...s, count, pts, share };
  });

  const tbody = document.getElementById('statusTableBody');
  if (tbody) {
    tbody.innerHTML = rows.map(r => `
      <tr data-drill-status="${escapeAttr(r.name)}" tabindex="0" role="button" aria-label="Filter Sprint Backlog berdasarkan status ${escapeAttr(r.name)}" class="hover:bg-axis-50/60 dark:hover:bg-axis-950/30 cursor-pointer transition-colors" title="Klik untuk filter ${escapeAttr(r.name)}">
        <td class="py-2 pr-2 font-semibold flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.color}"></span>
          <span>${r.name}</span>
        </td>
        <td class="py-2 px-2 text-right font-mono font-bold">${r.count}</td>
        <td class="py-2 px-2 text-right font-mono text-slate-600 dark:text-slate-400">${r.share.toFixed(1)}%</td>
        <td class="py-2 px-2 text-right font-mono font-semibold">${r.pts}</td>
        <td class="py-2 pl-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">${r.phase}</td>
      </tr>`).join('');
  }

  const ctx = document.getElementById('statusChart');
  if (ctx && typeof Chart !== 'undefined') {
    if (statusChartInstance) statusChartInstance.destroy();
    const isDarkTheme = document.documentElement.classList.contains('dark');
    const tickColor = isDarkTheme ? '#cbd5e1' : '#334155';
    const gridColor = isDarkTheme ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';
    statusChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.map(r => r.name),
        datasets: [{ data: rows.map(r => r.count), backgroundColor: rows.map(r => r.color), borderRadius: 6, barThickness: 20 }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            if (rows[idx]) drillDownStatus(rows[idx].name);
          }
        },
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { stepSize: 2, color: tickColor, font: { size: 11 } }, grid: { color: gridColor } },
          y: { ticks: { color: tickColor, font: { size: 11, weight: '600' } }, grid: { display: false } }
        }
      }
    });
  }
}

function renderReleaseReadiness(items) {
  const versionsList = releaseVersions.length > 0 ? releaseVersions : INITIAL_RELEASE_VERSIONS;
  const versionStages = versionsList.map(rv => ({
    label: `Release ${rv.version}${rv.targetMonth ? ` (${rv.targetMonth})` : ''}`,
    filter: i => i.release === rv.version,
    queuedFeCount: releaseItems.filter(r => r.releaseVersion === rv.version).length
  }));

  const workflowStages = [
    { label: 'Waiting Deployment', filter: i => i.deploymentStatus === 'Waiting' },
    { label: 'Regression Release', filter: i => i.deploymentStatus === 'Regression Release' },
    { label: 'Production Live', filter: i => i.deploymentStatus === 'Done' }
  ];

  const tbody = document.getElementById('releaseReadinessBody');
  if (!tbody) return;

  const calcRow = (label, subset, isBold = false, queuedFe = 0) => {
    const total = subset.length;
    const pentestCleared = subset.filter(i => i.pentestStatus === 'Done' || i.pentestStatus === 'No Need').length;
    const deployCleared = subset.filter(i => i.deploymentStatus === 'Done').length;
    const readiness = total > 0 ? ((pentestCleared + deployCleared) / (total * 2)) * 100 : 0;
    return `
      <tr class="${isBold ? 'bg-slate-50/90 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-slate-700' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'}">
        <td class="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
          <div>${escapeHtml(label)}</div>
          ${queuedFe > 0 ? `<div class="text-xs font-medium text-axis-700 dark:text-axis-300">${queuedFe} FE items di Release Queue</div>` : ''}
        </td>
        <td class="px-3 py-3 text-center font-mono font-bold">${total}</td>
        <td class="px-3 py-3 text-center font-mono text-emerald-700 dark:text-emerald-400 font-semibold">${pentestCleared}/${total}</td>
        <td class="px-3 py-3 text-center font-mono text-sky-700 dark:text-sky-400 font-semibold">${deployCleared}/${total}</td>
        <td class="px-4 py-3">
          <div class="flex items-center gap-2">
            <div class="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div class="h-full rounded-full bg-emerald-500" style="width: ${Math.min(100, readiness)}%"></div>
            </div>
            <span class="text-[11px] font-bold w-10 text-right">${readiness.toFixed(0)}%</span>
          </div>
        </td>
      </tr>`;
  };

  tbody.innerHTML =
    versionStages.map(s => calcRow(s.label, items.filter(s.filter), false, s.queuedFeCount)).join('') +
    `<tr><td colspan="7" class="px-4 py-1.5 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-y border-slate-100 dark:border-slate-800">Status Pipeline Deploy (Summary Terpisah)</td></tr>` +
    workflowStages.map(s => calcRow(s.label, items.filter(s.filter))).join('') +
    calcRow('TOTAL DEPLOY ITEMS', items, true);
}

function renderBlockersWatchlist(blockers) {
  const badge = document.getElementById('watchlistCountBadge');
  const tbody = document.getElementById('watchlistTableBody');
  if (badge) badge.textContent = `${blockers.length} Item${blockers.length === 1 ? '' : 's'}`;
  if (!tbody) return;

  if (blockers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-5 py-8 text-center text-slate-500 dark:text-slate-400">🎉 No active blockers or Hold items in current scope!</td></tr>`;
    return;
  }

  tbody.innerHTML = blockers.map(item => {
    const isHold = item.overallStatus === 'Hold';
    const urgency = isHold
      ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">🛑 PM Action</span>'
      : '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">⚠️ Blocker</span>';
    return `
      <tr data-jump-backlog="${escapeAttr(item.id)}" tabindex="0" role="button" aria-label="Buka item blocker ${escapeAttr(item.name)} di Sprint Backlog" class="hover:bg-axis-50/60 dark:hover:bg-axis-950/30 cursor-pointer transition-colors">
        <td class="px-4 py-3 whitespace-nowrap">${renderJiraLink(item.jiraKey)}</td>
        <td class="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100 max-w-[200px] truncate" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</td>
        <td class="px-3 py-3 whitespace-nowrap text-slate-500">${escapeHtml(item.sprint || '—')}</td>
        <td class="px-3 py-3 whitespace-nowrap">${renderStatusBadge(item.overallStatus)}</td>
        <td class="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[220px] truncate" title="${escapeHtml(item.notes || '')}">${escapeHtml(item.notes || '—')}</td>
        <td class="px-4 py-3 whitespace-nowrap">${urgency}</td>
      </tr>`;
  }).join('');
}

window.jumpToBacklogItem = function(id) {
  if (backlogViewMode === 'kanban') {
    setBacklogViewMode('table');
  }
  switchTab('backlog');
  if (!getFilteredBacklogForView().some(item => item.id === id)) {
    resetLocalBacklogFilters();
    if (!getFilteredBacklogForView().some(item => item.id === id)) {
      clearGlobalFilters();
    } else {
      renderBacklogTable();
    }
  }
  setTimeout(() => {
    const row = document.getElementById(`backlog-row-${id}`);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.classList.add('row-highlight');
      setTimeout(() => row.classList.remove('row-highlight'), 2500);
    }
  }, 80);
};

// =========================================================================
// 13. SPRINT BACKLOG TABLE & KANBAN BOARD
// =========================================================================
function renderDisciplineCell(item, ptsKey, devKey, statusKey) {
  const pts = Number(item[ptsKey]) || 0;
  const devs = Array.isArray(item[devKey]) ? item[devKey] : [];
  const status = item[statusKey] || 'N/A';
  const statuses = ['N/A', 'To Do', 'In Progress', 'Selftest', 'Waiting', 'Done'];
  const canEditDev = canEditBacklogField(devKey);
  const canEditPts = canEditBacklogField(ptsKey);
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
      <div class="flex items-center gap-1">
        <input type="number" min="0" max="50" value="${pts}" ${canEditPts ? '' : 'disabled'}
          data-pts-id="${escapeAttr(item.id)}" data-pts-field="${ptsKey}" aria-label="Story points ${escapeAttr(ptsKey.replace('Pts', ''))} untuk ${escapeAttr(item.name)}"
          class="w-11 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold text-center bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-70 disabled:cursor-not-allowed" title="Story Points" />
        <select ${canEditSts ? '' : 'disabled'} data-select-id="${escapeAttr(item.id)}" data-select-field="${statusKey}" aria-label="Status ${escapeAttr(statusKey.replace('Status', ''))} untuk ${escapeAttr(item.name)}"
          class="inline-select flex-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed ${statusColors[status] || statusColors['N/A']}">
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

    const totalPts = getItemTotalPts(item);
    const isUnestimated = totalPts === 0 && hasAssignedDevelopers(item);
    const ptsBadge = isUnestimated
      ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-bold" title="Sudah ada PIC namun Story Points masih 0">⚠️ 0 pts • Unestimated</span>`
      : `<span class="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">${totalPts} pts</span>`;

    return `
      <tr id="backlog-row-${escapeAttr(item.id)}" class="group hover:bg-slate-50/80 dark:hover:bg-[#1c2538]/80 transition-colors align-top">
        <td class="px-2.5 py-3 text-center font-semibold font-mono text-slate-500 dark:text-slate-400 sticky-no-col bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538]">${idx + 1}</td>
        <td class="px-3.5 py-3 sticky-col bg-white dark:bg-[#161d2e] group-hover:bg-slate-50 dark:group-hover:bg-[#1c2538] md:border-r border-slate-100 dark:border-slate-800">
          <div class="font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
            ${item.jiraKey ? renderJiraLink(item.jiraKey) : ''}
            ${item.isCarryOver ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-bold" title="Carry over dari ${escapeAttr(item.carriedFromSprint || 'sprint sebelumnya')}">↪ Carry-over</span>` : ''}
            ${ptsBadge}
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
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'androPts', 'androDev', 'androStatus')}</td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'iosPts', 'iosDev', 'iosStatus')}</td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'bePts', 'beDev', 'beStatus')}</td>
        <td class="px-2.5 py-3">${renderDisciplineCell(item, 'qaPts', 'qaDev', 'qaStatus')}</td>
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
            <span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300" title="Dev Access: Category, Dev, Point & Notes">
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
    const colPts = colItems.reduce((acc, i) => acc + getItemTotalPts(i), 0);

    const cardsHtml = colItems.length > 0 ? colItems.map(item => {
      const allPics = [
        ...(item.androDev || []).map(d => ({ name: d, tag: 'Andro' })),
        ...(item.iosDev || []).map(d => ({ name: d, tag: 'iOS' })),
        ...(item.beDev || []).map(d => ({ name: d, tag: 'BE' })),
        ...(item.qaDev || []).map(d => ({ name: d, tag: 'QA' }))
      ];
      const totalPts = getItemTotalPts(item);
      return `
        <div ${canDrag ? `draggable="true" data-kanban-id="${escapeAttr(item.id)}"` : ''}
          class="p-3.5 rounded-xl bg-white dark:bg-[#161d2e] border border-slate-200 dark:border-slate-700/80 shadow-sm hover:border-axis-400 dark:hover:border-axis-500 transition space-y-2.5 ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''}">
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${item.jiraKey ? renderJiraLink(item.jiraKey) : '<span class="text-[11px] font-mono text-slate-500 dark:text-slate-400">NO-JIRA</span>'}
              ${renderFigmaBadge(item)}
              <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</span>
            </div>
            <span class="text-[11px] font-mono font-extrabold ${totalPts === 0 && allPics.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}">${totalPts} pts</span>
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
          <span class="text-[11px] font-bold opacity-80">${colItems.length} • ${colPts} pts</span>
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
    document.getElementById('bf-ui').value = item.uiDesigner || 'N/A';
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
        androPts: 0, androDev: [], androStatus: 'N/A',
        iosPts: 0, iosDev: [], iosStatus: 'N/A',
        bePts: 0, beDev: [], beStatus: 'N/A',
        qaPts: 0, qaDev: [], qaStatus: 'N/A',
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
        androPts: 0, androDev: [], androStatus: 'N/A',
        iosPts: 0, iosDev: [], iosStatus: 'N/A',
        bePts: 0, beDev: [], beStatus: 'N/A',
        qaPts: 0, qaDev: [], qaStatus: 'N/A',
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
// 15. DEPLOY ITEMS TABLE, STORE ITEM & MODAL
// =========================================================================
window.updateFinishedField = async function(id, field, value) {
  if (!canEditDeployItems() || !db) {
    showToast('Hanya Admin & AO yang dapat mengedit Deploy Items.');
    renderFinishedTable();
    return;
  }
  const prevItem = deployItems.find(f => f.id === id);
  const oldVal = prevItem ? (prevItem[field] || '') : '';
  const patch = { [field]: value, updatedAt: Date.now() };
  if (!prevItem) patch.id = id;
  if (prevItem) prevItem[field] = value;

  indicateSaving();
  try {
    await setDoc(docRef('finished', id), patch, { merge: true });
    if (prevItem && String(oldVal) !== String(value)) {
      const label = field === 'deploymentStatus' ? 'Deployment Status'
        : field === 'deploymentDate' ? 'Deployment Date'
        : field === 'pentestStatus' ? 'Pentest Status'
        : field;
      await recordActivity('UPDATE', prevItem.jiraKey || prevItem.sprint, prevItem.name, `mengubah ${label}: "${oldVal || '-'}" -> "${value || '-'}"`);
    }
    indicateSaved();
    if (field === 'deploymentStatus' && value === 'Done' && String(oldVal) !== 'Done') {
      window.celebrateTaskCompletion?.();
    }
  } catch (e) {
    console.error('updateFinishedField error:', e);
    if (prevItem) prevItem[field] = oldVal;
    renderFinishedTable();
    indicateSaveError(e);
  }
  if (field === 'deploymentStatus') {
    renderFinishedTable();
  }
};

window.resetFinishedFilters = function() {
  const s = document.getElementById('finishedSearchInput');
  const d = document.getElementById('finishedDeployFilter');
  const p = document.getElementById('finishedPentestFilter');
  if (s) s.value = '';
  if (d) d.value = 'ALL';
  if (p) p.value = 'ALL';
  clearGlobalFilters();
};

function renderFinishedTable() {
  const tbody = document.getElementById('finishedTableBody');
  if (!tbody) return;

  const search = (document.getElementById('finishedSearchInput')?.value || '').toLowerCase().trim();
  const deployFilter = document.getElementById('finishedDeployFilter')?.value || 'ALL';
  const pentestFilter = document.getElementById('finishedPentestFilter')?.value || 'ALL';

  const items = getFilteredFinished().filter(item => {
    if (deployFilter !== 'ALL' && item.deploymentStatus !== deployFilter) return false;
    if (pentestFilter !== 'ALL' && item.pentestStatus !== pentestFilter) return false;
    if (search) {
      const hay = [item.name, item.jiraKey, item.sprint, item.release].join(' ').toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  if (items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center">
          <div class="max-w-sm mx-auto space-y-2.5">
            <div class="text-sm font-bold text-slate-700 dark:text-slate-200">Tidak ada deploy item yang cocok</div>
            <button type="button" onclick="resetFinishedFilters()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-axis-600 hover:bg-axis-700 text-white shadow-sm cursor-pointer transition">
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>Reset Filter Deploy</span>
            </button>
          </div>
        </td>
      </tr>`;
    safeCreateIcons();
    return;
  }

  const deployColors = {
    'Done': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    'Regression Release': 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    'Waiting': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
  };
  const pentestColors = {
    'Done': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    'No Need': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    'Waiting': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
  };
  const canEditDeploy = canEditDeployItems();

  tbody.innerHTML = items.map((item, idx) => {
    const isDone = item.deploymentStatus === 'Done';
    const canStoreNow = canEditDeploy && isDone;
    const storeBtnClass = canStoreNow
      ? 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition cursor-pointer'
      : 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 opacity-75 cursor-not-allowed';
    const storeBtnTitle = !canEditDeploy
      ? 'Hanya Admin & AO yang dapat melakukan Store Item'
      : isDone
      ? 'Store Item: Simpan ke arsip & hilangkan dari daftar aktif'
      : 'Tersedia hanya jika Deployment Status sudah Done';

    return `
    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
      <td class="px-4 py-3 text-center font-semibold font-mono text-slate-500 dark:text-slate-400">${idx + 1}</td>
      <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">${escapeHtml(item.name)}</td>
      <td class="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</td>
      <td class="px-4 py-3 whitespace-nowrap font-semibold text-axis-600 dark:text-axis-400">${escapeHtml(item.release || '—')}</td>
      <td class="px-4 py-3 whitespace-nowrap">${renderJiraLink(item.jiraKey)}</td>
      <td class="px-4 py-3 whitespace-nowrap">
        <select ${canEditDeploy ? '' : 'disabled'} data-deploy-select-id="${escapeAttr(item.id)}" data-deploy-select-field="deploymentStatus" aria-label="Status deployment untuk ${escapeAttr(item.name)}"
          class="inline-select px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed ${deployColors[item.deploymentStatus] || deployColors['Waiting']}">
          <option value="Waiting" ${item.deploymentStatus === 'Waiting' ? 'selected' : ''}>Waiting</option>
          <option value="Regression Release" ${item.deploymentStatus === 'Regression Release' ? 'selected' : ''}>Regression Release</option>
          <option value="Done" ${item.deploymentStatus === 'Done' ? 'selected' : ''}>Done</option>
        </select>
      </td>
      <td class="px-4 py-3 whitespace-nowrap">
        <input type="date" ${canEditDeploy ? '' : 'disabled'} value="${escapeHtml(item.deploymentDate || '')}"
          data-deploy-date-id="${escapeAttr(item.id)}" aria-label="Tanggal deployment untuk ${escapeAttr(item.name)}"
          class="px-2.5 py-1 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed dark:[color-scheme:dark]" />
      </td>
      <td class="px-4 py-3 whitespace-nowrap">
        <select ${canEditDeploy ? '' : 'disabled'} data-deploy-select-id="${escapeAttr(item.id)}" data-deploy-select-field="pentestStatus" aria-label="Status pentest untuk ${escapeAttr(item.name)}"
          class="inline-select px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed ${pentestColors[item.pentestStatus] || pentestColors['Waiting']}">
          <option value="Waiting" ${item.pentestStatus === 'Waiting' ? 'selected' : ''}>Waiting</option>
          <option value="Done" ${item.pentestStatus === 'Done' ? 'selected' : ''}>Done</option>
          <option value="No Need" ${item.pentestStatus === 'No Need' ? 'selected' : ''}>No Need</option>
        </select>
      </td>
      <td class="px-4 py-3 text-right whitespace-nowrap">
        <div class="inline-flex items-center gap-1.5">
          <button type="button" ${canStoreNow ? '' : 'disabled'} data-action="store-deploy" data-id="${escapeAttr(item.id)}"
            class="${storeBtnClass}" title="${escapeAttr(storeBtnTitle)}">
            <i data-lucide="archive" class="w-3.5 h-3.5"></i>
            <span>Store Item</span>
          </button>
          ${canEditDeploy ? `
            <button type="button" data-action="restore-finished" data-id="${escapeAttr(item.id)}" aria-label="Kembalikan ${escapeAttr(item.name)} ke Sprint Backlog" class="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/50 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer" title="Kembalikan ke Sprint Backlog">
              <i data-lucide="undo-2" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" data-action="edit-finished" data-id="${escapeAttr(item.id)}" aria-label="Edit deployment item ${escapeAttr(item.name)}" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-axis-600 dark:hover:text-axis-300 cursor-pointer" title="Edit">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" data-action="delete-finished" data-id="${escapeAttr(item.id)}" aria-label="Hapus deployment item ${escapeAttr(item.name)}" class="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer" title="Delete">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');

  safeCreateIcons();
}
window.renderFinishedTable = renderFinishedTable;

window.storeDeployItem = async function(id) {
  if (!canEditDeployItems() || !db) {
    showToast('Hanya Admin & AO yang dapat melakukan Store Item.');
    return;
  }
  const item = deployItems.find(f => f.id === id);
  if (!item) return;

  if (item.deploymentStatus !== 'Done') {
    showToast('Store Item hanya aktif jika Deployment Status sudah Done.');
    return;
  }

  const backupItem = cloneData(item);
  const storedId = `stored_${item.id}_${Date.now()}`;
  const storedPayload = {
    ...backupItem,
    id: storedId,
    originalDeployId: item.id,
    storedAt: Date.now(),
    storedBy: currentUserProfile?.displayName || currentUserProfile?.email || 'Admin'
  };

  indicateSaving('Storing Item...');
  try {
    const batch = writeBatch(db);
    batch.set(docRef('stored_deploy_items', storedId), storedPayload);
    batch.delete(docRef('finished', id));
    await batch.commit();
    await recordActivity('STORE', item.jiraKey || item.sprint, item.name, 'menyimpan (Store) Deploy Item ke arsip');
    indicateSaved();

    let undone = false;
    showToast(`✅ "${item.name}" berhasil di-store & disimpan di arsip!`, {
      actionLabel: 'Undo',
      onAction: async () => {
        if (undone) return;
        undone = true;
        indicateSaving('Undoing...');
        try {
          const undoBatch = writeBatch(db);
          undoBatch.delete(docRef('stored_deploy_items', storedId));
          undoBatch.set(docRef('finished', backupItem.id), backupItem);
          await undoBatch.commit();
          await recordActivity('RESTORE', backupItem.jiraKey || backupItem.sprint, backupItem.name, 'membatalkan Store Item (Undo)');
          indicateSaved();
          showToast(`"${backupItem.name}" dikembalikan ke Deploy Items`);
        } catch (err) {
          console.error('Undo storeDeployItem error:', err);
          indicateSaveError(err);
        }
      },
      secondaryLabel: 'Lihat Archive',
      onSecondary: () => openStoredItemsModal()
    });
  } catch (e) {
    console.error('storeDeployItem error:', e);
    indicateSaveError(e);
  }
};

window.openStoredItemsModal = function() {
  renderStoredItemsModal();
  const modal = document.getElementById('storedItemsModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
  safeCreateIcons();
};

window.closeStoredItemsModal = function() {
  const modal = document.getElementById('storedItemsModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};

window.renderStoredItemsModal = function() {
  const tbody = document.getElementById('storedItemsTableBody');
  const countBadge = document.getElementById('storedModalCountBadge');
  const search = (document.getElementById('storedSearchInput')?.value || '').toLowerCase().trim();

  const filtered = storedDeployItems.filter(item => {
    if (!search) return true;
    const hay = [item.name, item.jiraKey, item.sprint, item.release, item.storedBy].join(' ').toLowerCase();
    return hay.includes(search);
  });

  if (countBadge) countBadge.textContent = `${storedDeployItems.length} Stored`;
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="px-6 py-10 text-center text-slate-400">Belum ada Deploy Item yang di-store di arsip.</td></tr>`;
    return;
  }

  const canRestore = canEditDeployItems();
  tbody.innerHTML = filtered.map((item, idx) => `
    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
      <td class="px-4 py-3 text-center font-semibold text-slate-400">${idx + 1}</td>
      <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">${escapeHtml(item.name)}</td>
      <td class="px-3 py-3 whitespace-nowrap">
        <div class="font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(item.sprint || '—')}</div>
        <div class="text-xs text-axis-600 dark:text-axis-400 font-bold">${escapeHtml(item.release || '—')}</div>
      </td>
      <td class="px-3 py-3 whitespace-nowrap">${renderJiraLink(item.jiraKey)}</td>
      <td class="px-3 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">${escapeHtml(item.deploymentDate || '—')}</td>
      <td class="px-3 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
        <div>${formatDateShort(item.storedAt)}</div>
        <div class="text-xs text-slate-500 dark:text-slate-400">oleh ${escapeHtml(item.storedBy || '-')}</div>
      </td>
      <td class="px-4 py-3 text-right whitespace-nowrap">
        ${canRestore ? `
          <button type="button" data-action="restore-stored" data-id="${escapeAttr(item.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 cursor-pointer" title="Kembalikan ke daftar aktif Deploy Items">
            <i data-lucide="undo-2" class="w-3 h-3"></i>
            <span>Restore</span>
          </button>
        ` : '<span class="text-xs text-slate-500 dark:text-slate-400">Archived</span>'}
      </td>
    </tr>`).join('');

  safeCreateIcons();
};

window.restoreStoredItem = async function(storedId) {
  if (!canEditDeployItems() || !db) return;
  const item = storedDeployItems.find(s => s.id === storedId);
  if (!item) return;

  const restoredId = item.originalDeployId || `f_${Date.now()}`;
  const { storedAt, storedBy, originalDeployId, ...cleanDeploy } = cloneData(item);
  cleanDeploy.id = restoredId;

  indicateSaving('Restoring Item...');
  try {
    const batch = writeBatch(db);
    batch.set(docRef('finished', restoredId), cleanDeploy);
    batch.delete(docRef('stored_deploy_items', storedId));
    await batch.commit();
    await recordActivity('RESTORE', item.jiraKey || item.sprint, item.name, 'mengembalikan item dari Stored Archive ke Deploy Items');
    indicateSaved();
    showToast(`"${item.name}" dikembalikan ke Deploy Items`);
  } catch (e) {
    console.error('restoreStoredItem error:', e);
    indicateSaveError(e);
  }
};

window.exportStoredItemsCSV = function() {
  const headers = ['No', 'Feature / Backlog Item', 'Sprint', 'Release Version', 'JIRA Key', 'Deployment Date', 'Pentest Status', 'Stored By', 'Stored At'];
  const rows = storedDeployItems.map((i, idx) => [
    idx + 1, i.name, i.sprint, i.release, i.jiraKey, i.deploymentDate, i.pentestStatus, i.storedBy || '', formatDateShort(i.storedAt)
  ]);
  const csvContent = '\uFEFF' + [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'axisnet_stored_deploy_archive.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Exported axisnet_stored_deploy_archive.csv');
};

window.openFinishedModal = function(id) {
  if (!canEditDeployItems()) {
    showToast('Hanya Admin & AO yang dapat menambah atau mengedit Deploy Items.');
    return;
  }
  const modal = document.getElementById('finishedModal');
  const title = document.getElementById('finishedModalTitle');
  if (id) {
    const item = deployItems.find(f => f.id === id);
    if (!item) return;
    title.textContent = 'Edit Deploy Item';
    document.getElementById('ff-id').value = item.id;
    document.getElementById('ff-name').value = item.name || '';
    document.getElementById('ff-sprint').value = item.sprint || '';
    document.getElementById('ff-release').value = item.release || '';
    document.getElementById('ff-jira').value = item.jiraKey || '';
    document.getElementById('ff-date').value = item.deploymentDate || '';
    document.getElementById('ff-deployStatus').value = item.deploymentStatus || 'Waiting';
    document.getElementById('ff-pentestStatus').value = item.pentestStatus || 'Waiting';
  } else {
    title.textContent = 'Add Deploy Item';
    document.getElementById('ff-id').value = '';
    document.getElementById('ff-name').value = '';
    document.getElementById('ff-sprint').value = getActiveSprintObj().name || 'Sprint 119';
    document.getElementById('ff-release').value = getDefaultNextReleaseVersion();
    document.getElementById('ff-jira').value = '';
    document.getElementById('ff-date').value = '';
    document.getElementById('ff-deployStatus').value = 'Waiting';
    document.getElementById('ff-pentestStatus').value = 'Waiting';
  }
  modal.classList.remove('hidden');
  modal.classList.add('flex');
};

window.closeFinishedModal = function() {
  const modal = document.getElementById('finishedModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.saveFinishedModal = async function(e) {
  e.preventDefault();
  if (!canEditDeployItems() || !db) return;
  const id = document.getElementById('ff-id').value;
  const payload = {
    name: document.getElementById('ff-name').value.trim(),
    sprint: document.getElementById('ff-sprint').value.trim(),
    release: document.getElementById('ff-release').value.trim(),
    jiraKey: document.getElementById('ff-jira').value.trim(),
    deploymentDate: document.getElementById('ff-date').value,
    deploymentStatus: document.getElementById('ff-deployStatus').value,
    pentestStatus: document.getElementById('ff-pentestStatus').value
  };

  indicateSaving('Saving Deploy Item...');
  try {
    if (id) {
      await setDoc(docRef('finished', id), { ...payload, updatedAt: Date.now() }, { merge: true });
      await recordActivity('UPDATE', payload.jiraKey || payload.sprint, payload.name, 'mengedit detail Deploy Item');
      showToast('Deploy item updated');
    } else {
      const newId = 'f_' + Date.now();
      await setDoc(docRef('finished', newId), { id: newId, order: getNextOrder(deployItems), ...payload, updatedAt: Date.now() });
      await recordActivity('CREATE', payload.jiraKey || payload.sprint, payload.name, 'menambahkan Deploy Item baru');
      showToast('New deploy item added');
    }
    indicateSaved();
    closeFinishedModal();
  } catch (err) {
    console.error('saveFinishedModal error:', err);
    indicateSaveError(err);
  }
};

// =========================================================================
// 16. RELEASE ITEMS TAB (AUTO FROM DONE FE BACKLOG + EDIT RELEASE VERSION)
// =========================================================================
function updateNextReleaseBanner() {
  const next = releaseVersions.find(r => r.isNextRelease) || releaseVersions[0];
  const badge = document.getElementById('nextReleaseBadge');
  if (badge && next) {
    badge.textContent = `Next Release: ${next.version}${next.targetMonth ? ` • ${next.targetMonth}` : ''}`;
  }
}

window.toggleAutoAssignNextRelease = function(checked) {
  autoAssignNextRelease = !!checked;
  showToast(checked ? `Item baru otomatis diarahkan ke ${getDefaultNextReleaseVersion()}` : 'Auto-assign Next Release dimatikan');
};

window.updateReleaseItemVersion = async function(relId, newVersion) {
  if (!canEditAllTabs() || !db) {
    showToast('Hanya Admin & AO yang dapat mengganti Release Version.');
    renderReleaseItemsView();
    return;
  }
  const relItem = releaseItems.find(r => r.id === relId);
  const oldVer = relItem ? relItem.releaseVersion : '';
  if (relItem) relItem.releaseVersion = newVersion;

  indicateSaving();
  try {
    await setDoc(docRef('release_items', relId), { releaseVersion: newVersion, updatedAt: Date.now() }, { merge: true });
    if (relItem && relItem.backlogId) {
      const linkedDeploy = deployItems.find(d => d.fromBacklog?.id === relItem.backlogId || (relItem.jiraKey && d.jiraKey === relItem.jiraKey && d.name === relItem.name));
      if (linkedDeploy) {
        await setDoc(docRef('finished', linkedDeploy.id), { release: newVersion, updatedAt: Date.now() }, { merge: true });
      }
    }
    if (relItem && oldVer !== newVersion) {
      await recordActivity('UPDATE', relItem.jiraKey || relItem.sprint, relItem.name, `mengubah Release Version: "${oldVer || '-'}" -> "${newVersion}"`);
    }
    indicateSaved();
    showToast(`Release Version diubah ke ${newVersion}`);
  } catch (e) {
    console.error('updateReleaseItemVersion error:', e);
    if (relItem) relItem.releaseVersion = oldVer;
    renderReleaseItemsView();
    indicateSaveError(e);
  }
};

window.handleReleaseNoteTyping = function(relId, value) {
  if (!canEditAllTabs() || !db) return;
  pendingReleaseNotesDraft[relId] = value;
  const item = releaseItems.find(r => r.id === relId);
  if (item) item.releaseNotes = value;

  indicateSaving('Auto-Saving...');
  if (releaseNoteTimers[relId]) clearTimeout(releaseNoteTimers[relId]);
  releaseNoteTimers[relId] = setTimeout(() => {
    flushReleaseNoteSave(relId);
  }, 600);
};

window.flushReleaseNoteSave = async function(relId, isBlur = false) {
  if (releaseNoteTimers[relId]) {
    clearTimeout(releaseNoteTimers[relId]);
    delete releaseNoteTimers[relId];
  }
  if (Object.prototype.hasOwnProperty.call(pendingReleaseNotesDraft, relId)) {
    const value = pendingReleaseNotesDraft[relId];
    const item = releaseItems.find(r => r.id === relId);
    const prevSaved = Object.prototype.hasOwnProperty.call(lastSavedReleaseNotes, relId)
      ? lastSavedReleaseNotes[relId]
      : '';
    if (value === prevSaved) {
      delete pendingReleaseNotesDraft[relId];
      indicateSaved();
    } else {
      try {
        if (item) item.releaseNotes = value;
        await setDoc(docRef('release_items', relId), { releaseNotes: value, updatedAt: Date.now() }, { merge: true });
        lastSavedReleaseNotes[relId] = value;
        if (pendingReleaseNotesDraft[relId] === value) {
          delete pendingReleaseNotesDraft[relId];
        }
        await recordActivity('NOTES', item?.jiraKey || item?.sprint || '', item?.name || '', 'memperbarui Release Notes');
        indicateSaved();
      } catch (e) {
        console.error('Release note save error:', e);
        indicateSaveError(e);
      }
    }
  }
  if (isBlur && pendingReleaseRerender) {
    pendingReleaseRerender = false;
    renderReleaseItemsView();
  }
};

window.removeReleaseItem = async function(relId) {
  if (!canEditAllTabs() || !db) return;
  indicateSaving('Removing...');
  try {
    if (releaseNoteTimers[relId]) {
      clearTimeout(releaseNoteTimers[relId]);
      delete releaseNoteTimers[relId];
    }
    delete pendingReleaseNotesDraft[relId];
    delete lastSavedReleaseNotes[relId];
    await deleteDoc(docRef('release_items', relId));
    indicateSaved();
    showToast('Item dihapus dari daftar Release Items');
  } catch (e) {
    console.error('removeReleaseItem error:', e);
    indicateSaveError(e);
  }
};

window.resetReleaseFilters = function() {
  const s = document.getElementById('releaseSearchInput');
  const v = document.getElementById('releaseVersionFilter');
  const p = document.getElementById('releasePlatformFilter');
  if (s) s.value = '';
  if (v) v.value = 'ALL';
  if (p) p.value = 'ALL';
  clearGlobalFilters();
};

function getFilteredReleaseItems() {
  const search = (document.getElementById('releaseSearchInput')?.value || '').toLowerCase().trim();
  const verFilter = document.getElementById('releaseVersionFilter')?.value || 'ALL';
  const platFilter = document.getElementById('releasePlatformFilter')?.value || 'ALL';

  return releaseItems.filter(item => {
    if (globalSprint !== 'ALL' && (item.sprint || '') !== globalSprint) return false;
    if (globalRelease !== 'ALL' && (item.releaseVersion || '') !== globalRelease) return false;
    if (verFilter !== 'ALL' && (item.releaseVersion || '') !== verFilter) return false;
    const plats = item.fePlatforms || [];
    if (platFilter === 'Android' && !plats.includes('Android')) return false;
    if (platFilter === 'iOS' && !plats.includes('iOS')) return false;
    if (platFilter === 'Both' && !(plats.includes('Android') && plats.includes('iOS'))) return false;
    if (search) {
      const hay = [item.name, item.jiraKey, item.sprint, item.releaseVersion, ...(item.feDevs || [])].join(' ').toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function renderReleaseItemsView() {
  const activeEl = document.activeElement;
  if (activeEl && activeEl.hasAttribute('data-release-note-id')) {
    pendingReleaseRerender = true;
    return;
  }

  const tbody = document.getElementById('releaseItemsTableBody');
  const cardsEl = document.getElementById('releaseSummaryCards');
  const filterSelect = document.getElementById('releaseVersionFilter');
  if (!tbody) return;

  const versionsList = releaseVersions.length > 0 ? releaseVersions : INITIAL_RELEASE_VERSIONS;
  const versionNames = new Set(versionsList.map(v => v.version));
  releaseItems.forEach(r => { if (r.releaseVersion) versionNames.add(r.releaseVersion); });
  const sortedVersionNames = Array.from(versionNames).sort(compareNaturalDesc);

  if (filterSelect) {
    const prevVal = filterSelect.value || 'ALL';
    filterSelect.innerHTML = `<option value="ALL">All Release Versions (${releaseItems.length})</option>` +
      sortedVersionNames.map(v => {
        const meta = versionsList.find(rv => rv.version === v);
        const cnt = releaseItems.filter(r => r.releaseVersion === v).length;
        return `<option value="${escapeAttr(v)}" ${prevVal === v ? 'selected' : ''}>${escapeHtml(v)}${meta?.targetMonth ? ` (${escapeHtml(meta.targetMonth)})` : ''} — ${cnt} items</option>`;
      }).join('');
  }

  if (cardsEl) {
    const nextVer = getDefaultNextReleaseVersion();
    const nextMeta = versionsList.find(v => v.version === nextVer);
    const nextCount = releaseItems.filter(r => r.releaseVersion === nextVer).length;
    const androCount = releaseItems.filter(r => (r.fePlatforms || []).includes('Android')).length;
    const iosCount = releaseItems.filter(r => (r.fePlatforms || []).includes('iOS')).length;

    cardsEl.innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-[11px] font-bold uppercase text-slate-400">Total FE Release Queue</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${releaseItems.length}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">Auto-synced dari Sprint Backlog Done</div>
      </div>
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-axis-200 dark:border-axis-800/70 p-4 shadow-sm">
        <div class="text-[11px] font-bold uppercase text-axis-600 dark:text-axis-400">Target ${escapeHtml(nextVer)}</div>
        <div class="mt-1 text-2xl font-extrabold text-axis-700 dark:text-axis-300">${nextCount}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(nextMeta?.targetMonth || 'Upcoming Release')}</div>
      </div>
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Android FE Scope</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${androCount}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">Items dengan pengerjaan Android</div>
      </div>
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-[11px] font-bold uppercase text-blue-600 dark:text-blue-400">iOS FE Scope</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${iosCount}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">Items dengan pengerjaan iOS</div>
      </div>
    `;
  }

  const filtered = getFilteredReleaseItems();

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center">
          <div class="max-w-md mx-auto space-y-2">
            <div class="text-sm font-bold text-slate-600 dark:text-slate-300">Belum ada FE Release Item di filter ini</div>
            <p class="text-xs text-slate-400">Ubah status item yang memiliki pengerjaan <strong>Android / iOS</strong> di tab <strong>Sprint Backlog</strong> menjadi <strong>Done</strong>, maka item tersebut akan otomatis muncul di sini.</p>
            <button type="button" onclick="resetReleaseFilters()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-axis-600 hover:bg-axis-700 text-white shadow-sm cursor-pointer transition">
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>Reset Filter Release</span>
            </button>
          </div>
        </td>
      </tr>`;
    safeCreateIcons();
    return;
  }

  const canEdit = canEditAllTabs();
  tbody.innerHTML = filtered.map((item, idx) => {
    const plats = item.fePlatforms || [];
    const platBadges = plats.map(p => p === 'Android'
      ? `<span class="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">🤖 Android</span>`
      : `<span class="px-2 py-0.5 rounded-md text-xs font-bold bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-800">🍎 iOS</span>`
    ).join(' ');

    const devsHtml = (item.feDevs && item.feDevs.length > 0)
      ? item.feDevs.map(d => `<span class="inline-block px-1.5 py-0.5 m-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(d)}</span>`).join('')
      : '<span class="text-xs text-slate-500 dark:text-slate-400">—</span>';

    return `
      <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-4 py-3 text-center font-semibold font-mono text-slate-500 dark:text-slate-400">${idx + 1}</td>
        <td class="px-4 py-3">
          <div class="font-semibold text-slate-900 dark:text-white leading-snug">${escapeHtml(item.name)}</div>
          ${item.jiraKey ? `<div class="mt-1">${renderJiraLink(item.jiraKey)}</div>` : ''}
        </td>
        <td class="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</td>
        <td class="px-3 py-3 whitespace-nowrap">${platBadges || '<span class="text-xs text-slate-500 dark:text-slate-400">FE</span>'}</td>
        <td class="px-3 py-3">${devsHtml}</td>
        <td class="px-3 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">${escapeHtml(item.category || 'Uncategorized')}</td>
        <td class="px-3 py-3 whitespace-nowrap">
          <select ${canEdit ? '' : 'disabled'} data-release-ver-id="${escapeAttr(item.id)}" aria-label="Versi release untuk ${escapeAttr(item.name)}"
            class="inline-select w-full px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-axis-50 dark:bg-axis-950/50 text-axis-800 dark:text-axis-200 border border-axis-200 dark:border-axis-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed">
            ${sortedVersionNames.map(v => {
              const meta = versionsList.find(rv => rv.version === v);
              return `<option value="${escapeAttr(v)}" ${item.releaseVersion === v ? 'selected' : ''}>${escapeHtml(v)}${meta?.targetMonth ? ` (${escapeHtml(meta.targetMonth)})` : ''}</option>`;
            }).join('')}
          </select>
        </td>
        <td class="px-3 py-3">
          <input type="text" ${canEdit ? '' : 'disabled'} value="${escapeAttr(item.releaseNotes || '')}" data-release-note-id="${escapeAttr(item.id)}" aria-label="Catatan release untuk ${escapeAttr(item.name)}" placeholder="Catatan release..."
            class="w-full px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75" />
        </td>
        <td class="px-4 py-3 text-right whitespace-nowrap">
          ${canEdit ? `
            <button type="button" data-action="remove-release" data-id="${escapeAttr(item.id)}" aria-label="Hapus ${escapeAttr(item.name)} dari Release Items" class="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer" title="Hapus dari Release Items">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          ` : `
            <span class="text-xs text-slate-500 dark:text-slate-400">View Only</span>
          `}
        </td>
      </tr>`;
  }).join('');

  safeCreateIcons();
}
window.renderReleaseItemsView = renderReleaseItemsView;

window.openReleaseVersionModal = function() {
  if (!canEditAllTabs()) {
    showToast('Hanya Admin & AO yang dapat mengelola Release Version.');
    return;
  }
  renderReleaseVersionModalList();
  const modal = document.getElementById('releaseVersionModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
  safeCreateIcons();
};

window.closeReleaseVersionModal = function() {
  const modal = document.getElementById('releaseVersionModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};

function renderReleaseVersionModalList() {
  const container = document.getElementById('releaseVersionList');
  if (!container) return;
  const list = releaseVersions.length > 0 ? releaseVersions : INITIAL_RELEASE_VERSIONS;
  container.innerHTML = list.map(rv => `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl border ${rv.isNextRelease ? 'bg-axis-50/80 dark:bg-axis-950/35 border-axis-300 dark:border-axis-700' : 'bg-white dark:bg-[#161d2e] border-slate-200 dark:border-slate-700'}">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">${escapeHtml(rv.version)}</span>
          ${rv.isNextRelease
            ? '<span class="px-2 py-0.5 rounded-md text-xs font-extrabold bg-axis-600 text-white">NEXT RELEASE DEFAULT</span>'
            : `<button type="button" data-rel-action="default" data-id="${escapeAttr(rv.id)}" class="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-axis-100 dark:hover:bg-axis-950/60 text-slate-700 dark:text-slate-200 cursor-pointer">Jadikan Next Release</button>`}
        </div>
        <div class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Target: <strong>${escapeHtml(rv.targetMonth || 'Belum ditentukan')}</strong></div>
      </div>
      <div class="flex items-center gap-2">
        <input type="text" value="${escapeAttr(rv.targetMonth || '')}" placeholder="Target bulan..." data-rel-target-id="${escapeAttr(rv.id)}" aria-label="Target bulan untuk ${escapeAttr(rv.version)}"
          class="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500" />
      </div>
    </div>
  `).join('');
}

window.handleAddReleaseVersion = async function(e) {
  e.preventDefault();
  if (!canEditAllTabs() || !db) return;
  const ver = (document.getElementById('newRelVersion')?.value || '').trim();
  const target = (document.getElementById('newRelTarget')?.value || '').trim();
  if (!ver) return;

  indicateSaving('Saving Release Version...');
  try {
    const existing = releaseVersions.find(r => r.version === ver);
    const docId = existing ? existing.id : sanitizeDocId(ver);
    await setDoc(docRef('release_versions', docId), {
      id: docId,
      version: ver,
      targetMonth: target,
      isNextRelease: existing ? existing.isNextRelease : (releaseVersions.length === 0)
    });

    document.getElementById('newRelVersion').value = '';
    document.getElementById('newRelTarget').value = '';
    indicateSaved();
    showToast(`Release ${ver} berhasil ditambahkan`);
  } catch (err) {
    console.error('handleAddReleaseVersion error:', err);
    indicateSaveError(err);
  }
};

window.setDefaultNextRelease = async function(id) {
  if (!canEditAllTabs() || !db) return;
  indicateSaving();
  try {
    const batch = writeBatch(db);
    const list = releaseVersions.length > 0 ? releaseVersions : INITIAL_RELEASE_VERSIONS;
    const targetRv = list.find(r => r.id === id);
    for (const rv of list) {
      batch.set(docRef('release_versions', rv.id), { ...rv, isNextRelease: rv.id === id }, { merge: true });
    }
    await batch.commit();
    indicateSaved();
    showToast(`Next Release default diatur ke ${targetRv?.version || id}`);
  } catch (e) {
    indicateSaveError(e);
  }
};

window.updateReleaseVersionTarget = async function(id, targetMonth) {
  if (!canEditAllTabs() || !db) return;
  indicateSaving();
  try {
    const rv = releaseVersions.find(r => r.id === id) || INITIAL_RELEASE_VERSIONS.find(r => r.id === id);
    await setDoc(docRef('release_versions', id), { ...(rv || { id, version: id }), targetMonth }, { merge: true });
    indicateSaved();
    showToast(`Target bulan ${rv?.version || id} diperbarui`);
  } catch (e) {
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
        <span class="font-mono text-xs font-bold text-axis-600 dark:text-axis-400 mr-1.5">${escapeHtml(item.jiraKey || 'NO-JIRA')}</span>
        <span class="font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(item.name)}</span>
      </div>
      <span class="shrink-0">${renderStatusBadge(item.overallStatus)}</span>
    </div>`).join('');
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
      Object.keys(noteTimers).forEach(k => { clearTimeout(noteTimers[k]); delete noteTimers[k]; });
      Object.keys(releaseNoteTimers).forEach(k => { clearTimeout(releaseNoteTimers[k]); delete releaseNoteTimers[k]; });
      Object.keys(pendingNotesDraft).forEach(k => delete pendingNotesDraft[k]);
      Object.keys(pendingReleaseNotesDraft).forEach(k => delete pendingReleaseNotesDraft[k]);
      Object.keys(lastSavedNotes).forEach(k => delete lastSavedNotes[k]);
      Object.keys(lastSavedReleaseNotes).forEach(k => delete lastSavedReleaseNotes[k]);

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
            <div class="font-bold text-slate-900 dark:text-white">${escapeHtml(b.jiraKey || 'NO-JIRA')} — ${escapeHtml(b.name)}</div>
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
              <div>
                <span class="font-mono text-[11px] font-bold text-axis-600 dark:text-axis-400">${escapeHtml(i.jiraKey || '—')}</span>
                <span class="font-semibold text-slate-800 dark:text-slate-100 ml-1">${escapeHtml(i.name)}</span>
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
    `📋 *AXISNET DAILY STANDUP (10:30 WIB)*`,
    `Active Sprint: ${activeSp.name} (${formatSprintDateIndo(activeSp.startDate)} – ${formatSprintDateIndo(activeSp.endDate)})`,
    `Filter Scope: ${globalSprint} | Version: ${globalRelease}`,
    `Total Active: ${items.length} | In Progress: ${inProgress.length} | Blockers/Hold: ${blockers.length}`,
    ``,
    `⚠️ *BLOCKERS & HOLD:*`,
    ...(blockers.length ? blockers.map(b => `• [${b.jiraKey || 'N/A'}] ${b.name} — ${b.notes || b.overallStatus}`) : ['• None']),
    ``,
    `🚀 *IN PROGRESS:*`,
    ...inProgress.map(i => `• [${i.jiraKey || 'N/A'}] ${i.name}`)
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
    rows = getFilteredReleaseItems().map((i, idx) => [
      idx + 1, i.name, i.sprint, i.jiraKey, (i.fePlatforms || []).join(', '), (i.feDevs || []).join(', '), i.category, i.releaseVersion, i.releaseNotes
    ]);
  } else {
    filename = 'axisnet_sprint_backlog.csv';
    headers = ['No', 'Feature / Backlog Item', 'Sprint', 'Release', 'UI Designer', 'Figma Status', 'Figma URL', 'JIRA Key', 'Category', 'Andro Pts', 'Andro Dev', 'Andro Status', 'iOS Pts', 'iOS Dev', 'iOS Status', 'BE Pts', 'BE Dev', 'BE Status', 'QA Pts', 'QA Dev', 'QA Status', 'Overall Status', 'Notes'];
    rows = getFilteredBacklog().map((i, idx) => [
      idx + 1, i.name, i.sprint, i.release, i.uiDesigner, isFigmaNeeded(i) ? 'Need' : 'No Need', i.figmaUrl || '', i.jiraKey, i.category,
      i.androPts, (i.androDev || []).join(', '), i.androStatus,
      i.iosPts, (i.iosDev || []).join(', '), i.iosStatus,
      i.bePts, (i.beDev || []).join(', '), i.beStatus,
      i.qaPts, (i.qaDev || []).join(', '), i.qaStatus,
      i.overallStatus, i.notes
    ]);
  }

  const csvContent = '\uFEFF' + [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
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
  if (activeTab === 'dashboard' && dashboardInitialized) renderDashboard();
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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttr(str) {
  return escapeHtml(str);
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
    closeFinishedModal();
    closeSprintSettingsModal();
    closeReleaseVersionModal();
    closeStandupModal();
    closeCarryOverModal();
    closeJiraSettingsModal();
    closeStoredItemsModal();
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
    drillDownKPI(target.getAttribute('data-kpi-drill'));
    return;
  }
  if (target.hasAttribute('data-drill-category')) {
    drillDownCategory(target.getAttribute('data-drill-category'));
    return;
  }
  if (target.hasAttribute('data-drill-status')) {
    drillDownStatus(target.getAttribute('data-drill-status'));
    return;
  }
  if (target.hasAttribute('data-pic-card')) {
    filterBacklogByPic(target.getAttribute('data-pic-card'));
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
    jumpToBacklogItem(target.getAttribute('data-jump-backlog'));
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
  else if (action === 'store-deploy') storeDeployItem(id);
  else if (action === 'restore-stored') restoreStoredItem(id);
  else if (action === 'restore-finished') restoreFinishedToBacklog(id);
  else if (action === 'edit-finished') openFinishedModal(id);
  else if (action === 'delete-finished') confirmDeleteFinished(id);
  else if (action === 'remove-release') {
    const relItem = releaseItems.find(r => r.id === id);
    openConfirmModal('Hapus Release Item', `Hapus "${relItem?.name || 'item ini'}" dari daftar Release Items?`, 'Hapus', () => removeReleaseItem(id));
  }

  const adminAct = target.getAttribute('data-admin-action');
  const email = target.getAttribute('data-email');
  if (adminAct === 'approve') approveUserWithRole(email, target.getAttribute('data-role') || 'dev');
  else if (adminAct === 'reject') {
    openConfirmModal('Tolak / Revoke Akses', `Tolak atau cabut akses dashboard untuk ${email}?`, 'Revoke', () => rejectUser(email));
  } else if (adminAct === 'relogin') {
    openConfirmModal('Paksa Login Ulang', `Paksa ${email} melakukan login ulang pada akses berikutnya?`, 'Paksa Re-login', () => forceUserRelogin(email));
  } else if (adminAct === 'resend-email') resendApprovalEmail(email);

  if (target.getAttribute('data-sprint-action') === 'activate') {
    setActiveSprint(target.getAttribute('data-id'));
  }
  if (target.getAttribute('data-rel-action') === 'default') {
    setDefaultNextRelease(target.getAttribute('data-id'));
  }
});

document.addEventListener('change', (e) => {
  const target = e.target;
  if (target.hasAttribute('data-pts-id')) {
    const pts = Math.max(0, Math.min(100, Number(target.value) || 0));
    target.value = pts;
    updateBacklogField(target.getAttribute('data-pts-id'), target.getAttribute('data-pts-field'), pts);
  } else if (target.hasAttribute('data-select-id')) {
    updateBacklogField(target.getAttribute('data-select-id'), target.getAttribute('data-select-field'), target.value);
  } else if (target.hasAttribute('data-figma-status-id')) {
    updateFigmaStatus(target.getAttribute('data-figma-status-id'), target.value === 'need');
  } else if (target.hasAttribute('data-deploy-select-id')) {
    updateFinishedField(target.getAttribute('data-deploy-select-id'), target.getAttribute('data-deploy-select-field'), target.value);
  } else if (target.hasAttribute('data-deploy-date-id')) {
    updateFinishedField(target.getAttribute('data-deploy-date-id'), 'deploymentDate', target.value);
  } else if (target.hasAttribute('data-release-ver-id')) {
    updateReleaseItemVersion(target.getAttribute('data-release-ver-id'), target.value);
  } else if (target.hasAttribute('data-admin-role-email')) {
    changeUserRole(target.getAttribute('data-admin-role-email'), target.value);
  } else if (target.hasAttribute('data-sprint-date')) {
    updateSprintDates(target.getAttribute('data-id'), target.getAttribute('data-sprint-date'), target.value);
  } else if (target.hasAttribute('data-rel-target-id')) {
    updateReleaseVersionTarget(target.getAttribute('data-rel-target-id'), target.value);
  }
});

document.addEventListener('input', (e) => {
  const target = e.target;
  if (target.hasAttribute('data-backlog-note-id')) {
    handleNoteTyping(target.getAttribute('data-backlog-note-id'), target.value);
  } else if (target.hasAttribute('data-release-note-id')) {
    handleReleaseNoteTyping(target.getAttribute('data-release-note-id'), target.value);
  }
});

document.addEventListener('focusout', (e) => {
  const target = e.target;
  if (target.hasAttribute('data-backlog-note-id')) {
    flushNoteSave(target.getAttribute('data-backlog-note-id'), true);
  } else if (target.hasAttribute('data-release-note-id')) {
    flushReleaseNoteSave(target.getAttribute('data-release-note-id'), true);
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

bindGlobalBrandingControls();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => bootstrapFirebaseAuth());
} else {
  bootstrapFirebaseAuth();
}
