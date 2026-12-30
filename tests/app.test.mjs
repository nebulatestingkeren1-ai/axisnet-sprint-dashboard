import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

const REPO_DIR = path.resolve(import.meta.dirname, '..');
const htmlText = fs.readFileSync(path.join(REPO_DIR, 'public/index.html'), 'utf8');
const allHtmlIds = [...new Set([...htmlText.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]))];

// ---------------------------------------------------------------------------
// 1. Minimal DOM, localStorage, fetch, Chart, Lucide mocks before app.js boot
// ---------------------------------------------------------------------------
class MockClassList {
  constructor(initial = '') {
    this._set = new Set(initial.split(/\s+/).filter(Boolean));
  }
  add(...tokens) { tokens.forEach((t) => t && this._set.add(t)); }
  remove(...tokens) { tokens.forEach((t) => this._set.delete(t)); }
  toggle(token, force) {
    if (force === undefined) {
      if (this._set.has(token)) { this._set.delete(token); return false; }
      this._set.add(token); return true;
    }
    if (force) { this._set.add(token); return true; }
    this._set.delete(token); return false;
  }
  contains(token) { return this._set.has(token); }
  toString() { return [...this._set].join(' '); }
}

class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this._innerHTML = '';
    this._textContent = '';
    this.value = '';
    this.checked = false;
    this.disabled = false;
    this.href = '';
    this.src = '';
    this.download = '';
    this.children = [];
    this.parentElement = null;
    this.style = {};
    this.attributes = new Map();
    if (id) this.attributes.set('id', id);
    this.listeners = new Map();
    this._rect = { top: 120, left: 240, right: 360, bottom: 152, width: 120, height: 32 };
    this.offsetWidth = 240;
    this.offsetHeight = 180;
    this.classList = new MockClassList();
    this.dataset = new Proxy({}, {
      get: (t, prop) => t[prop],
      set: (t, prop, val) => { t[prop] = String(val); return true; }
    });
  }
  get className() { return this.classList.toString(); }
  set className(val) { this.classList = new MockClassList(String(val || '')); }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) {
    this._innerHTML = String(val ?? '');
    this._textContent = this._innerHTML.replace(/<[^>]+>/g, '');
  }
  get textContent() { return this._textContent; }
  set textContent(val) {
    this._textContent = String(val ?? '');
    this._innerHTML = this._textContent;
  }
  get innerText() { return this._textContent; }
  set innerText(val) { this.textContent = val; }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
    if (k === 'id') this.id = String(v);
    if (k === 'class') this.className = String(v);
    if (k.startsWith('data-')) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      this.dataset[camel] = String(v);
    }
  }
  getAttribute(k) { return this.attributes.get(k) ?? null; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const arr = this.listeners.get(type) || [];
    this.listeners.set(type, arr.filter((f) => f !== fn));
  }
  dispatchEvent(evt) {
    for (const fn of this.listeners.get(evt.type) || []) fn(evt);
  }
  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((c) => c !== child);
    child.parentElement = null;
  }
  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }
  insertAdjacentHTML() {}
  focus() {}
  select() {}
  click() {}
  getBoundingClientRect() { return { ...this._rect }; }
  getContext() { return {}; }
  closest(selector) {
    const parts = selector.split(',').map((s) => s.trim());
    let cur = this;
    while (cur) {
      for (const sel of parts) {
        if (sel.startsWith('#') && cur.id === sel.slice(1)) return cur;
        if (sel.startsWith('.') && cur.classList.contains(sel.slice(1))) return cur;
        if (sel.startsWith('[')) {
          const m = sel.match(/^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]$/);
          if (m && cur.hasAttribute(m[1]) && (m[2] === undefined || cur.getAttribute(m[1]) === m[2])) return cur;
        }
        if (/^[a-zA-Z]+$/.test(sel) && cur.tagName === sel.toUpperCase()) return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) {
    const res = [];
    const visit = (node) => {
      for (const ch of node.children || []) {
        if (selector.startsWith('#') && ch.id === selector.slice(1)) res.push(ch);
        else if (selector.startsWith('.') && ch.classList.contains(selector.slice(1))) res.push(ch);
        visit(ch);
      }
    };
    visit(this);
    return res;
  }
}

const elementMap = new Map();
const bodyEl = new MockElement('body', '');
const docEl = new MockElement('html', '');
docEl.appendChild(bodyEl);

for (const id of allHtmlIds) {
  const el = new MockElement('div', id);
  if (id === 'pendingMessage') {
    const m = htmlText.match(/id="pendingMessage"[^>]*>([\s\S]*?)<\/p>/);
    if (m) el.innerHTML = m[1].trim();
  }
  bodyEl.appendChild(el);
  elementMap.set(id, el);
}

const mockListeners = {
  authCallback: null,
  snapshots: [],
  writes: [],
  batches: [],
  nextWriteError: null,
  nextPopupUser: null,
  emailAuthCalls: [],
  docOverrides: new Map(),
  getDocsCalls: [],
  fetchCalls: [],
  nextFetchImpl: null
};
globalThis.__verifyMocks = mockListeners;

globalThis.fetch = async (url, options = {}) => {
  mockListeners.fetchCalls.push({ url: String(url), options });
  if (typeof mockListeners.nextFetchImpl === 'function') {
    return mockListeners.nextFetchImpl(url, options);
  }
  return { ok: true, status: 200, text: async () => 'OK' };
};

const localStore = new Map();
globalThis.localStorage = {
  getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
  setItem: (k, v) => localStore.set(k, String(v)),
  removeItem: (k) => localStore.delete(k),
  clear: () => localStore.clear()
};

globalThis.document = {
  title: 'AXISNET Sprint & Release Management Dashboard',
  documentElement: docEl,
  body: bodyEl,
  readyState: 'complete',
  activeElement: null,
  visibilityState: 'visible',
  getElementById: (id) => (elementMap.has(id) ? elementMap.get(id) : null),
  createElement: (tag) => new MockElement(tag),
  createTextNode: (t) => ({ textContent: t }),
  querySelector: (sel) => {
    if (sel.startsWith('#')) return elementMap.get(sel.slice(1)) || null;
    if (sel === 'html') return docEl;
    if (sel === 'body') return bodyEl;
    return bodyEl.querySelector(sel);
  },
  querySelectorAll: (sel) => {
    if (sel.startsWith('#')) {
      const e = elementMap.get(sel.slice(1));
      return e ? [e] : [];
    }
    return bodyEl.querySelectorAll(sel);
  },
  addEventListener: (t, fn) => docEl.addEventListener(t, fn),
  removeEventListener: (t, fn) => docEl.removeEventListener(t, fn)
};

class MockChart {
  constructor(ctx, cfg) {
    this.ctx = ctx;
    this.config = cfg;
  }
  destroy() {}
  update() {}
}
globalThis.Chart = MockChart;
globalThis.lucide = { createIcons: () => {} };
globalThis.requestAnimationFrame = (cb) => { cb(); return 1; };
globalThis.Blob = globalThis.Blob || class MockBlob { constructor(parts, opts) { this.parts = parts; this.type = opts?.type || ''; } };
if (!globalThis.URL) globalThis.URL = {};
globalThis.URL.createObjectURL = () => 'blob:mock-url';
globalThis.URL.revokeObjectURL = () => {};

globalThis.window = globalThis;
Object.assign(globalThis, {
  innerWidth: 1440,
  innerHeight: 900,
  scrollY: 0,
  scrollX: 0,
  Chart: MockChart,
  lucide: globalThis.lucide,
  Element: MockElement,
  HTMLElement: MockElement,
  location: {
    href: 'https://nebulatestingkeren1-ai.github.io/axisnet-sprint-dashboard/',
    origin: 'https://nebulatestingkeren1-ai.github.io',
    pathname: '/axisnet-sprint-dashboard/',
    search: ''
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  matchMedia: () => ({ matches: false, addEventListener: () => {} })
});

// ---------------------------------------------------------------------------
// 2. Intercept Firebase CDN imports via Node 22 registerHooks (zero temp copies)
// ---------------------------------------------------------------------------
const FIREBASE_MOCK_SOURCES = {
  'mock:///firebase-app.mjs': `
export function initializeApp(config) {
  return { name: 'mock-app', options: config };
}
`,
  'mock:///firebase-auth.mjs': `
export function getAuth() {
  return { currentUser: null, async authStateReady() {} };
}
export class GoogleAuthProvider {
  setCustomParameters() {}
}
export async function signInWithPopup(auth) {
  const user = globalThis.__verifyMocks.nextPopupUser || {
    uid: 'u1',
    email: 'admin@axisnet.test',
    displayName: 'Admin Tester',
    photoURL: '',
    providerData: [{ providerId: 'google.com' }]
  };
  globalThis.__verifyMocks.nextPopupUser = null;
  if (auth) auth.currentUser = user;
  return { user };
}
export async function signInWithEmailAndPassword(auth, email, password) {
  globalThis.__verifyMocks.emailAuthCalls.push({ op: 'signIn', email, password });
  const user = {
    uid: 'pw-' + email,
    email,
    emailVerified: globalThis.__verifyMocks.nextSignInVerified ?? true,
    displayName: 'Budi Santoso',
    photoURL: '',
    providerData: [{ providerId: 'password' }],
    async reload() { this.emailVerified = Boolean(globalThis.__verifyMocks.nextReloadVerified ?? this.emailVerified); },
    async getIdToken() { return 'mock-id-token'; }
  };
  globalThis.__verifyMocks.nextSignInVerified = undefined;
  if (auth) auth.currentUser = user;
  return { user };
}
export async function createUserWithEmailAndPassword(auth, email, password) {
  globalThis.__verifyMocks.emailAuthCalls.push({ op: 'signUp', email, password });
  const user = {
    uid: 'pw-' + email,
    email,
    emailVerified: false,
    displayName: '',
    photoURL: '',
    providerData: [{ providerId: 'password' }],
    async reload() { this.emailVerified = Boolean(globalThis.__verifyMocks.nextReloadVerified); },
    async getIdToken() { return 'mock-id-token'; }
  };
  if (auth) auth.currentUser = user;
  return { user };
}
export async function updateProfile(user, patch) {
  globalThis.__verifyMocks.emailAuthCalls.push({ op: 'updateProfile', email: user?.email, patch });
  if (user && patch && 'displayName' in patch) user.displayName = patch.displayName;
}
export async function sendEmailVerification(user) {
  globalThis.__verifyMocks.emailAuthCalls.push({ op: 'sendEmailVerification', email: user?.email });
}
export async function sendPasswordResetEmail(auth, email) {
  globalThis.__verifyMocks.emailAuthCalls.push({ op: 'resetPassword', email });
}
export async function signOut(auth) {
  if (auth) auth.currentUser = null;
}
export function onAuthStateChanged(auth, cb) {
  globalThis.__verifyMocks.authCallback = cb;
  return () => {};
}
`,
  'mock:///firebase-firestore.mjs': `
export function getFirestore() { return { _mock: true }; }
export function initializeFirestore() { return { _mock: true }; }
export function persistentLocalCache(opts) { return { _persistentLocalCache: opts }; }
export function persistentMultipleTabManager() { return { _multiTab: true }; }
export function collection(db, ...segments) { return { _type: 'collection', path: segments.join('/') }; }
export function doc(parent, ...segments) {
  if (parent && parent._type === 'collection') {
    const id = segments[0] || ('auto_' + Math.random().toString(36).slice(2, 8));
    return { _type: 'doc', path: parent.path + '/' + id, id };
  }
  const full = segments.join('/');
  const parts = full.split('/');
  return { _type: 'doc', path: full, id: parts[parts.length - 1] };
}
export function query(ref, ...constraints) { return { ...ref, _type: 'query', constraints }; }
export function orderBy(field, dir = 'asc') { return { _op: 'orderBy', field, dir }; }
export function limit(n) { return { _op: 'limit', n }; }
export function serverTimestamp() { return { _serverTimestamp: true }; }
export function onSnapshot(target, onNext, onErr) {
  const entry = { path: target.path, target, onNext, onErr };
  globalThis.__verifyMocks.snapshots.push(entry);
  return () => {};
}
export async function setDoc(ref, data, opts = {}) {
  if (globalThis.__verifyMocks.nextWriteError) {
    const err = globalThis.__verifyMocks.nextWriteError;
    globalThis.__verifyMocks.nextWriteError = null;
    throw err;
  }
  globalThis.__verifyMocks.writes.push({ op: 'setDoc', path: ref.path, id: ref.id, data, opts });
}
export async function updateDoc(ref, data) {
  if (globalThis.__verifyMocks.nextWriteError) {
    const err = globalThis.__verifyMocks.nextWriteError;
    globalThis.__verifyMocks.nextWriteError = null;
    throw err;
  }
  globalThis.__verifyMocks.writes.push({ op: 'updateDoc', path: ref.path, id: ref.id, data });
}
export async function deleteDoc(ref) {
  globalThis.__verifyMocks.writes.push({ op: 'deleteDoc', path: ref.path, id: ref.id });
}
export async function addDoc(colRef, data) {
  const id = 'log_' + Math.random().toString(36).slice(2, 8);
  globalThis.__verifyMocks.writes.push({ op: 'addDoc', path: colRef.path + '/' + id, id, data });
  return { id, path: colRef.path + '/' + id };
}
export async function getDocs(ref) {
  globalThis.__verifyMocks.getDocsCalls.push(ref?.path || '');
  return { docs: [], empty: true, forEach: () => {} };
}
export async function getDocsFromServer(ref) { return getDocs(ref); }
export async function getDoc(ref) {
  const overrides = globalThis.__verifyMocks.docOverrides;
  if (ref && ref.path) {
    for (const [suffix, spec] of overrides.entries()) {
      if (ref.path === suffix || ref.path.endsWith(suffix)) {
        return {
          exists: () => Boolean(spec.exists),
          id: ref.id,
          data: () => (spec.exists ? { ...(spec.data || {}) } : undefined)
        };
      }
    }
    if (ref.path.endsWith('/users/admin@axisnet.test')) {
      return {
        exists: () => true,
        id: 'admin@axisnet.test',
        data: () => ({ email: 'admin@axisnet.test', displayName: 'Admin Tester', role: 'admin', status: 'approved', authProvider: 'google' })
      };
    }
  }
  return { exists: () => false, data: () => undefined };
}
export async function getDocFromServer(ref) { return getDoc(ref); }
export function writeBatch() {
  const ops = [];
  return {
    set(ref, data, opts) { ops.push({ op: 'set', path: ref.path, data, opts }); },
    update(ref, data) { ops.push({ op: 'update', path: ref.path, data }); },
    delete(ref) { ops.push({ op: 'delete', path: ref.path }); },
    async commit() {
      globalThis.__verifyMocks.batches.push([...ops]);
    }
  };
}
`
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('https://www.gstatic.com/firebasejs/')) {
      if (specifier.endsWith('/firebase-app.js')) return { url: 'mock:///firebase-app.mjs', shortCircuit: true };
      if (specifier.endsWith('/firebase-auth.js')) return { url: 'mock:///firebase-auth.mjs', shortCircuit: true };
      if (specifier.endsWith('/firebase-firestore.js')) return { url: 'mock:///firebase-firestore.mjs', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (Object.prototype.hasOwnProperty.call(FIREBASE_MOCK_SOURCES, url)) {
      return { format: 'module', shortCircuit: true, source: FIREBASE_MOCK_SOURCES[url] };
    }
    return nextLoad(url, context);
  }
});

await import(path.join(REPO_DIR, 'public/ui-studio.js'));
await import(path.join(REPO_DIR, 'public/brand-doodle.js'));
const mod = await import(path.join(REPO_DIR, 'public/app.js'));
const t = mod.__test;

function feedSnapshots({ sprints = [], backlog = [], finished = [] }) {
  const sprintsSnap = mockListeners.snapshots.filter((s) => s.path.endsWith('/sprints')).at(-1);
  const backlogSnap = mockListeners.snapshots.filter((s) => s.path.endsWith('/backlog')).at(-1);
  const finishedSnap = mockListeners.snapshots.filter((s) => s.path.endsWith('/finished')).at(-1);
  assert.ok(sprintsSnap && backlogSnap && finishedSnap, 'Collection listeners must be active');

  const toSnapDocs = (arr) => ({
    docs: arr.map((d) => ({ id: d.id, data: () => ({ ...d }) })),
    forEach(cb) { this.docs.forEach(cb); }
  });

  sprintsSnap.onNext(toSnapDocs(sprints));
  backlogSnap.onNext(toSnapDocs(backlog));
  finishedSnap.onNext(toSnapDocs(finished));
}

async function seedAuthenticatedAdmin() {
  await t.handleGoogleAuth();
  const userSnap = mockListeners.snapshots.find((s) => s.path.endsWith('/users/admin@axisnet.test'));
  assert.ok(userSnap);
  feedSnapshots({
    sprints: [
      { id: 'sprint-1', name: 'Sprint 1', startDate: '2026-12-01', endDate: '2026-12-14', isActive: true }
    ],
    backlog: [
      {
        id: 'b-1',
        name: 'Fix Login Bug',
        sprint: 'Sprint 1',
        release: 'v1.2.0',
        jiraKey: 'NSA-1001',
        beDev: ['Hari'],
        bePts: 5,
        beStatus: 'In Progress',
        uiDesigner: 'Nadia',
        overallStatus: 'In Progress',
        order: 1
      }
    ],
    finished: [
      {
        id: 'f-1',
        name: 'Completed Backlog Story',
        sprint: 'Sprint 1',
        release: 'v1.2.0',
        fromBacklog: {
          name: 'Completed Backlog Story',
          sprint: 'Sprint 1',
          androDev: ['Ilham'],
          androPts: 8,
          androStatus: 'Done',
          overallStatus: 'Done'
        },
        order: 1
      }
    ]
  });
}

// ---------------------------------------------------------------------------
// 3. Behavioral Test Suite (Tests 1-20)
// ---------------------------------------------------------------------------
test('1. escapeAttr escapes &, <, >, ", and single quote', () => {
  const raw = `& < > " ' onclick="alert(1)"`;
  const escaped = t.escapeAttr(raw);
  assert.ok(!escaped.includes('<') && !escaped.includes('>'));
  assert.ok(!escaped.includes('"') && !escaped.includes("'"));
  assert.ok(escaped.includes('&amp;') && escaped.includes('&lt;') && escaped.includes('&gt;'));
  assert.ok(escaped.includes('&quot;') && escaped.includes('&#039;'));
});

test('2. formatLocalIsoDate formats local date without UTC shift', () => {
  const localMidnightPlus30 = new Date(2026, 11, 15, 0, 30, 0);
  assert.equal(t.formatLocalIsoDate(localMidnightPlus30), '2026-12-15');
});

test('3. commitBatchedOps splits >450 ops into [450, 450, 100]', async () => {
  mockListeners.batches.length = 0;
  const ops = Array.from({ length: 1000 }, (_, i) => ({
    type: 'set',
    ref: { path: `items/item_${i}` },
    data: { idx: i }
  }));
  await t.commitBatchedOps(ops, 450);
  assert.deepEqual(mockListeners.batches.map((b) => b.length), [450, 450, 100]);
});

test('4. openDevPicker & openUiDesignerPicker handle delegated events cleanly', async () => {
  await seedAuthenticatedAdmin();

  const triggerBtn = new MockElement('button', '');
  triggerBtn._rect = { top: 200, left: 300, right: 420, bottom: 230, width: 120, height: 30 };
  const innerSpan = new MockElement('span', '');
  triggerBtn.appendChild(innerSpan);

  const delegatedEvt = {
    currentTarget: globalThis.document,
    target: innerSpan,
    stopPropagation() {}
  };

  const pickerPop = document.getElementById('pickerPopover');
  pickerPop.classList.add('hidden');

  t.openUiDesignerPicker(delegatedEvt, 'b-1');
  assert.ok(!pickerPop.classList.contains('hidden'));

  t.openUiDesignerPicker(delegatedEvt, 'b-1', triggerBtn);
  assert.ok(pickerPop.classList.contains('hidden'));

  t.openDevPicker(delegatedEvt, 'b-1', 'beDev');
  assert.ok(!pickerPop.classList.contains('hidden'));

  t.openDevPicker(delegatedEvt, 'b-1', 'beDev', triggerBtn);
  assert.ok(pickerPop.classList.contains('hidden'));

  t.openDevPicker(delegatedEvt, 'b-1', 'beDev', triggerBtn);
  assert.ok(!pickerPop.classList.contains('hidden'));
});

test('5. toggleDevChoice records audit log and rolls back failed writes', async () => {
  mockListeners.writes.length = 0;
  t.toggleDevChoice('Riyad');
  await new Promise((r) => setTimeout(r, 25));

  const itemWrite = mockListeners.writes.find((w) => w.op === 'setDoc' && w.path.endsWith('/backlog/b-1'));
  const auditWrite = mockListeners.writes.find((w) => w.op === 'setDoc' && w.path.includes('/activity_logs/'));
  assert.ok(itemWrite && itemWrite.opts?.merge === true);
  assert.deepEqual(Object.keys(itemWrite.data).sort(), ['beDev', 'updatedAt']);
  assert.deepEqual(itemWrite.data.beDev, ['Hari', 'Riyad']);
  assert.ok(auditWrite && auditWrite.data.detail.includes('"Hari"') && auditWrite.data.detail.includes('"Hari, Riyad"'));

  const itemBeforeFail = t.getBacklogItems().find((i) => i.id === 'b-1');
  const savedBeDev = [...itemBeforeFail.beDev];
  mockListeners.nextWriteError = new Error('Simulated permission/network failure');
  await t.updateBacklogField('b-1', 'beDev', ['RollbackTarget']);
  assert.deepEqual(itemBeforeFail.beDev, savedBeDev);
});

test('6. renderPendingScreen restores message, icon, and email when switching rejected -> pending', () => {
  t.renderPendingScreen({ email: 'dev@axisnet.test', status: 'rejected' });
  assert.ok(document.getElementById('pendingMessage').textContent.includes('belum diizinkan'));
  assert.ok(document.getElementById('pendingIconWrap').innerHTML.includes('triangle-alert'));

  t.renderPendingScreen({ email: 'dev@axisnet.test', status: 'pending' });
  const msgPending = document.getElementById('pendingMessage').textContent;
  assert.ok(msgPending.includes('Permintaan akses untuk') && msgPending.includes('dev@axisnet.test'));
  assert.ok(document.getElementById('pendingIconWrap').innerHTML.includes('clock'));
});

test('7. renderDashboard aggregates fromBacklog completed items across metrics', () => {
  t.setFilters('ALL');
  t.renderDashboard();

  const discBodyHtml = document.getElementById('disciplineTableBody')?.innerHTML || '';
  const workloadHtml = document.getElementById('individualWorkloadGrid')?.innerHTML || '';
  const statusBodyHtml = document.getElementById('statusTableBody')?.innerHTML || '';

  assert.ok(discBodyHtml.includes('Frontend Android') && discBodyHtml.includes('>1<'));
  assert.ok(!discBodyHtml.includes('>8<') && !discBodyHtml.includes('>5<'));
  assert.ok(workloadHtml.includes('Ilham') && workloadHtml.includes('1 task'));
  assert.ok(!/\bpts\b/i.test(workloadHtml));
  assert.ok(statusBodyHtml.includes('Done') && statusBodyHtml.includes('>1<') && !statusBodyHtml.includes('>8<'));

  const kpiText = document.getElementById('kpiCardsContainer')?.innerHTML || '';
  assert.ok(kpiText.includes('COMPLETED TASKS') && kpiText.includes('IN PROGRESS'));
  assert.ok(!/STORY POINTS|COMPLETED POINTS/i.test(kpiText));
});

test('8. Email/Password Sign Up enforces strong password, requires email verification, then renders Waiting Approval', async () => {
  mockListeners.writes.length = 0;
  mockListeners.emailAuthCalls.length = 0;
  mockListeners.docOverrides.clear();
  mockListeners.nextReloadVerified = false;
  t.resetVerifyCooldown();

  document.getElementById('signUpName').value = 'Budi Santoso';
  document.getElementById('signUpEmail').value = 'budi@company.com';
  document.getElementById('signUpPassword').value = 'secret123';
  document.getElementById('signUpConfirmPassword').value = 'secret123';
  await t.handleEmailSignUp({ preventDefault() {} });
  assert.equal(mockListeners.emailAuthCalls.length, 0);
  assert.ok(document.getElementById('authErrorBox').textContent.includes('10 karakter'));

  document.getElementById('signUpPassword').value = 'AxisNet2026!';
  document.getElementById('signUpConfirmPassword').value = 'Mismatch999!';
  await t.handleEmailSignUp({ preventDefault() {} });
  assert.equal(mockListeners.emailAuthCalls.length, 0);
  assert.ok(document.getElementById('authErrorBox').textContent.includes('Konfirmasi password tidak cocok'));

  document.getElementById('signUpConfirmPassword').value = 'AxisNet2026!';
  await t.handleEmailSignUp({ preventDefault() {} });

  const signUpCall = mockListeners.emailAuthCalls.find((c) => c.op === 'signUp');
  const profCall = mockListeners.emailAuthCalls.find((c) => c.op === 'updateProfile');
  const verCall = mockListeners.emailAuthCalls.find((c) => c.op === 'sendEmailVerification');
  assert.ok(signUpCall && signUpCall.email === 'budi@company.com');
  assert.ok(profCall && profCall.patch?.displayName === 'Budi Santoso');
  assert.ok(verCall && verCall.email === 'budi@company.com');

  // Unverified user must stop at verify-email screen without creating Firestore user profile
  assert.equal(mockListeners.writes.filter((w) => w.path.endsWith('/users/budi@company.com')).length, 0);
  assert.ok(!document.getElementById('screen-verify-email').classList.contains('hidden'));
  assert.equal(document.getElementById('verifyEmailAddress').textContent, 'budi@company.com');

  // Clicking recheck after verifying email proceeds to pending queue
  mockListeners.nextReloadVerified = true;
  await t.recheckEmailVerification();

  const userCreate = mockListeners.writes.find((w) => w.op === 'setDoc' && w.path.endsWith('/users/budi@company.com'));
  assert.ok(userCreate);
  assert.equal(userCreate.data.role, 'dev');
  assert.equal(userCreate.data.status, 'pending');
  assert.equal(userCreate.data.authProvider, 'password');

  assert.ok(!document.getElementById('screen-pending').classList.contains('hidden'));
  assert.ok(document.getElementById('screen-app').classList.contains('hidden'));
  assert.equal(document.getElementById('pendingUserName').textContent, 'Budi Santoso');
  assert.equal(document.getElementById('pendingUserEmail').textContent, 'budi@company.com');
  assert.ok(document.getElementById('pendingProviderBadge').innerHTML.includes('Email'));
  assert.equal(document.getElementById('pendingNoticeEmail').textContent, 'budi@company.com');
});

test('9. Email/Password Sign In blocks unverified and pending users cleanly with resend cooldown', async () => {
  mockListeners.emailAuthCalls.length = 0;
  mockListeners.nextSignInVerified = false;
  t.resetVerifyCooldown();

  document.getElementById('signInEmail').value = 'budi@company.com';
  document.getElementById('signInPassword').value = 'AxisNet2026!';
  await t.handleEmailSignIn({ preventDefault() {} });
  assert.ok(!document.getElementById('screen-verify-email').classList.contains('hidden'));

  await t.resendVerificationEmail();
  await t.resendVerificationEmail();
  assert.equal(mockListeners.emailAuthCalls.filter((c) => c.op === 'sendEmailVerification').length, 1);

  mockListeners.emailAuthCalls.length = 0;
  mockListeners.nextSignInVerified = true;
  mockListeners.docOverrides.set('/users/budi@company.com', {
    exists: true,
    data: {
      email: 'budi@company.com',
      displayName: 'Budi Santoso',
      authProvider: 'password',
      role: 'dev',
      status: 'pending',
      requestedAt: Date.now()
    }
  });

  document.getElementById('signInEmail').value = 'budi@company.com';
  document.getElementById('signInPassword').value = 'AxisNet2026!';
  await t.handleEmailSignIn({ preventDefault() {} });

  assert.ok(mockListeners.emailAuthCalls.some((c) => c.op === 'signIn' && c.email === 'budi@company.com'));
  assert.ok(!document.getElementById('screen-pending').classList.contains('hidden'));
  assert.ok(document.getElementById('screen-app').classList.contains('hidden'));

  mockListeners.docOverrides.set('/users/budi@company.com', {
    exists: true,
    data: {
      email: 'budi@company.com',
      displayName: 'Budi Santoso',
      authProvider: 'password',
      role: 'dev',
      status: 'approved',
      requestedAt: Date.now()
    }
  });
  await t.recheckPendingApprovalStatus();
  assert.ok(!document.getElementById('screen-app').classList.contains('hidden'));
});

test('10. approveUserWithRole sends EmailJS notification and logs sent status', async () => {
  mockListeners.docOverrides.clear();
  mockListeners.nextPopupUser = null;
  await seedAuthenticatedAdmin();

  const usersSnap = mockListeners.snapshots.filter((s) => s.path.endsWith('/users')).at(-1);
  const emailSettingsSnap = mockListeners.snapshots.filter((s) => s.path.endsWith('/admin_settings/email_notifications')).at(-1);
  assert.ok(usersSnap && emailSettingsSnap);

  usersSnap.onNext({
    docs: [
      { id: 'admin@axisnet.test', data: () => ({ email: 'admin@axisnet.test', displayName: 'Admin Tester', role: 'admin', status: 'approved', authProvider: 'google' }) },
      { id: 'budi@company.com', data: () => ({ email: 'budi@company.com', displayName: 'Budi Santoso', role: 'dev', status: 'pending', authProvider: 'password' }) }
    ]
  });
  emailSettingsSnap.onNext({
    exists: () => true,
    id: 'email_notifications',
    data: () => ({
      enabled: true,
      mode: 'emailjs',
      emailjsServiceId: 'svc_1',
      emailjsTemplateId: 'tpl_1',
      emailjsPublicKey: 'pk_1',
      dashboardUrl: 'https://nebulatestingkeren1-ai.github.io/axisnet-sprint-dashboard/',
      senderName: 'AXISNET Sprint Dashboard',
      customSubject: '[AXISNET Dashboard] Welcome!'
    })
  });

  mockListeners.writes.length = 0;
  mockListeners.fetchCalls.length = 0;
  mockListeners.nextFetchImpl = async () => ({ ok: true, status: 200, text: async () => 'OK' });

  await t.approveUserWithRole('budi@company.com', 'ao');

  const approveWrite = mockListeners.writes.find((w) =>
    w.op === 'updateDoc' && w.path.endsWith('/users/budi@company.com') && w.data.status === 'approved'
  );
  assert.ok(approveWrite && approveWrite.data.role === 'ao');
  assert.equal(mockListeners.fetchCalls.length, 1);
  const emailReq = mockListeners.fetchCalls[0];
  assert.equal(emailReq.url, 'https://api.emailjs.com/api/v1.0/email/send');
  const emailBody = JSON.parse(emailReq.options.body);
  assert.equal(emailBody.template_params.to_email, 'budi@company.com');
  assert.ok(mockListeners.writes.some((w) => w.op === 'updateDoc' && w.data.approvalEmailStatus === 'sent'));
});

test('11. Webhook handles Power Automate vs Apps Script headers and HTTP 500 failure', async () => {
  mockListeners.fetchCalls.length = 0;
  mockListeners.nextFetchImpl = async () => ({ ok: true, status: 200, text: async () => '{"ok":true}' });

  const paUrl = 'https://prod-01.southeastasia.logic.azure.com/workflows/abc';
  const resPa = await t.sendApprovalEmailNotification(
    { email: 'pa@company.com', displayName: 'Power User' },
    'dev',
    { overrideConfig: { enabled: true, mode: 'webhook', webhookUrl: paUrl, webhookSecret: 'sec_pa', dashboardUrl: 'https://example.test/' } }
  );
  assert.equal(resPa.status, 'sent');
  assert.equal(mockListeners.fetchCalls[0].options.headers['Content-Type'], 'application/json');

  const gasUrl = 'https://script.google.com/macros/s/AKfycb/exec';
  const resGas = await t.sendApprovalEmailNotification(
    { email: 'gas@gmail.com', displayName: 'Gas User' },
    'ao',
    { overrideConfig: { enabled: true, mode: 'webhook', webhookUrl: gasUrl, webhookSecret: 'sec_gas', dashboardUrl: 'https://example.test/' } }
  );
  assert.equal(resGas.status, 'sent');
  assert.equal(mockListeners.fetchCalls[1].options.headers['Content-Type'], 'text/plain;charset=utf-8');

  const emailSettingsSnap = mockListeners.snapshots.filter((s) => s.path.endsWith('/admin_settings/email_notifications')).at(-1);
  emailSettingsSnap.onNext({
    exists: () => true,
    id: 'email_notifications',
    data: () => ({ enabled: true, mode: 'webhook', webhookUrl: paUrl, webhookSecret: 'sec_fail' })
  });

  mockListeners.writes.length = 0;
  mockListeners.nextFetchImpl = async () => ({ ok: false, status: 500, text: async () => 'Boom' });
  await t.approveUserWithRole('failtest@company.com', 'dev');

  assert.ok(mockListeners.writes.some((w) => w.op === 'updateDoc' && w.path.endsWith('/users/failtest@company.com') && w.data.status === 'approved'));
  const failedStatusWrite = mockListeners.writes.find((w) => w.op === 'updateDoc' && w.path.endsWith('/users/failtest@company.com') && w.data.approvalEmailStatus === 'failed');
  assert.ok(failedStatusWrite && failedStatusWrite.data.approvalEmailError.includes('500'));
});

test('12. handleForgotPassword and mapAuthError handle password codes cleanly', async () => {
  mockListeners.emailAuthCalls.length = 0;
  document.getElementById('signInEmail').value = 'budi@company.com';
  await t.handleForgotPassword();

  assert.ok(mockListeners.emailAuthCalls.some((c) => c.op === 'resetPassword' && c.email === 'budi@company.com'));
  assert.ok(document.getElementById('authInfoBox').textContent.includes('budi@company.com'));
  assert.ok(t.mapAuthError({ code: 'auth/invalid-credential' }, 'Email').includes('Email atau password salah'));
  assert.ok(t.mapAuthError({ code: 'auth/email-already-in-use' }, 'Email').includes('sudah terdaftar'));
  assert.ok(t.mapAuthError({ code: 'auth/weak-password' }, 'Email').includes('minimal 6 karakter'));
  assert.ok(t.mapAuthError({ code: 'auth/operation-not-allowed' }, 'Email').includes('Enable'));
});

test('13. toggleTheme switches light -> dark -> light cleanly and syncs ARIA state', () => {
  localStorage.clear();
  t.setDashboardInitialized(false);
  t.applyTheme(false, false);

  const html = document.documentElement;
  const headerBtn = document.getElementById('themeToggleBtn');
  const authBtn = document.getElementById('authThemeToggleBtn');

  assert.ok(!html.classList.contains('dark') && html.classList.contains('light'));
  assert.equal(html.style.colorScheme, 'light');
  assert.equal(headerBtn.getAttribute('aria-pressed'), 'false');

  t.toggleTheme();
  assert.ok(html.classList.contains('dark') && !html.classList.contains('light'));
  assert.equal(html.style.colorScheme, 'dark');
  assert.equal(localStorage.getItem('axisnet_theme'), 'dark');
  assert.equal(headerBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(authBtn.getAttribute('aria-pressed'), 'true');

  t.toggleTheme();
  assert.ok(!html.classList.contains('dark') && html.classList.contains('light'));
  assert.equal(localStorage.getItem('axisnet_theme'), 'light');
  assert.equal(headerBtn.getAttribute('aria-pressed'), 'false');
  t.setDashboardInitialized(true);
});

test('14. Figma column supports Need/No Need toggle, URL normalization, clickable link, and XSS guard', async () => {
  t.setFilters('ALL');
  const items = t.getBacklogItems();
  const item = items.find((i) => i.id === 'b-1');
  assert.ok(item);
  item.figma = false;
  item.figmaUrl = '';

  const savedItems = [...items];
  items.length = 0;
  t.renderBacklogTable();
  assert.ok(document.getElementById('backlogTableBody').innerHTML.includes('colspan="13"'));
  items.push(...savedItems);

  mockListeners.writes.length = 0;
  await t.updateFigmaStatus('b-1', true);
  assert.equal(item.figma, true);
  assert.ok(document.getElementById('backlogTableBody').innerHTML.includes('data-figma-url-input="b-1"'));

  mockListeners.writes.length = 0;
  await t.saveFigmaUrl('b-1', 'javascript:alert(1)');
  assert.equal(mockListeners.writes.length, 0);

  mockListeners.writes.length = 0;
  await t.saveFigmaUrl('b-1', 'figma.com/design/axisnet-123/Revamp?node-id=1-2');
  const urlWrite = mockListeners.writes.find((w) => w.op === 'setDoc' && w.path.endsWith('/backlog/b-1'));
  assert.equal(urlWrite?.data?.figmaUrl, 'https://figma.com/design/axisnet-123/Revamp?node-id=1-2');
  assert.ok(document.getElementById('backlogTableBody').innerHTML.includes('href="https://figma.com/design/axisnet-123/Revamp?node-id=1-2"'));

  mockListeners.writes.length = 0;
  await t.updateFigmaStatus('b-1', false);
  const noNeedWrite = mockListeners.writes.find((w) => w.op === 'setDoc' && w.path.endsWith('/backlog/b-1'));
  assert.ok(noNeedWrite && noNeedWrite.data.figma === false && noNeedWrite.data.figmaUrl === '');
});

test('15. Freeze Notes, Notes Lebar, WIB DS stamp, and Full Notes modal persist properly', async () => {
  const wrapper = document.getElementById('backlogTableWrapper');
  const freezeBtn = document.getElementById('toggleFreezeNotesBtn');
  const wideBtn = document.getElementById('toggleWideNotesBtn');
  const item = t.getBacklogItems().find((i) => i.id === 'b-1');

  t.applyNotesColumnPrefs();
  assert.ok(wrapper.classList.contains('notes-frozen'));
  assert.equal(freezeBtn.getAttribute('aria-pressed'), 'true');
  t.renderBacklogTable();
  assert.ok(document.getElementById('backlogTableBody').innerHTML.includes('rows="4"'));

  t.toggleFreezeNotes();
  assert.ok(!wrapper.classList.contains('notes-frozen'));
  t.toggleFreezeNotes();
  assert.ok(wrapper.classList.contains('notes-frozen'));

  t.toggleWideNotes();
  assert.ok(wrapper.classList.contains('notes-wide'));
  assert.equal(wideBtn.getAttribute('aria-pressed'), 'true');
  t.renderBacklogTable();
  assert.ok(document.getElementById('backlogTableBody').innerHTML.includes('rows="6"'));
  t.toggleWideNotes();

  assert.equal(t.formatDsDateStamp(new Date('2026-12-16T03:00:00Z')), '16 Des');
  const expectedStamp = `[${t.formatDsDateStamp()}] `;
  item.notes = 'Initial status';
  t.insertDsStampForBacklog('b-1');
  assert.equal(item.notes, `Initial status\n${expectedStamp}`);

  t.openNotesModal('b-1');
  assert.ok(!document.getElementById('notesModal').classList.contains('hidden'));
  document.getElementById('nm-notes').value = `${expectedStamp}BE done, lanjut QA test`;

  mockListeners.writes.length = 0;
  await t.saveNotesModal({ preventDefault() {} });
  assert.ok(document.getElementById('notesModal').classList.contains('hidden'));
  assert.ok(mockListeners.writes.some((w) => w.op === 'setDoc' && w.path.endsWith('/backlog/b-1') && w.data.notes.includes('BE done, lanjut QA test')));
  assert.ok(mockListeners.writes.some((w) => w.op === 'setDoc' && w.path.includes('/activity_logs/') && w.data.action === 'NOTES'));
});

test('16. Login branding buttons removed, Profile menu gated to Admin, and zero-PII global branding sync works', async () => {
  assert.ok(!htmlText.includes('id="authUiStudioBtn"'));
  assert.ok(/<(?:div|span) id="authBrandLogoBtn"[^>]*role="img"/.test(htmlText) && !/<button[^>]*id="authBrandLogoBtn"/.test(htmlText));
  assert.ok(/<(?:div|span) id="headerBrandLogoBtn"[^>]*role="img"/.test(htmlText) && !/<button[^>]*id="headerBrandLogoBtn"/.test(htmlText));
  assert.ok(!htmlText.includes("toggleBrandDoodlePopover(event, 'auth')") && !htmlText.includes("toggleBrandDoodlePopover(event, 'header')"));
  const profileSection = htmlText.match(/id="profilePopover"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/);
  assert.ok(profileSection && profileSection[0].includes('id="uiStudioBtn"') && profileSection[0].includes('id="brandDoodleProfileBtn"'));

  const brandingSnapEntry = mockListeners.snapshots.find((s) => s.path.endsWith('/settings/branding'));
  assert.ok(brandingSnapEntry);

  const uiBtn = document.getElementById('uiStudioBtn');
  const doodleBtn = document.getElementById('brandDoodleProfileBtn');

  for (const profileCase of [
    { email: 'dev@company.com', role: 'dev', status: 'approved', displayName: 'Dev User' },
    { email: 'ao@company.com', role: 'ao', status: 'approved', displayName: 'AO User' },
    { email: 'pending@company.com', role: 'admin', status: 'pending', displayName: 'Pending User' }
  ]) {
    t.setCurrentUserProfile(profileCase);
    t.updateHeaderForUser();
    assert.equal(t.canEditGlobalBranding(), false);
    assert.ok(uiBtn.classList.contains('hidden'));
    assert.ok(doodleBtn.classList.contains('hidden'));
    mockListeners.writes.length = 0;
    window.selectUiAccent('coral');
    window.selectBrandDoodleTheme('halloween');
    assert.equal(mockListeners.writes.length, 0);
  }

  t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin Tester' });
  t.updateHeaderForUser();
  assert.equal(t.canEditGlobalBranding(), true);
  assert.ok(!uiBtn.classList.contains('hidden') && !doodleBtn.classList.contains('hidden'));

  mockListeners.writes.length = 0;
  window.selectUiAccent('emerald');
  window.selectBrandDoodleTheme('batik');
  const brandingWrites = mockListeners.writes.filter((w) => w.op === 'setDoc' && w.path.endsWith('/settings/branding'));
  assert.equal(brandingWrites.length, 2);
  assert.deepEqual(Object.keys(brandingWrites[1].data).sort(), ['doodleCustomNote', 'doodleMode', 'doodleReducedMotion', 'uiAccent', 'uiConfetti', 'uiStyle', 'updatedAt']);

  await t.handleLogout();
  assert.ok(uiBtn.classList.contains('hidden') && doodleBtn.classList.contains('hidden'));
  mockListeners.writes.length = 0;
  brandingSnapEntry.onNext({
    exists: () => true,
    data: () => ({
      uiStyle: 'vibrant',
      uiAccent: 'ocean',
      uiConfetti: true,
      doodleMode: 'christmas',
      doodleCustomNote: 'Selamat Natal & Tahun Baru',
      doodleReducedMotion: false,
      updatedAt: Date.now()
    })
  });
  assert.equal(mockListeners.writes.length, 0);
  assert.equal(document.documentElement.getAttribute('data-ui-style'), 'vibrant');
  assert.equal(document.documentElement.getAttribute('data-ui-accent'), 'ocean');
  assert.ok(document.getElementById('authBrandLogoCanvas').innerHTML.includes('doodle-auth-christmas'));
});

test('17. Dynamic Team Roster CRUD syncs live pickers/selects and enforces AO/Admin RBAC', async () => {
  await seedAuthenticatedAdmin();
  t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin Tester' });
  t.updateHeaderForUser();

  assert.ok(!document.getElementById('openRosterSettingsBtn').classList.contains('hidden'));

  t.openRosterSettingsModal();
  assert.ok(!document.getElementById('rosterSettingsModal').classList.contains('hidden'));

  t.addRosterMember('androDev', 'Dimas');
  t.addRosterMember('uiDesigners', 'Sinta');

  mockListeners.writes.length = 0;
  await t.saveRosterSettings({ preventDefault() {} });

  const rosterWrite = mockListeners.writes.find((w) => w.op === 'setDoc' && w.path.endsWith('/settings/roster'));
  assert.ok(rosterWrite, 'Expected write to settings/roster');
  assert.deepEqual(Object.keys(rosterWrite.data).sort(), ['androDev', 'beDev', 'iosDev', 'qaDev', 'uiDesigners', 'updatedAt']);
  assert.ok(rosterWrite.data.androDev.includes('Dimas'));
  assert.ok(rosterWrite.data.uiDesigners.includes('Sinta'));
  assert.ok(t.DEV_OPTIONS.androDev.choices.includes('Dimas'));
  assert.ok(t.UI_DESIGNER_OPTIONS.includes('Sinta'));
  assert.ok(document.getElementById('bf-ui').innerHTML.includes('Sinta'));

  t.resetLocalRosterToDefaults();
  assert.ok(!t.UI_DESIGNER_OPTIONS.includes('Sinta'));

  t.applyRosterSettings({ ...rosterWrite.data, uiDesigners: ['Sinta', 'N/A'] });
  assert.ok(t.UI_DESIGNER_OPTIONS.includes('Sinta'));

  t.setCurrentUserProfile({ email: 'dev@company.com', role: 'dev', status: 'approved', displayName: 'Dev User' });
  t.updateHeaderForUser();
  assert.ok(document.getElementById('openRosterSettingsBtn').classList.contains('hidden'));
  t.closeRosterSettingsModal();
  t.openRosterSettingsModal();
  assert.ok(document.getElementById('rosterSettingsModal').classList.contains('hidden'));

  mockListeners.writes.length = 0;
  await t.saveRosterSettings({ preventDefault() {} });
  assert.equal(mockListeners.writes.length, 0);

  t.resetLocalRosterToDefaults();
});

test('18. Workspace JSON Backup & Restore excludes PII collections, supports Merge vs Replace, and restricts to Admin', async () => {
  await seedAuthenticatedAdmin();
  t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin Tester' });
  t.updateHeaderForUser();

  assert.ok(!document.getElementById('openWorkspaceBackupBtn').classList.contains('hidden'));

  const backup = t.buildWorkspaceBackupObject();
  assert.equal(backup.schemaVersion, 1);
  assert.equal(backup.app, 'axisnet-sprint-dashboard');
  assert.ok(Array.isArray(backup.data.backlog) && backup.data.backlog.length > 0);
  assert.ok(Array.isArray(backup.data.finished));
  assert.ok(Array.isArray(backup.data.stored_deploy_items));
  assert.ok(Array.isArray(backup.data.release_items));
  assert.ok(Array.isArray(backup.data.release_versions));
  assert.ok(Array.isArray(backup.data.sprints));
  assert.ok(backup.data.settings.workspace && backup.data.settings.roster && backup.data.settings.branding);

  for (const forbidden of ['users', 'login_logs', 'admin_settings', 'presence']) {
    assert.equal(Object.prototype.hasOwnProperty.call(backup.data, forbidden), false);
    assert.equal(Object.prototype.hasOwnProperty.call(backup.data.settings, forbidden), false);
  }

  assert.throws(() => t.parseWorkspaceBackupJson('not json'), /JSON/);
  const maliciousPayload = {
    schemaVersion: 1,
    exportedAt: backup.exportedAt,
    data: {
      backlog: [{
        id: 'b_imp_1',
        name: 'Restored Task',
        sprint: 'Sprint 1',
        release: 'v1.2.0',
        figma: true,
        figmaUrl: 'javascript:alert(1)'
      }],
      finished: [],
      stored_deploy_items: [],
      release_items: [],
      release_versions: [],
      sprints: []
    }
  };

  const sanitized = t.parseWorkspaceBackupJson(JSON.stringify(maliciousPayload));
  assert.ok(sanitized.exportedAtIso.length >= 10);
  assert.equal(sanitized.data.backlog[0].figmaUrl, '');

  // Merge mode (keeps existing b-1)
  t.openWorkspaceBackupModal();
  await t.handleBackupJsonFileSelect(null, JSON.stringify(maliciousPayload));
  document.getElementById('backupReplaceModeCheck').checked = false;
  mockListeners.batches.length = 0;
  await t.executeWorkspaceBackupRestore(true);
  assert.ok(mockListeners.batches.length > 0);
  const mergeOps = mockListeners.batches.flat();
  assert.ok(mergeOps.some((o) => o.op === 'set' && o.path.endsWith('/backlog/b_imp_1')));
  assert.ok(!mergeOps.some((o) => o.op === 'delete' && o.path.endsWith('/backlog/b-1')));

  // Replace mode (deletes stale b-1 and sets b_imp_1)
  t.openWorkspaceBackupModal();
  await t.handleBackupJsonFileSelect(null, JSON.stringify(maliciousPayload));
  document.getElementById('backupReplaceModeCheck').checked = true;
  mockListeners.batches.length = 0;
  await t.executeWorkspaceBackupRestore(true);
  const replaceOps = mockListeners.batches.flat();
  assert.ok(replaceOps.some((o) => o.op === 'delete' && o.path.endsWith('/backlog/b-1')));
  assert.ok(replaceOps.some((o) => o.op === 'set' && o.path.endsWith('/backlog/b_imp_1')));

  // Non-admin RBAC denial
  t.setCurrentUserProfile({ email: 'ao@company.com', role: 'ao', status: 'approved', displayName: 'AO User' });
  t.updateHeaderForUser();
  assert.ok(document.getElementById('openWorkspaceBackupBtn').classList.contains('hidden'));
  mockListeners.batches.length = 0;
  await t.handleBackupJsonFileSelect(null, JSON.stringify(maliciousPayload));
  await t.executeWorkspaceBackupRestore(true);
  assert.equal(mockListeners.batches.length, 0);
});

test('19. Bulk CSV/JIRA Import handles RFC-4180 CSV, skips duplicate JIRA keys, writes batch, and enforces AO/Admin RBAC', async () => {
  await seedAuthenticatedAdmin();
  t.setCurrentUserProfile({ email: 'ao@company.com', role: 'ao', status: 'approved', displayName: 'AO User' });
  t.updateHeaderForUser();
  assert.ok(!document.getElementById('openImportCsvBtn').classList.contains('hidden'));

  const bomCsv = '\uFEFFSummary,Issue Key,Issue Type,Sprint,Fix Version/s,Story Points,Description\n' +
    '"Fix ""Promo, Card"" Flow",NSA-9001,Bug,"Sprint 1","v1.2.0",5,"Line 1\nLine 2"\n' +
    'Duplicate Existing,NSA-1001,Story,"Sprint 1","v1.2.0",3,Duplicate row\n' +
    ',NSA-EMPTY,Story,"Sprint 1","v1.2.0",2,Missing title\n';

  const rows = t.parseCsvText(bomCsv);
  assert.equal(rows.length, 4);
  assert.equal(rows[1][0], 'Fix "Promo, Card" Flow');
  assert.equal(rows[1][6], 'Line 1\nLine 2');

  const mapped = t.mapCsvRowsToBacklogItems(rows, {
    existingItems: t.getBacklogItems(),
    skipDuplicates: true,
    defaultSprint: 'Sprint 1',
    defaultRelease: 'v1.2.0'
  });
  assert.equal(mapped.items.length, 1);
  assert.equal(mapped.items[0].jiraKey, 'NSA-9001');
  assert.equal(mapped.items[0].category, 'Bugfix');
  assert.equal('androPts' in mapped.items[0], false);
  assert.equal('storyPoints' in mapped.items[0], false);
  assert.equal(mapped.skippedDuplicates.length, 1);
  assert.equal(mapped.invalidRows.length, 1);

  t.openImportCsvModal();
  await t.handleImportCsvFileSelect(null, bomCsv);
  assert.ok(document.getElementById('importCsvSummary').innerHTML.includes('1 Siap Import'));

  mockListeners.batches.length = 0;
  await t.executeImportCsv();
  const importedOps = mockListeners.batches.flat();
  assert.equal(importedOps.length, 1);
  assert.ok(importedOps[0].path.includes('/backlog/'));
  assert.equal(importedOps[0].data.jiraKey, 'NSA-9001');

  t.setCurrentUserProfile({ email: 'dev@company.com', role: 'dev', status: 'approved', displayName: 'Dev User' });
  t.updateHeaderForUser();
  assert.ok(document.getElementById('openImportCsvBtn').classList.contains('hidden'));
  t.closeImportCsvModal();
  t.openImportCsvModal();
  assert.ok(document.getElementById('importCsvModal').classList.contains('hidden'));
});

test('20. Browser tab title shows pending count only for Admin and resets on zero, non-admin, and logout', async () => {
  await seedAuthenticatedAdmin();
  t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin Tester' });
  t.setAllUsers([
    { email: 'admin@axisnet.test', role: 'admin', status: 'approved' },
    { email: 'u1@company.com', role: 'dev', status: 'pending' },
    { email: 'u2@company.com', role: 'ao', status: 'pending' }
  ]);
  t.updateAdminBadgesAndLists();
  assert.equal(document.title, `(2) ${t.BASE_DOCUMENT_TITLE}`);

  t.setAllUsers([{ email: 'admin@axisnet.test', role: 'admin', status: 'approved' }]);
  t.updateAdminBadgesAndLists();
  assert.equal(document.title, t.BASE_DOCUMENT_TITLE);

  t.setAllUsers([
    { email: 'admin@axisnet.test', role: 'admin', status: 'approved' },
    { email: 'u1@company.com', role: 'dev', status: 'pending' }
  ]);
  t.setCurrentUserProfile({ email: 'dev@company.com', role: 'dev', status: 'approved' });
  t.updateAdminBadgesAndLists();
  t.updateHeaderForUser();
  assert.equal(document.title, t.BASE_DOCUMENT_TITLE);

  t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved' });
  t.updateAdminBadgesAndLists();
  assert.equal(document.title, `(1) ${t.BASE_DOCUMENT_TITLE}`);

  await t.handleLogout();
  assert.equal(document.title, t.BASE_DOCUMENT_TITLE);
});

test('21. Release Date schedule auto-rolls over expired Next Release and switches displayed release items', async () => {
  await seedAuthenticatedAdmin();
  try {
    t.resetReleaseRolloverGuard();
    t.setCurrentUserProfile({ email: 'ao@axisnet.test', role: 'ao', status: 'approved', displayName: 'AO Tester' });
    t.updateHeaderForUser();

    // 1) Pure WIB date & version increment helpers
    assert.equal(t.getTodayWibIsoDate(new Date(Date.UTC(2026, 11, 20, 18, 0, 0))), '2026-12-21');
    assert.equal(t.getTodayWibIsoDate(new Date(Date.UTC(2026, 11, 20, 16, 59, 0))), '2026-12-20');
    assert.equal(t.diffDaysIso('2026-12-20', '2026-12-25'), 5);
    assert.equal(t.diffDaysIso('2026-12-25', '2026-12-20'), -5);
    assert.equal(t.diffDaysIso('2026-12-20', '2026-12-20'), 0);
    assert.equal(t.incrementReleaseVersion('v.11.4'), 'v.11.5');
    const monthLabel = t.formatMonthYearFromIso('2027-01-25');
    assert.equal(monthLabel, 'January 2027');

    const sanitizedRv = t.sanitizeReleaseVersionDoc({
      id: 'rel_11_4',
      version: 'v.11.4',
      targetMonth: 'Desember 2026',
      releaseDate: '2026-12-20',
      isNextRelease: true
    });
    assert.equal(sanitizedRv.releaseDate, '2026-12-20');
    assert.equal(t.sanitizeReleaseVersionDoc({ id: 'rel_bad', version: 'v.11.4', releaseDate: 'invalid' }).releaseDate, '');

    // Pure resolveActiveReleaseSchedule across before, Hari-H, after (existing v.11.5), and after (auto-create)
    const versionsOnly114 = [
      { id: 'rel_11_4', version: 'v.11.4', targetMonth: 'Desember 2026', releaseDate: '2026-12-20', isNextRelease: true },
      { id: 'rel_11_3', version: 'v.11.3', targetMonth: 'November 2026', releaseDate: '2026-11-20', isNextRelease: false }
    ];
    const beforeSched = t.resolveActiveReleaseSchedule(versionsOnly114, '2026-12-19');
    assert.equal(beforeSched.activeRelease?.version, 'v.11.4');
    assert.equal(beforeSched.rolledOver, false);

    const hariHSched = t.resolveActiveReleaseSchedule(versionsOnly114, '2026-12-20');
    assert.equal(hariHSched.activeRelease?.version, 'v.11.4');
    assert.equal(hariHSched.rolledOver, false);

    const afterAutoCreate = t.resolveActiveReleaseSchedule(versionsOnly114, '2026-12-21');
    assert.equal(afterAutoCreate.rolledOver, true);
    assert.equal(afterAutoCreate.activeRelease?.version, 'v.11.5');
    assert.equal(Boolean(afterAutoCreate.autoCreatedRelease), true);

    const versionsWith115 = [
      { id: 'rel_11_5', version: 'v.11.5', targetMonth: 'January 2027', releaseDate: '2027-01-25', isNextRelease: false },
      ...versionsOnly114
    ];
    const afterExisting = t.resolveActiveReleaseSchedule(versionsWith115, '2026-12-21');
    assert.equal(afterExisting.rolledOver, true);
    assert.equal(afterExisting.activeRelease?.version, 'v.11.5');
    assert.equal(afterExisting.autoCreatedRelease, null);

    // 2) Live state & DOM filtering: __ACTIVE__ shows v.11.4 before expiry
    t.setFilters('ALL');
    const todayWib = t.getTodayWibIsoDate();
    const tomorrowWib = t.getTodayWibIsoDate(new Date(Date.now() + 86400000));
    const yesterdayWib = t.getTodayWibIsoDate(new Date(Date.now() - 86400000));
    const oldWib = t.getTodayWibIsoDate(new Date(Date.now() - 30 * 86400000));
    const futureNextWib = t.getTodayWibIsoDate(new Date(Date.now() + 30 * 86400000));

    t.setReleaseVersions([
      { id: 'rel_11_5', version: 'v.11.5', targetMonth: 'Berikutnya', releaseDate: futureNextWib, isNextRelease: false },
      { id: 'rel_11_4', version: 'v.11.4', targetMonth: 'Aktif', releaseDate: tomorrowWib, isNextRelease: true },
      { id: 'rel_11_3', version: 'v.11.3', targetMonth: 'Selesai', releaseDate: oldWib, isNextRelease: false }
    ]);
    t.setReleaseItems([
      { id: 'ri_11_5', name: 'Next Release Feature v11.5', sprint: 'Sprint 2', jiraKey: 'NSA-205', category: 'Payment', fePlatforms: ['Android'], feDevs: ['Ilham'], releaseVersion: 'v.11.5' },
      { id: 'ri_11_4', name: 'Current Active Feature v11.4', sprint: 'Sprint 1', jiraKey: 'NSA-204', category: 'Core', fePlatforms: ['iOS'], feDevs: ['Riyad'], releaseVersion: 'v.11.4' },
      { id: 'ri_11_3', name: 'Past Release Feature v11.3', sprint: 'Sprint 0', jiraKey: 'NSA-203', category: 'Legacy', fePlatforms: ['Android'], feDevs: ['Hari'], releaseVersion: 'v.11.3' }
    ]);

    document.getElementById('releaseVersionFilter').value = '__ACTIVE__';
    t.renderReleaseItemsView();

    const beforeHtml = document.getElementById('releaseItemsTableBody').innerHTML;
    assert.ok(beforeHtml.includes('Current Active Feature v11.4'));
    assert.ok(!beforeHtml.includes('Past Release Feature v11.3'));
    assert.ok(!beforeHtml.includes('Next Release Feature v11.5'));
    assert.ok(document.getElementById('nextReleaseBadge').textContent.includes('Next Release: v.11.4'));
    assert.ok(document.getElementById('activeReleaseCountdownBadge').textContent.includes('H-1'));
    assert.equal(document.getElementById('activeReleaseDateVersionLabel').textContent, 'v.11.4');
    assert.equal(document.getElementById('activeReleaseDateInput').value, tomorrowWib);
    assert.equal(document.getElementById('activeReleaseDateInput').disabled, false);

    // Hari-H remains active without rolling over
    mockListeners.batches.length = 0;
    await t.updateActiveReleaseDate(todayWib);
    assert.equal(t.getDefaultNextReleaseVersion(), 'v.11.4');
    assert.ok(document.getElementById('activeReleaseCountdownBadge').textContent.includes('Hari Ini Release!'));
    assert.ok(document.getElementById('releaseItemsTableBody').innerHTML.includes('Current Active Feature v11.4'));

    // 3) Passing the release date triggers auto-rollover to v.11.5 & switches items
    mockListeners.batches.length = 0;
    mockListeners.writes.length = 0;
    t.resetReleaseRolloverGuard();
    await t.updateActiveReleaseDate(yesterdayWib);

    assert.equal(t.getDefaultNextReleaseVersion(), 'v.11.5');
    assert.ok(document.getElementById('nextReleaseBadge').textContent.includes('Next Release: v.11.5'));
    assert.equal(document.getElementById('activeReleaseDateVersionLabel').textContent, 'v.11.5');

    const batchOps = mockListeners.batches.flat();
    const rolledTo115 = batchOps.find((op) => op.path?.endsWith('/release_versions/rel_11_5') && op.data?.isNextRelease === true);
    assert.ok(rolledTo115);

    const afterHtml = document.getElementById('releaseItemsTableBody').innerHTML;
    assert.ok(afterHtml.includes('Next Release Feature v11.5'));
    assert.ok(!afterHtml.includes('Current Active Feature v11.4'));

    // showAllReleaseVersions lets user inspect all historical & upcoming items
    t.showAllReleaseVersions();
    const allHtml = document.getElementById('releaseItemsTableBody').innerHTML;
    assert.ok(allHtml.includes('Next Release Feature v11.5'));
    assert.ok(allHtml.includes('Current Active Feature v11.4'));
    assert.ok(allHtml.includes('Past Release Feature v11.3'));

    // 4) Dev role RBAC: date input disabled, update writes 0 Firestore docs, but still views rolled-over version
    document.getElementById('releaseVersionFilter').value = '__ACTIVE__';
    t.resetReleaseRolloverGuard();
    t.setReleaseVersions([
      { id: 'rel_11_4', version: 'v.11.4', targetMonth: 'Expired', releaseDate: yesterdayWib, isNextRelease: true },
      { id: 'rel_11_5', version: 'v.11.5', targetMonth: 'Active Next', releaseDate: futureNextWib, isNextRelease: false }
    ]);
    t.setCurrentUserProfile({ email: 'dev@axisnet.test', role: 'dev', status: 'approved', displayName: 'Dev Tester' });
    t.updateHeaderForUser();
    mockListeners.batches.length = 0;
    mockListeners.writes.length = 0;

    await t.syncReleaseRolloverIfNeeded();
    t.renderReleaseItemsView();
    assert.equal(document.getElementById('activeReleaseDateInput').disabled, true);
    assert.ok(document.getElementById('releaseItemsTableBody').innerHTML.includes('Next Release Feature v11.5'));

    await t.updateActiveReleaseDate(tomorrowWib);
    assert.equal(mockListeners.batches.length, 0);
    assert.equal(mockListeners.writes.length, 0);
  } finally {
    document.getElementById('releaseVersionFilter').value = '__ACTIVE__';
    await t.handleLogout();
  }
});

test('22. JIRA links render compact NSA-xxxxx label across all tabs while preserving exact clickable URLs', async () => {
  await seedAuthenticatedAdmin();
  try {
    t.setCurrentUserProfile({ email: 'ao@axisnet.test', role: 'ao', status: 'approved', displayName: 'AO Tester' });
    t.updateHeaderForUser();
    t.setFilters('ALL');

    // 1) Pure extractJiraDisplayKey across URL and non-URL formats
    assert.equal(t.extractJiraDisplayKey('https://jira.xl.co.id/browse/NSA-54700'), 'NSA-54700');
    assert.equal(t.extractJiraDisplayKey('https://jira.xl.co.id/browse/NSA-54700?atlOrigin=1#comment-99'), 'NSA-54700');
    assert.equal(t.extractJiraDisplayKey('https://xlaxiata.atlassian.net/jira/software/projects/NSA/boards/12?selectedIssue=nsa-54700'), 'NSA-54700');
    assert.equal(t.extractJiraDisplayKey('https://jira.xl.co.id/projects/NSA/issues/NSA-54700'), 'NSA-54700');
    assert.equal(t.extractJiraDisplayKey('jira.xl.co.id/browse/NSA-54700'), 'NSA-54700');
    assert.equal(t.extractJiraDisplayKey('nsa-54700'), 'NSA-54700');
    assert.equal(t.extractJiraDisplayKey('https://jira.xl.co.id/browse/AXIS-123'), 'AXIS-123');
    assert.equal(t.extractJiraDisplayKey('https://example.com/some/page#comment-123'), 'example.com');
    assert.equal(t.extractJiraDisplayKey('Sprint 119'), 'Sprint 119');
    assert.equal(t.extractJiraDisplayKey('RELEASE_ROLLOVER'), 'RELEASE_ROLLOVER');

    // 2) URL preservation & XSS safety
    const fullUrl = 'https://xlaxiata.atlassian.net/browse/NSA-54700?atlOrigin=abc';
    assert.equal(t.getJiraUrl(fullUrl), fullUrl);
    assert.equal(t.getJiraUrl('jira.xl.co.id/browse/NSA-54700'), 'https://jira.xl.co.id/browse/NSA-54700');
    assert.equal(t.normalizeJiraUrlInput('javascript:alert(1)'), '');
    assert.ok(t.getJiraUrl('javascript:alert(1)').startsWith('https://'));

    const linkHtml = t.renderJiraLink(fullUrl);
    assert.ok(linkHtml.includes(`href="${fullUrl}"`));
    assert.ok(linkHtml.includes('>NSA-54700<'));
    assert.equal(linkHtml.replace(/<[^>]+>/g, '').trim(), 'NSA-54700');

    // 3) CSV deduplication treats full JIRA URL and NSA-54700 as duplicates + preview renders compact key
    const csvWithUrl = 'Summary,Issue Key,Issue Type,Sprint,Fix Version/s,Story Points\n' +
      `"Full URL Import","${fullUrl}",Story,"Sprint 1","v.11.4",3\n` +
      '"Duplicate Compact Key","NSA-54700",Story,"Sprint 1","v.11.4",2\n';
    const csvRows = t.parseCsvText(csvWithUrl);
    const csvMapped = t.mapCsvRowsToBacklogItems(csvRows, { existingItems: [] });
    assert.equal(csvMapped.items.length, 1);
    assert.equal(csvMapped.items[0].jiraKey, fullUrl);
    assert.equal(csvMapped.skippedDuplicates.length, 1);

    t.openImportCsvModal();
    await t.handleImportCsvFileSelect(null, csvWithUrl);
    const csvPreviewHtml = document.getElementById('importCsvPreviewBody').innerHTML;
    assert.ok(csvPreviewHtml.includes('>NSA-54700<'));
    assert.ok(!csvPreviewHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));
    t.closeImportCsvModal();

    // 4) Cross-tab DOM verification with full JIRA URL
    const backlogUrlItem = {
      id: 'b_url_1',
      order: 1,
      name: 'Compact JIRA Link Feature',
      sprint: 'Sprint 1',
      release: 'v.11.4',
      uiDesigner: 'Bimbim',
      jiraKey: fullUrl,
      figma: false,
      figmaUrl: '',
      category: 'New Feature',
      androDev: ['Ilham'],
      androStatus: 'In Progress',
      iosDev: [],
      iosStatus: 'N/A',
      beDev: [],
      beStatus: 'N/A',
      qaDev: [],
      qaStatus: 'N/A',
      overallStatus: 'Hold',
      notes: 'Waiting API'
    };
    const backlogProgressItem = {
      ...backlogUrlItem,
      id: 'b_url_2',
      order: 2,
      overallStatus: 'In Progress',
      notes: ''
    };
    t.setBacklogItems([backlogUrlItem, backlogProgressItem]);
    t.setActivityLogs([{
      id: 'log_url_1',
      actorName: 'AO Tester',
      actorEmail: 'ao@axisnet.test',
      action: 'UPDATE',
      targetKey: fullUrl,
      targetName: 'Compact JIRA Link Feature',
      detail: 'mengedit status',
      timestamp: Date.now()
    }]);
    t.setDeployItems([{
      id: 'f_url_1',
      order: 1,
      name: 'Deploy Full URL Feature',
      sprint: 'Sprint 1',
      release: 'v.11.4',
      jiraKey: fullUrl,
      deploymentStatus: 'Waiting',
      deploymentDate: '',
      pentestStatus: 'Waiting'
    }]);
    t.setStoredDeployItems([{
      id: 'st_url_1',
      name: 'Stored Full URL Feature',
      sprint: 'Sprint 1',
      release: 'v.11.4',
      jiraKey: fullUrl,
      deploymentDate: '2026-12-20',
      pentestStatus: 'Done',
      storedBy: 'AO Tester',
      storedAt: Date.now()
    }]);
    t.setReleaseItems([{
      id: 'rel_url_1',
      name: 'Release Full URL Feature',
      sprint: 'Sprint 1',
      jiraKey: fullUrl,
      category: 'New Feature',
      fePlatforms: ['Android'],
      feDevs: ['Ilham'],
      releaseVersion: 'v.11.4'
    }]);

    // Tab 1: Executive Dashboard Watchlist + Recent Activity
    t.renderDashboard();
    t.renderRecentActivity();
    const watchlistHtml = document.getElementById('watchlistTableBody').innerHTML;
    const activityHtml = document.getElementById('recentActivityList').innerHTML;
    assert.ok(watchlistHtml.includes(`href="${fullUrl}"`));
    assert.ok(watchlistHtml.includes('>NSA-54700<'));
    assert.ok(!watchlistHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));
    assert.ok(activityHtml.includes(`href="${fullUrl}"`));
    assert.ok(activityHtml.includes('>NSA-54700<'));
    assert.ok(!activityHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));

    // Tab 2: Sprint Backlog Table + Kanban + Notes Modal + Carry-Over Modal + Standup Modal
    t.renderBacklogTable();
    t.renderBacklogKanban();
    const backlogHtml = document.getElementById('backlogTableBody').innerHTML;
    const kanbanHtml = document.getElementById('backlogKanbanContainer').innerHTML;
    assert.ok(backlogHtml.includes(`href="${fullUrl}"`) && backlogHtml.includes('>NSA-54700<'));
    assert.ok(!backlogHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));
    assert.ok(kanbanHtml.includes(`href="${fullUrl}"`) && kanbanHtml.includes('>NSA-54700<'));
    assert.ok(!kanbanHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));

    t.openNotesModal('b_url_1');
    const nmMeta = document.getElementById('nm-meta').textContent;
    assert.ok(nmMeta.includes('NSA-54700'));
    assert.ok(!nmMeta.includes('https://'));

    document.getElementById('coSourceSprint').value = 'Sprint 1';
    t.renderCarryOverPreview();
    const coHtml = document.getElementById('coPreviewList').innerHTML;
    assert.ok(coHtml.includes(`href="${fullUrl}"`) && coHtml.includes('>NSA-54700<'));
    assert.ok(!coHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));

    t.openStandupModal();
    const standupHtml = document.getElementById('standupContent').innerHTML;
    assert.ok(standupHtml.includes(`href="${fullUrl}"`) && standupHtml.includes('>NSA-54700<'));
    assert.ok(!standupHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));

    // Tab 3: Deploy Items Table + Stored Archive Modal
    t.renderFinishedTable();
    t.renderStoredItemsModal();
    const finishedHtml = document.getElementById('finishedTableBody').innerHTML;
    const storedHtml = document.getElementById('storedItemsTableBody').innerHTML;
    assert.ok(finishedHtml.includes(`href="${fullUrl}"`) && finishedHtml.includes('>NSA-54700<'));
    assert.ok(!finishedHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));
    assert.ok(storedHtml.includes(`href="${fullUrl}"`) && storedHtml.includes('>NSA-54700<'));
    assert.ok(!storedHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));

    // Tab 4: Release Items Table
    document.getElementById('releaseVersionFilter').value = 'ALL';
    t.renderReleaseItemsView();
    const releaseHtml = document.getElementById('releaseItemsTableBody').innerHTML;
    assert.ok(releaseHtml.includes(`href="${fullUrl}"`) && releaseHtml.includes('>NSA-54700<'));
    assert.ok(!releaseHtml.replace(/<[^>]+>/g, '').includes('xlaxiata.atlassian.net'));
  } finally {
    document.getElementById('releaseVersionFilter').value = '__ACTIVE__';
    await t.handleLogout();
  }
});

test('23. Today WIB date renders beside Daily Standup 10:30 time across auth header, app header, and Standup modal', async () => {
  assert.equal(t.formatTodayWibIndo(new Date(Date.UTC(2026, 11, 17, 17, 0, 0))), 'Jumat, 18 Des 2026');
  assert.equal(t.formatTodayWibIndo(new Date(Date.UTC(2026, 11, 17, 16, 59, 0))), 'Kamis, 17 Des 2026');

  const label = t.updateTodayDateDisplays(new Date(Date.UTC(2026, 11, 18, 3, 30, 0)));
  assert.equal(label, 'Jumat, 18 Des 2026');
  assert.equal(document.getElementById('authTodayDate').textContent, 'Jumat, 18 Des 2026');
  assert.equal(document.getElementById('headerTodayDate').textContent, 'Jumat, 18 Des 2026');
  assert.equal(document.getElementById('standupModalTodayDate').textContent, 'Jumat, 18 Des 2026');

  const liveLabel = t.updateTodayDateDisplays();
  assert.equal(document.getElementById('authTodayDate').textContent, liveLabel);
  assert.equal(document.getElementById('headerTodayDate').textContent, liveLabel);
  assert.equal(document.getElementById('standupModalTodayDate').textContent, liveLabel);
});

test('24. Story Points removed across Backlog, Kanban, Dashboard, RBAC, CSV, and sanitizers', async () => {
  const utils = await import(path.join(REPO_DIR, 'public/js/utils.js'));
  const legacyItem = {
    id: 'b_legacy_pts',
    order: 1,
    name: 'Legacy Points Item',
    sprint: 'Sprint 1',
    release: 'v1.2.0',
    uiDesigner: 'Nadia',
    jiraKey: 'NSA-7777',
    figma: false,
    figmaUrl: '',
    category: 'Improvement',
    androPts: 8, androDev: [], androStatus: 'N/A',
    iosPts: 5, iosDev: ['Rafi'], iosStatus: 'In Progress',
    bePts: 3, beDev: [], beStatus: 'N/A',
    qaPts: 2, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'In Progress',
    notes: ''
  };
  const savedBacklog = [...t.getBacklogItems()];

  try {
    // Sanitizer strips legacy *Pts from Firestore docs
    const sanitized = utils.sanitizeBacklogDoc(legacyItem, legacyItem.id);
    for (const key of ['androPts', 'iosPts', 'bePts', 'qaPts']) {
      assert.equal(key in sanitized, false, `${key} must be stripped`);
    }
    assert.equal(utils.sanitizeBacklogDoc === undefined, false);
    assert.equal(typeof utils.clampPts, 'undefined');

    // Legacy androPts alone no longer counts as Android frontend work
    assert.equal(t.hasFrontendWork({ ...legacyItem, iosDev: [], iosStatus: 'N/A' }), false);
    assert.equal(t.hasFrontendWork(legacyItem), true);

    // RBAC: no role may edit *Pts fields
    for (const role of ['admin', 'ao', 'dev']) {
      t.setCurrentUserProfile({ email: `${role}@axisnet.test`, role, status: 'approved', displayName: role });
      for (const field of ['androPts', 'iosPts', 'bePts', 'qaPts']) {
        assert.equal(t.canEditBacklogField(field), false, `${role} must not edit ${field}`);
      }
    }
    t.setCurrentUserProfile({ email: 'dev@axisnet.test', role: 'dev', status: 'approved', displayName: 'dev' });
    assert.equal(t.canEditBacklogField('notes'), true);
    assert.equal(t.canEditBacklogField('androDev'), true);
    t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin Tester' });

    // Backlog table + Kanban render without any points UI
    t.setFilters('ALL');
    t.setBacklogItems([legacyItem]);
    t.renderBacklogTable();
    const tableHtml = document.getElementById('backlogTableBody').innerHTML;
    assert.ok(tableHtml.includes('Legacy Points Item'));
    assert.ok(!tableHtml.includes('data-pts-id'));
    assert.ok(!/Unestimated|\bpts\b|Story Points/i.test(tableHtml));

    t.renderBacklogKanban();
    const kanbanHtml = document.getElementById('backlogKanbanContainer')?.innerHTML || '';
    assert.ok(kanbanHtml.includes('Legacy Points Item'));
    assert.ok(!/\bpts\b|Story Points|Unestimated/i.test(kanbanHtml));

    // Static HTML copy no longer mentions story points
    assert.ok(!/story\s*points?/i.test(htmlText));
  } finally {
    t.setBacklogItems(savedBacklog);
    t.setCurrentUserProfile({ email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin Tester' });
  }
});

test('25. Store Item works for Regression Release and auto-adds the item to Release Items by its release version', async () => {
  const deployMod = await import(path.join(REPO_DIR, 'public/js/deploy.js'));
  assert.equal(deployMod.canStoreDeployStatus('Regression Release'), true);
  assert.equal(deployMod.canStoreDeployStatus('Done'), true);
  assert.equal(deployMod.canStoreDeployStatus('Waiting'), false);

  await seedAuthenticatedAdmin();
  try {
    t.setCurrentUserProfile({ email: 'ao@axisnet.test', role: 'ao', status: 'approved', displayName: 'AO Tester' });
    t.updateHeaderForUser();
    t.setFilters('ALL');

    const regressionItem = {
      id: 'f_reg_1',
      order: 1,
      name: 'Regression Feature',
      sprint: 'Sprint 120',
      release: 'v.11.5',
      jiraKey: 'NSA-60001',
      deploymentStatus: 'Regression Release',
      deploymentDate: '2026-12-29',
      pentestStatus: 'No Need',
      fromBacklog: {
        id: 'b_reg_1', name: 'Regression Feature', category: 'Improvement',
        androDev: ['Ilham'], androStatus: 'Done', iosDev: [], iosStatus: 'N/A',
        beDev: ['Hari'], beStatus: 'Done', qaDev: [], qaStatus: 'N/A', notes: 'DS ok'
      }
    };
    const waitingItem = { ...regressionItem, id: 'f_wait_1', name: 'Waiting Feature', jiraKey: 'NSA-60002', deploymentStatus: 'Waiting', fromBacklog: undefined };
    const existingRelease = {
      id: 'rel_b_done_1', backlogId: 'b_done_1', name: 'Done Feature', sprint: 'Sprint 119', jiraKey: 'NSA-60003',
      category: 'New Feature', fePlatforms: ['iOS'], feDevs: ['Rafi (iOS)'], releaseVersion: 'v.11.4',
      releaseNotes: 'keep me', addedAt: 1700000000000
    };
    const doneItem = {
      ...regressionItem, id: 'f_done_1', name: 'Done Feature', jiraKey: 'NSA-60003', release: 'v.11.6',
      deploymentStatus: 'Done', fromBacklog: { ...regressionItem.fromBacklog, id: 'b_done_1', name: 'Done Feature' }
    };
    t.setDeployItems([regressionItem, waitingItem, doneItem]);
    t.setReleaseItems([existingRelease]);

    // Store button enabled for Regression Release + Done, disabled for Waiting
    t.renderFinishedTable();
    const rows = document.getElementById('finishedTableBody').innerHTML.split('<tr').slice(1);
    const rowFor = (name) => rows.find((r) => r.includes(name)) || '';
    const storeBtn = (row) => (row.match(/<button[^>]*data-action="store-deploy"[^>]*>/) || [''])[0];
    assert.ok(!/\sdisabled[\s>]/.test(storeBtn(rowFor('Regression Feature'))));
    assert.ok(!/\sdisabled[\s>]/.test(storeBtn(rowFor('Done Feature'))));
    assert.ok(/\sdisabled[\s>]/.test(storeBtn(rowFor('Waiting Feature'))));

    // Waiting item cannot be stored
    mockListeners.batches.length = 0;
    await window.storeDeployItem('f_wait_1');
    assert.equal(mockListeners.batches.length, 0);

    // Regression Release item: archive + new Release Item with matching version, in one batch
    mockListeners.batches.length = 0;
    await window.storeDeployItem('f_reg_1');
    assert.equal(mockListeners.batches.length, 1);
    const batch = mockListeners.batches[0];
    assert.ok(batch.some((op) => op.op === 'set' && op.path.includes('/stored_deploy_items/stored_f_reg_1_')));
    assert.ok(batch.some((op) => op.op === 'delete' && op.path.endsWith('/finished/f_reg_1')));
    const relOp = batch.find((op) => op.op === 'set' && op.path.endsWith('/release_items/rel_b_reg_1'));
    assert.ok(relOp, 'release item must be written');
    assert.deepEqual(relOp.opts, { merge: true });
    assert.equal(relOp.data.releaseVersion, 'v.11.5');
    assert.equal(relOp.data.backlogId, 'b_reg_1');
    assert.equal(relOp.data.jiraKey, 'NSA-60001');
    assert.equal(relOp.data.category, 'Improvement');
    assert.deepEqual(relOp.data.fePlatforms, ['Android']);
    assert.deepEqual(relOp.data.feDevs, ['Ilham (Android)']);
    assert.equal(relOp.data.releaseNotes, 'DS ok');
    const allowedRelKeys = ['id', 'backlogId', 'name', 'sprint', 'jiraKey', 'category', 'fePlatforms', 'feDevs', 'releaseVersion', 'releaseNotes', 'addedAt', 'updatedAt'];
    assert.ok(Object.keys(relOp.data).every((k) => allowedRelKeys.includes(k)));

    // Done item with an existing release row: keep id/backlogId/addedAt/notes, move to deploy release version
    mockListeners.batches.length = 0;
    await window.storeDeployItem('f_done_1');
    const relDone = mockListeners.batches[0].find((op) => op.op === 'set' && op.path.includes('/release_items/'));
    assert.ok(relDone.path.endsWith('/release_items/rel_b_done_1'));
    assert.equal(relDone.data.releaseVersion, 'v.11.6');
    assert.equal(relDone.data.addedAt, 1700000000000);
    assert.equal(relDone.data.backlogId, 'b_done_1');
    assert.equal(relDone.data.releaseNotes, 'keep me');
    assert.deepEqual(relDone.data.fePlatforms, ['iOS']);

    // Manual deploy item without backlog snapshot still lands in Release Items
    const manual = deployMod.buildReleaseItemFromDeploy({ releaseItems: [], getDefaultNextReleaseVersion: () => 'v.11.4' },
      { id: 'f_manual', name: 'Manual Deploy', sprint: 'Sprint 120', release: '', jiraKey: '' }, 123);
    assert.equal(manual.id, 'rel_f_manual');
    assert.equal(manual.releaseVersion, 'v.11.4');
    assert.deepEqual(manual.fePlatforms, []);
    assert.equal(manual.addedAt, 123);
  } finally {
    t.setDeployItems([]);
    t.setReleaseItems([]);
    await t.handleLogout();
  }
});

test('26. Security hardening: CSV formula guard, password strength, 14-day TTL, SRI/CSP headers, and admin lockout guards', async () => {
  // 1) CSV formula neutralization
  assert.equal(t.csvEscape('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(t.csvEscape('+1+1'), `"'+1+1"`);
  assert.equal(t.csvEscape('-cmd'), `"'-cmd"`);
  assert.equal(t.csvEscape('@import'), `"'@import"`);
  assert.equal(t.csvEscape('\t=1'), `"'\t=1"`);
  assert.equal(t.csvEscape('  =CMD()'), `"'  =CMD()"`);
  assert.equal(t.csvEscape('Normal "Quoted" Title'), `"Normal ""Quoted"" Title"`);

  // 2) Strong password validator
  assert.equal(t.validatePasswordStrength('short1A').valid, false);
  assert.equal(t.validatePasswordStrength('alllowercase123').valid, false);
  assert.equal(t.validatePasswordStrength('ALLUPPERCASE123').valid, false);
  assert.equal(t.validatePasswordStrength('NoNumbersHere!').valid, false);
  const okPw = t.validatePasswordStrength('AxisNet2026!');
  assert.equal(okPw.valid, true);
  assert.equal(okPw.score, 4);

  t.updateSignUpPasswordStrength('AxisNet2026!');
  assert.ok(document.getElementById('signUpPasswordHint').textContent.includes('kuat'));

  // 3) 14-day session TTL
  assert.equal(t.SESSION_DURATION_MS, 14 * 24 * 60 * 60 * 1000);

  // 4) Subresource Integrity on all 3 CDN scripts
  for (const needle of ['chart.js@4.4.3', 'canvas-confetti@1.9.3', 'lucide@0.469.0']) {
    const tag = htmlText.match(new RegExp(`<script[^>]*${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^>]*>`, 'i'));
    assert.ok(tag, `Missing script tag for ${needle}`);
    assert.match(tag[0], /integrity="sha384-[A-Za-z0-9+/=]+"/, `Missing SRI integrity on ${needle}`);
    assert.match(tag[0], /crossorigin="anonymous"/, `Missing crossorigin on ${needle}`);
  }

  // 5) CSP & HSTS headers in firebase.json
  const fbJson = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'firebase.json'), 'utf8'));
  const globalHeaders = fbJson.hosting.headers.find((h) => h.source === '**')?.headers || [];
  assert.ok(globalHeaders.some((h) => h.key === 'Content-Security-Policy' && h.value.includes("object-src 'none'")));
  assert.ok(globalHeaders.some((h) => h.key === 'Strict-Transport-Security' && h.value.includes('max-age=31536000')));

  // 6) Admin self-lockout and last-admin protection
  await seedAuthenticatedAdmin();
  try {
    t.setAllUsers([
      { email: 'admin@axisnet.test', role: 'admin', status: 'approved', displayName: 'Admin One' },
      { email: 'ao@axisnet.test', role: 'ao', status: 'approved', displayName: 'AO User' }
    ]);
    mockListeners.writes.length = 0;
    await t.rejectUser('admin@axisnet.test');
    await t.changeUserRole('admin@axisnet.test', 'dev');
    assert.equal(mockListeners.writes.length, 0);

    // Even if acting as another admin profile, cannot revoke/demote the last remaining approved admin
    t.setCurrentUserProfile({ email: 'other@axisnet.test', role: 'admin', status: 'approved', displayName: 'Other Admin' });
    await t.rejectUser('admin@axisnet.test');
    await t.changeUserRole('admin@axisnet.test', 'ao');
    assert.equal(mockListeners.writes.length, 0);
  } finally {
    await t.handleLogout();
  }
});
