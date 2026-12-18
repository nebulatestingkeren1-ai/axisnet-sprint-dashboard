// =========================================================================
// AXISNET SPRINT DASHBOARD — PURE UTILITIES, CSV/JIRA PARSER & SANITIZERS
// =========================================================================

export const VALID_CATEGORIES = ['Uncategorized', 'New Feature', 'Improvement', 'Tech Debt', 'Bugfix'];
export const VALID_DEV_STATUSES = ['N/A', 'To Do', 'In Progress', 'Selftest', 'Waiting', 'Done'];
export const VALID_OVERALL_STATUSES = ['To Do', 'In Progress', 'Done', 'Hold'];
export const VALID_DEPLOY_STATUSES = ['Waiting', 'Regression Release', 'Done'];
export const VALID_PENTEST_STATUSES = ['Waiting', 'Done', 'No Need'];
export const VALID_UI_STYLES = ['glass', 'linear', 'vibrant'];
export const VALID_UI_ACCENTS = ['violet', 'ocean', 'emerald', 'coral', 'amber'];
export const VALID_DOODLE_MODES = [
  'auto', 'default', 'new_year', 'imlek', 'valentine', 'ramadan',
  'nyepi', 'idul_fitri', 'kartini', 'waisak', 'idul_adha',
  'independence', 'batik', 'halloween', 'christmas', 'celebration'
];

export function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function escapeAttr(str) {
  return escapeHtml(str);
}

export function csvEscape(cell) {
  return `"${String(cell ?? '').replace(/"/g, '""')}"`;
}

export function formatLocalIsoDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextOrder(items) {
  return Math.max(0, ...items.map(i => Number(i.order) || 0)) + 1;
}

export function isBlockerItem(item) {
  if (!item) return false;
  return item.overallStatus === 'Hold' || Boolean(item.notes && /waiting|nunggu|blocker|hold/i.test(item.notes));
}

export function sanitizeDocId(raw) {
  return String(raw || '').trim().replace(/[\/#?[\]]+/g, '_').slice(0, 120) || `doc_${Date.now()}`;
}

export function sanitizeHttpUrl(url) {
  const val = String(url || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val.slice(0, 1000);
  return '';
}

export function normalizeFigmaUrlInput(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(val) && /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[\/?#].*)?$/i.test(val)) {
    return sanitizeHttpUrl(`https://${val}`);
  }
  return sanitizeHttpUrl(val);
}

export function isFigmaNeeded(item) {
  return Boolean(item?.figma) || Boolean(sanitizeHttpUrl(item?.figmaUrl));
}

export function normalizeJiraUrlInput(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  const httpUrl = sanitizeHttpUrl(val);
  if (httpUrl) return httpUrl;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(val) && /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\//i.test(val)) {
    return sanitizeHttpUrl(`https://${val}`);
  }
  return '';
}

const JIRA_ISSUE_KEY_EXACT = /^[A-Z][A-Z0-9_]{1,15}-\d+$/i;
const JIRA_IGNORED_PREFIXES = /^(?:comment|utf|iso|sha|http|tls|v)$/i;

function findJiraIssueKeyInText(text) {
  const str = String(text || '');
  if (!str) return '';
  const nsaMatch = str.match(/\b(NSA-\d+)\b/i);
  if (nsaMatch) return nsaMatch[1].toUpperCase();
  const matches = str.match(/\b([A-Z][A-Z0-9]{1,15}-\d+)\b/gi) || [];
  for (const m of matches) {
    const prefix = m.split('-')[0];
    if (!JIRA_IGNORED_PREFIXES.test(prefix)) return m.toUpperCase();
  }
  return '';
}

export function extractJiraDisplayKey(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';

  const normalizedUrl = normalizeJiraUrlInput(val);
  if (normalizedUrl) {
    try {
      const url = new URL(normalizedUrl);
      for (const param of ['selectedIssue', 'issueKey', 'issue', 'key']) {
        const candidate = (url.searchParams.get(param) || '').trim();
        if (JIRA_ISSUE_KEY_EXACT.test(candidate)) return candidate.toUpperCase();
      }
      let decodedPath = url.pathname;
      try { decodedPath = decodeURIComponent(url.pathname); } catch (e) {}
      const segments = decodedPath.split('/').map(s => s.trim()).filter(Boolean);
      for (let i = 0; i < segments.length - 1; i++) {
        const seg = segments[i].toLowerCase();
        if ((seg === 'browse' || seg === 'issues') && JIRA_ISSUE_KEY_EXACT.test(segments[i + 1])) {
          return segments[i + 1].toUpperCase();
        }
      }
      for (let i = segments.length - 1; i >= 0; i--) {
        if (JIRA_ISSUE_KEY_EXACT.test(segments[i])) {
          return segments[i].toUpperCase();
        }
      }
      let decodedSearch = url.search;
      try { decodedSearch = decodeURIComponent(url.search); } catch (e) {}
      const pathSearchHit = findJiraIssueKeyInText(`${decodedPath} ${decodedSearch}`);
      if (pathSearchHit) return pathSearchHit;

      let decodedHash = url.hash;
      try { decodedHash = decodeURIComponent(url.hash); } catch (e) {}
      const hashHit = findJiraIssueKeyInText(decodedHash);
      if (hashHit) return hashHit;

      const host = (url.hostname || '').replace(/^www\./i, '');
      if (!host) return 'JIRA Link';
      return host.length > 22 ? `${host.slice(0, 21)}…` : host;
    } catch (e) {
      return 'JIRA Link';
    }
  }

  if (JIRA_ISSUE_KEY_EXACT.test(val)) return val.toUpperCase();
  if (val.length <= 24) return val;
  const matched = findJiraIssueKeyInText(val);
  if (matched) return matched;
  return `${val.slice(0, 21)}…`;
}

export function compareNaturalDesc(a, b) {
  return String(b || '').localeCompare(String(a || ''), undefined, { numeric: true, sensitivity: 'base' });
}

export function withTimeout(promise, ms, timeoutMessage = 'Request timed out.') {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(timeoutMessage)), ms))
  ]);
}

export function getDeviceInfo() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Safari';
  if (/Mac/i.test(ua)) return 'macOS Browser';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  if (/Linux/i.test(ua)) return 'Linux Browser';
  return 'Web Browser';
}

export function getInitials(name) {
  const clean = String(name || 'U').trim();
  if (!clean) return 'U';
  const parts = clean.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function formatDateShort(ts) {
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

export function formatSprintDateIndo(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getRemainingDays(expiresAt) {
  if (!expiresAt) return 0;
  const diff = expiresAt - Date.now();
  return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

const DS_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatDsDateStamp(date = new Date()) {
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

const MONTH_NAME_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export function getTodayWibIsoDate(date = new Date()) {
  const safe = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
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
    if (map.year && map.month && map.day) {
      return `${map.year}-${map.month}-${map.day}`;
    }
  } catch (e) {}
  const wib = new Date(safe.getTime() + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const ID_DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatTodayWibIndo(date = new Date()) {
  const iso = getTodayWibIsoDate(date);
  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${ID_DAY_NAMES[weekday]}, ${d} ${DS_MONTH_SHORT[m - 1]} ${y}`;
}

export function diffDaysIso(fromIso, toIso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fromIso || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(toIso || ''))) {
    return null;
  }
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function isReleaseDatePassed(rv, todayIso = getTodayWibIsoDate()) {
  const relDate = String(rv?.releaseDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(relDate)) return false;
  return todayIso > relDate;
}

export function formatMonthYearFromIso(dateStr) {
  const s = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const [y, m] = s.split('-').map(Number);
  if (m < 1 || m > 12) return '';
  return `${MONTH_NAME_EN[m - 1]} ${y}`;
}

export function formatNextMonthFromIso(dateStr) {
  const s = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const [y, m] = s.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return `${MONTH_NAME_EN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function incrementReleaseVersion(versionStr) {
  const str = String(versionStr || '').trim() || 'v.11.4';
  if (/(\d+)$/.test(str)) {
    return str.replace(/(\d+)$/, (_, n) => String(Number(n) + 1));
  }
  return `${str} (Next)`;
}

export function resolveActiveReleaseSchedule(releaseVersions, todayIso = getTodayWibIsoDate()) {
  const list = Array.isArray(releaseVersions) ? releaseVersions.filter(Boolean) : [];
  if (list.length === 0) {
    return {
      activeRelease: null,
      previousRelease: null,
      rolledOver: false,
      autoCreatedRelease: null,
      todayIso
    };
  }

  const storedNext = list.find(r => r.isNextRelease) || list[0];
  if (!storedNext || !isReleaseDatePassed(storedNext, todayIso)) {
    return {
      activeRelease: storedNext,
      previousRelease: null,
      rolledOver: false,
      autoCreatedRelease: null,
      todayIso
    };
  }

  const hasIsoDate = (r) => Boolean(r?.releaseDate && /^\d{4}-\d{2}-\d{2}$/.test(r.releaseDate));
  const upcoming = list.filter(r => r.id !== storedNext.id && !isReleaseDatePassed(r, todayIso));
  const sortUpcomingAsc = (a, b) => {
    const da = hasIsoDate(a) ? a.releaseDate : '';
    const db = hasIsoDate(b) ? b.releaseDate : '';
    if (da && db && da !== db) return da.localeCompare(db);
    return compareNaturalDesc(b.version, a.version);
  };

  const newerUpcoming = upcoming.filter(r =>
    (hasIsoDate(r) && r.releaseDate > storedNext.releaseDate) ||
    compareNaturalDesc(r.version, storedNext.version) < 0
  );

  if (newerUpcoming.length > 0) {
    const nextRel = [...newerUpcoming].sort(sortUpcomingAsc)[0];
    return {
      activeRelease: nextRel,
      previousRelease: storedNext,
      rolledOver: true,
      autoCreatedRelease: null,
      todayIso
    };
  }

  const datedUpcoming = upcoming.filter(hasIsoDate);
  if (datedUpcoming.length > 0) {
    const nextRel = [...datedUpcoming].sort(sortUpcomingAsc)[0];
    return {
      activeRelease: nextRel,
      previousRelease: storedNext,
      rolledOver: true,
      autoCreatedRelease: null,
      todayIso
    };
  }

  const highestVer = [...list].sort((a, b) => compareNaturalDesc(a.version, b.version))[0]?.version || storedNext.version;
  let candidateVer = incrementReleaseVersion(highestVer);
  const existingIds = new Set(list.map(r => r.id));
  const existingVers = new Set(list.map(r => String(r.version || '').toLowerCase()));
  while (existingVers.has(candidateVer.toLowerCase()) || existingIds.has(sanitizeDocId(candidateVer))) {
    candidateVer = incrementReleaseVersion(candidateVer);
  }
  const autoCreatedRelease = {
    id: sanitizeDocId(candidateVer),
    version: candidateVer,
    targetMonth: formatNextMonthFromIso(storedNext.releaseDate),
    releaseDate: '',
    isNextRelease: true
  };

  return {
    activeRelease: autoCreatedRelease,
    previousRelease: storedNext,
    rolledOver: true,
    autoCreatedRelease,
    todayIso
  };
}

export function normalizeRole(role) {
  const r = String(role || 'dev').toLowerCase().trim();
  if (r === 'admin' || r === 'ao' || r === 'dev') return r;
  return 'dev';
}

export function getRoleLabel(role) {
  const r = normalizeRole(role);
  if (r === 'admin') return 'Admin (PM)';
  if (r === 'ao') return 'AO';
  return 'Dev';
}

// -------------------------------------------------------------------------
// RFC-4180 CSV PARSER & JIRA / BACKLOG ROW MAPPER
// -------------------------------------------------------------------------
export function parseCsvText(rawText) {
  const text = String(rawText ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes || field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter(r => r.some(cell => String(cell ?? '').trim() !== ''));
}

function clampPts(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(100, Math.round(n * 100) / 100);
}

function sanitizeDevList(val) {
  const rawArr = Array.isArray(val)
    ? val
    : String(val || '').split(/[,;|]+/);
  const seen = new Set();
  const out = [];
  for (const entry of rawArr) {
    const clean = String(entry || '').trim().slice(0, 60);
    if (!clean || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
    if (out.length >= 8) break;
  }
  while (out.join(',').length > 500 && out.length > 0) {
    out.pop();
  }
  return out;
}

function mapImportedCategory(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 'Uncategorized';
  if (s === 'new feature' || s === 'story' || s === 'feature' || s === 'epic') return 'New Feature';
  if (s === 'improvement' || s === 'enhancement' || s === 'task' || s === 'sub-task') return 'Improvement';
  if (s === 'tech debt' || s === 'technical debt' || s === 'chore') return 'Tech Debt';
  if (s === 'bugfix' || s === 'bug' || s === 'defect' || s === 'incident') return 'Bugfix';
  return 'Uncategorized';
}

function mapImportedDevStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'n/a' || s === '-') return 'N/A';
  if (s === 'done' || s === 'resolved' || s === 'closed' || s === 'completed') return 'Done';
  if (s === 'selftest' || s === 'self test' || s === 'review' || s === 'code review') return 'Selftest';
  if (s === 'waiting' || s === 'wait' || s === 'qa waiting' || s === 'ready for qa') return 'Waiting';
  if (s === 'in progress' || s === 'in-progress' || s === 'progress' || s === 'doing' || s === 'active') return 'In Progress';
  if (s === 'to do' || s === 'todo' || s === 'open' || s === 'backlog') return 'To Do';
  return 'N/A';
}

function mapImportedOverallStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'done' || s === 'resolved' || s === 'closed' || s === 'completed') return 'Done';
  if (s === 'in progress' || s === 'in-progress' || s === 'progress' || s === 'doing' || s === 'in review' || s === 'qa') return 'In Progress';
  if (s === 'hold' || s === 'blocked' || s === 'on hold' || s === 'blocker') return 'Hold';
  return 'To Do';
}

function mapImportedDate(val) {
  const s = String(val || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function mapImportedFigmaBool(rawStatus, cleanUrl) {
  if (typeof rawStatus === 'boolean') return rawStatus || Boolean(cleanUrl);
  const s = String(rawStatus || '').trim().toLowerCase();
  if (cleanUrl) return true;
  return s === 'need' || s === 'yes' || s === 'true' || s === '1' || s === 'ya';
}

export function mapCsvRowsToBacklogItems(rows, options = {}) {
  if (!Array.isArray(rows) || rows.length < 2) {
    return { items: [], skippedDuplicates: [], invalidRows: [] };
  }

  const headers = rows[0].map(h => String(h || '').trim().toLowerCase());
  const findColIdx = (candidates) => {
    for (const c of candidates) {
      const idx = headers.findIndex(h => h === c || h.replace(/\s+/g, ' ') === c);
      if (idx !== -1) return idx;
    }
    for (const c of candidates) {
      const idx = headers.findIndex(h => h.includes(c));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const col = {
    name: findColIdx(['feature / backlog item', 'summary', 'feature', 'title', 'name', 'backlog item']),
    jiraKey: findColIdx(['jira key', 'issue key', 'jira', 'key']),
    sprint: findColIdx(['sprint']),
    release: findColIdx(['fix version/s', 'fix versions', 'release version', 'release']),
    uiDesigner: findColIdx(['ui designer', 'designer']),
    figmaStatus: findColIdx(['figma status', 'figma']),
    figmaUrl: findColIdx(['figma url', 'figma link']),
    category: findColIdx(['category', 'issue type', 'type']),
    androPts: findColIdx(['andro pts', 'android pts']),
    androDev: findColIdx(['andro dev', 'android dev']),
    androStatus: findColIdx(['andro status', 'android status']),
    iosPts: findColIdx(['ios pts']),
    iosDev: findColIdx(['ios dev']),
    iosStatus: findColIdx(['ios status']),
    bePts: findColIdx(['be pts', 'backend pts']),
    beDev: findColIdx(['be dev', 'backend dev']),
    beStatus: findColIdx(['be status', 'backend status']),
    qaPts: findColIdx(['qa pts']),
    qaDev: findColIdx(['qa dev']),
    qaStatus: findColIdx(['qa status']),
    overallStatus: findColIdx(['overall status', 'status']),
    notes: findColIdx(['notes', 'standup notes', 'description']),
    storyPoints: findColIdx(['custom field (story points)', 'story points', 'points'])
  };

  const normalizeJiraDedupeKey = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return '';
    return (extractJiraDisplayKey(s) || s).toUpperCase();
  };
  const existingKeys = new Set(
    (options.existingItems || [])
      .map(i => normalizeJiraDedupeKey(i.jiraKey))
      .filter(Boolean)
  );
  const seenImportedKeys = new Set();
  const skipDuplicates = options.skipDuplicates !== false;
  const defaultSprint = String(options.defaultSprint || '').trim().slice(0, 100);
  const defaultRelease = String(options.defaultRelease || '').trim().slice(0, 100);
  let nextOrder = Math.max(1, Number(options.startOrder) || 1);
  const tsBase = Date.now();

  const items = [];
  const skippedDuplicates = [];
  const invalidRows = [];

  for (let rIdx = 1; rIdx < rows.length; rIdx++) {
    const r = rows[rIdx];
    const cell = (idx) => (idx >= 0 && idx < r.length ? String(r[idx] ?? '').trim() : '');
    const rawName = cell(col.name);
    if (!rawName) {
      invalidRows.push({ rowNumber: rIdx + 1, reason: 'Nama feature / Summary kosong' });
      continue;
    }

    const jiraKey = cell(col.jiraKey).slice(0, 200);
    const upperKey = normalizeJiraDedupeKey(jiraKey);
    if (skipDuplicates && upperKey && (existingKeys.has(upperKey) || seenImportedKeys.has(upperKey))) {
      skippedDuplicates.push({ rowNumber: rIdx + 1, jiraKey, name: rawName });
      continue;
    }
    if (upperKey) seenImportedKeys.add(upperKey);

    const rawFigmaUrl = cell(col.figmaUrl);
    const cleanFigmaUrl = normalizeFigmaUrlInput(rawFigmaUrl);
    const needFigma = mapImportedFigmaBool(cell(col.figmaStatus), cleanFigmaUrl);
    const genericPts = clampPts(cell(col.storyPoints));

    let androPts = clampPts(cell(col.androPts));
    let iosPts = clampPts(cell(col.iosPts));
    let bePts = clampPts(cell(col.bePts));
    let qaPts = clampPts(cell(col.qaPts));
    if (genericPts > 0 && androPts === 0 && iosPts === 0 && bePts === 0 && qaPts === 0) {
      if (/\[\s*be\s*\]/i.test(rawName)) bePts = genericPts;
      else if (/\[\s*ios\s*\]/i.test(rawName)) iosPts = genericPts;
      else if (/\[\s*qa\s*\]/i.test(rawName)) qaPts = genericPts;
      else androPts = genericPts;
    }

    const id = `imp_${tsBase}_${rIdx}_${Math.random().toString(36).slice(2, 6)}`;
    const item = sanitizeBacklogDoc({
      id,
      order: nextOrder++,
      name: rawName,
      sprint: cell(col.sprint) || defaultSprint,
      release: cell(col.release) || defaultRelease,
      uiDesigner: cell(col.uiDesigner) || 'N/A',
      jiraKey,
      figma: needFigma,
      figmaUrl: cleanFigmaUrl,
      category: mapImportedCategory(cell(col.category)),
      androPts,
      androDev: sanitizeDevList(cell(col.androDev)),
      androStatus: mapImportedDevStatus(cell(col.androStatus)),
      iosPts,
      iosDev: sanitizeDevList(cell(col.iosDev)),
      iosStatus: mapImportedDevStatus(cell(col.iosStatus)),
      bePts,
      beDev: sanitizeDevList(cell(col.beDev)),
      beStatus: mapImportedDevStatus(cell(col.beStatus)),
      qaPts,
      qaDev: sanitizeDevList(cell(col.qaDev)),
      qaStatus: mapImportedDevStatus(cell(col.qaStatus)),
      overallStatus: mapImportedOverallStatus(cell(col.overallStatus)),
      notes: cell(col.notes),
      updatedAt: tsBase
    }, id);

    items.push(item);
  }

  return { items, skippedDuplicates, invalidRows };
}

// -------------------------------------------------------------------------
// SCHEMA SANITIZERS (100% ALIGNED WITH firestore.rules)
// -------------------------------------------------------------------------
export function sanitizeBacklogDoc(raw, fallbackId = '') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const docId = String(src.id || fallbackId || `b_${Date.now()}`).trim().slice(0, 128) || `b_${Date.now()}`;
  const orderNum = Number(src.order);
  const safeOrder = Number.isFinite(orderNum) ? Math.max(0, Math.min(1000000, orderNum)) : 1;
  const name = String(src.name || 'Untitled Backlog Item').trim().slice(0, 500) || 'Untitled Backlog Item';
  const cleanFigmaUrl = normalizeFigmaUrlInput(src.figmaUrl);
  const figmaNeeded = Boolean(src.figma) || Boolean(cleanFigmaUrl);

  const out = {
    id: docId,
    order: safeOrder,
    name,
    sprint: String(src.sprint || '').trim().slice(0, 100),
    release: String(src.release || '').trim().slice(0, 100),
    uiDesigner: String(src.uiDesigner ?? 'N/A').trim().slice(0, 60) || 'N/A',
    jiraKey: String(src.jiraKey || '').trim().slice(0, 200),
    figma: figmaNeeded,
    figmaUrl: figmaNeeded ? cleanFigmaUrl : '',
    category: VALID_CATEGORIES.includes(src.category) ? src.category : 'Uncategorized',
    androPts: clampPts(src.androPts),
    androDev: sanitizeDevList(src.androDev),
    androStatus: VALID_DEV_STATUSES.includes(src.androStatus) ? src.androStatus : 'N/A',
    iosPts: clampPts(src.iosPts),
    iosDev: sanitizeDevList(src.iosDev),
    iosStatus: VALID_DEV_STATUSES.includes(src.iosStatus) ? src.iosStatus : 'N/A',
    bePts: clampPts(src.bePts),
    beDev: sanitizeDevList(src.beDev),
    beStatus: VALID_DEV_STATUSES.includes(src.beStatus) ? src.beStatus : 'N/A',
    qaPts: clampPts(src.qaPts),
    qaDev: sanitizeDevList(src.qaDev),
    qaStatus: VALID_DEV_STATUSES.includes(src.qaStatus) ? src.qaStatus : 'N/A',
    overallStatus: VALID_OVERALL_STATUSES.includes(src.overallStatus) ? src.overallStatus : 'To Do',
    notes: String(src.notes || '').slice(0, 5000)
  };

  if (typeof src.isCarryOver === 'boolean') out.isCarryOver = src.isCarryOver;
  if (typeof src.carriedFromSprint === 'string') out.carriedFromSprint = src.carriedFromSprint.slice(0, 100);
  if (Number.isInteger(src.updatedAt) && src.updatedAt >= 0) out.updatedAt = src.updatedAt;
  return out;
}

export function sanitizeFromBacklogSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const full = sanitizeBacklogDoc(raw, raw.id || 'snap');
  delete full.figmaUrl;
  full.figmaUrl = normalizeFigmaUrlInput(raw.figmaUrl);
  return full;
}

export function sanitizeFinishedDoc(raw, fallbackId = '') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const docId = String(src.id || fallbackId || `f_${Date.now()}`).trim().slice(0, 128) || `f_${Date.now()}`;
  const orderNum = Number(src.order);
  const out = {
    id: docId,
    order: Number.isFinite(orderNum) ? Math.max(0, Math.min(1000000, orderNum)) : 1,
    name: String(src.name || 'Untitled Deploy Item').trim().slice(0, 500) || 'Untitled Deploy Item',
    sprint: String(src.sprint || '').trim().slice(0, 100),
    release: String(src.release || '').trim().slice(0, 100),
    jiraKey: String(src.jiraKey || '').trim().slice(0, 200),
    deploymentStatus: VALID_DEPLOY_STATUSES.includes(src.deploymentStatus) ? src.deploymentStatus : 'Waiting',
    deploymentDate: mapImportedDate(src.deploymentDate),
    pentestStatus: VALID_PENTEST_STATUSES.includes(src.pentestStatus) ? src.pentestStatus : 'Waiting'
  };
  const snap = sanitizeFromBacklogSnapshot(src.fromBacklog);
  if (snap) out.fromBacklog = snap;
  if (Number.isInteger(src.updatedAt) && src.updatedAt >= 0) out.updatedAt = src.updatedAt;
  return out;
}

export function sanitizeStoredDeployDoc(raw, fallbackId = '', actorFallback = 'Admin') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = sanitizeFinishedDoc(src, fallbackId);
  return {
    ...base,
    originalDeployId: String(src.originalDeployId || base.id).trim().slice(0, 128) || base.id,
    storedAt: Number.isInteger(src.storedAt) && src.storedAt >= 0 ? src.storedAt : Date.now(),
    storedBy: String(src.storedBy || actorFallback).trim().slice(0, 150) || 'Admin'
  };
}

export function sanitizeReleaseItemDoc(raw, fallbackId = '') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const docId = String(src.id || fallbackId || `rel_${Date.now()}`).trim().slice(0, 150) || `rel_${Date.now()}`;
  const rawPlats = Array.isArray(src.fePlatforms) ? src.fePlatforms : [];
  const fePlatforms = [...new Set(rawPlats.filter(p => p === 'Android' || p === 'iOS'))].slice(0, 2);
  const out = {
    id: docId,
    backlogId: String(src.backlogId || docId).trim().slice(0, 128) || docId,
    name: String(src.name || 'Untitled Release Item').trim().slice(0, 500) || 'Untitled Release Item',
    sprint: String(src.sprint || '').trim().slice(0, 100),
    jiraKey: String(src.jiraKey || '').trim().slice(0, 200),
    category: VALID_CATEGORIES.includes(src.category) ? src.category : 'Uncategorized',
    fePlatforms,
    feDevs: sanitizeDevList(src.feDevs),
    releaseVersion: String(src.releaseVersion || 'v.11.4').trim().slice(0, 100) || 'v.11.4',
    releaseNotes: String(src.releaseNotes || '').slice(0, 5000),
    addedAt: Number.isInteger(src.addedAt) && src.addedAt >= 0 ? src.addedAt : Date.now()
  };
  if (Number.isInteger(src.updatedAt) && src.updatedAt >= 0) out.updatedAt = src.updatedAt;
  return out;
}

export function sanitizeReleaseVersionDoc(raw, fallbackId = '') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const docId = String(src.id || fallbackId || '').trim().slice(0, 120);
  const version = String(src.version || docId || 'v.1.0').trim().slice(0, 60) || 'v.1.0';
  const id = docId || sanitizeDocId(version);
  return {
    id,
    version,
    targetMonth: String(src.targetMonth || '').trim().slice(0, 80),
    releaseDate: mapImportedDate(src.releaseDate),
    isNextRelease: Boolean(src.isNextRelease)
  };
}

export function sanitizeSprintDoc(raw, fallbackId = '') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const name = String(src.name || src.id || fallbackId || 'Sprint').trim().slice(0, 80) || 'Sprint';
  const id = String(src.id || fallbackId || sanitizeDocId(name)).trim().slice(0, 120) || sanitizeDocId(name);
  const startDate = mapImportedDate(src.startDate);
  let endDate = mapImportedDate(src.endDate);
  if (startDate && endDate && endDate < startDate) {
    endDate = '';
  }
  return {
    id,
    name,
    startDate,
    endDate,
    isActive: Boolean(src.isActive)
  };
}

export function sanitizeRosterList(list, maxItems = 25, includeNA = false) {
  const arr = Array.isArray(list) ? list : [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const clean = String(raw || '').replace(/\u001f/g, '').trim().slice(0, 60);
    if (!clean || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  if (includeNA && !out.some(v => v.toLowerCase() === 'n/a')) {
    if (out.length >= maxItems) out.pop();
    out.push('N/A');
  }
  while (out.join(',').length > 800 && out.length > 0) {
    out.pop();
  }
  return out;
}

export function sanitizeRosterDoc(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    androDev: sanitizeRosterList(src.androDev, 25, false),
    iosDev: sanitizeRosterList(src.iosDev, 25, false),
    beDev: sanitizeRosterList(src.beDev, 25, false),
    qaDev: sanitizeRosterList(src.qaDev, 25, false),
    uiDesigners: sanitizeRosterList(src.uiDesigners, 25, true),
    updatedAt: Number.isInteger(src.updatedAt) && src.updatedAt >= 0 ? src.updatedAt : Date.now()
  };
}

export function parseWorkspaceBackupJson(rawText, actorFallback = 'Admin') {
  let parsed;
  try {
    parsed = JSON.parse(String(rawText || ''));
  } catch (e) {
    throw new Error('File bukan format JSON yang valid.');
  }
  if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1 || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Format backup tidak dikenali (wajib memiliki schemaVersion: 1 dan object data).');
  }

  const d = parsed.data;
  const backlog = Array.isArray(d.backlog) ? d.backlog.map((item, idx) => sanitizeBacklogDoc(item, `b_imp_${idx + 1}`)) : [];
  const finished = Array.isArray(d.finished) ? d.finished.map((item, idx) => sanitizeFinishedDoc(item, `f_imp_${idx + 1}`)) : [];
  const stored_deploy_items = Array.isArray(d.stored_deploy_items)
    ? d.stored_deploy_items.map((item, idx) => sanitizeStoredDeployDoc(item, `st_imp_${idx + 1}`, actorFallback))
    : [];
  const release_items = Array.isArray(d.release_items)
    ? d.release_items.map((item, idx) => sanitizeReleaseItemDoc(item, `rel_imp_${idx + 1}`))
    : [];
  const release_versions = Array.isArray(d.release_versions)
    ? d.release_versions.map((item, idx) => sanitizeReleaseVersionDoc(item, `rv_imp_${idx + 1}`))
    : [];
  const sprints = Array.isArray(d.sprints)
    ? d.sprints.map((item, idx) => sanitizeSprintDoc(item, `sp_imp_${idx + 1}`))
    : [];

  const settings = {};
  if (d.settings && typeof d.settings === 'object') {
    const jiraUrl = sanitizeHttpUrl(d.settings.workspace?.jiraBaseUrl);
    if (jiraUrl) {
      settings.workspace = { jiraBaseUrl: jiraUrl };
    }
    if (d.settings.roster && typeof d.settings.roster === 'object') {
      settings.roster = sanitizeRosterDoc(d.settings.roster);
    }
    if (d.settings.branding && typeof d.settings.branding === 'object') {
      const b = d.settings.branding;
      settings.branding = {
        uiStyle: VALID_UI_STYLES.includes(b.uiStyle) ? b.uiStyle : 'glass',
        uiAccent: VALID_UI_ACCENTS.includes(b.uiAccent) ? b.uiAccent : 'violet',
        uiConfetti: Boolean(b.uiConfetti),
        doodleMode: VALID_DOODLE_MODES.includes(b.doodleMode) ? b.doodleMode : 'auto',
        doodleCustomNote: String(b.doodleCustomNote || '').slice(0, 80),
        doodleReducedMotion: Boolean(b.doodleReducedMotion),
        updatedAt: Number.isInteger(b.updatedAt) && b.updatedAt >= 0 ? b.updatedAt : Date.now()
      };
    }
  }

  const totalCount = backlog.length + finished.length + stored_deploy_items.length +
    release_items.length + release_versions.length + sprints.length + Object.keys(settings).length;
  if (totalCount === 0) {
    throw new Error('File backup tidak memiliki data yang bisa di-restore.');
  }

  return {
    schemaVersion: 1,
    exportedAt: Number(parsed.exportedAt) || null,
    exportedAtIso: typeof parsed.exportedAtIso === 'string'
      ? parsed.exportedAtIso.slice(0, 40)
      : (Number(parsed.exportedAt) ? new Date(Number(parsed.exportedAt)).toISOString() : ''),
    data: {
      backlog,
      finished,
      stored_deploy_items,
      release_items,
      release_versions,
      sprints,
      settings
    }
  };
}
