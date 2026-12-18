import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

const REPO_DIR = path.resolve(import.meta.dirname, '..');

const storageMap = new Map();
globalThis.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k)
};

function makeEl(id) {
  const attrs = new Map();
  const classes = new Set();
  return {
    id,
    innerHTML: '',
    textContent: '',
    title: '',
    className: '',
    style: {},
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c)
    }
  };
}

const elIds = [
  'uiStudioPopover', 'uiStudioBtn', 'authUiStudioBtn',
  'uiStudioActiveLabel', 'uiStudioStyleGrid', 'uiStudioAccentGrid',
  'uiStudioConfettiBtn', 'uiStudioTestConfettiBtn'
];
const elements = new Map(elIds.map((id) => [id, makeEl(id)]));
const docEl = makeEl('html');

let reducedMotionMock = false;
const confettiCalls = [];

globalThis.document = {
  readyState: 'loading',
  documentElement: docEl,
  getElementById: (id) => elements.get(id) || null,
  addEventListener: () => {}
};

globalThis.window = {
  matchMedia: () => ({ matches: reducedMotionMock }),
  confetti: (opts) => confettiCalls.push(opts)
};

const {
  UI_STYLE_PRESETS,
  UI_ACCENT_PRESETS,
  getActiveUiStyle,
  getActiveUiAccent,
  isConfettiEnabled,
  applyUiStudioPreferences,
  animateKpiCounters,
  celebrateTaskCompletion,
  configureUiStudioSync,
  getUiStudioSnapshot,
  applyGlobalUiStudioConfig
} = await import(path.join(REPO_DIR, 'public/ui-studio.js'));

test('1. Style presets and accent palettes apply and persist cleanly', () => {
  assert.equal(UI_STYLE_PRESETS.length, 3);
  assert.equal(UI_ACCENT_PRESETS.length, 5);

  applyUiStudioPreferences();
  assert.equal(docEl.getAttribute('data-ui-style'), 'glass');
  assert.equal(docEl.getAttribute('data-ui-accent'), 'violet');

  for (const st of UI_STYLE_PRESETS) {
    globalThis.window.selectUiStyle(st.id);
    assert.equal(getActiveUiStyle(), st.id);
    assert.equal(docEl.getAttribute('data-ui-style'), st.id);
    assert.equal(localStorage.getItem('axisnet_ui_style'), st.id);
  }

  for (const ac of UI_ACCENT_PRESETS) {
    globalThis.window.selectUiAccent(ac.id);
    assert.equal(getActiveUiAccent(), ac.id);
    assert.equal(docEl.getAttribute('data-ui-accent'), ac.id);
    assert.equal(localStorage.getItem('axisnet_ui_accent'), ac.id);
    assert.ok(elements.get('uiStudioActiveLabel').textContent.includes(ac.name));
  }
  assert.ok(elements.get('uiStudioStyleGrid').innerHTML.includes('event.stopPropagation()'));
  assert.ok(elements.get('uiStudioAccentGrid').innerHTML.includes('event.stopPropagation()'));
});

test('2. resetUiStudioDefaults restores Transit Line + AXIS Violet + confetti off', () => {
  globalThis.window.resetUiStudioDefaults();
  assert.equal(isConfettiEnabled(), false);
  globalThis.window.toggleUiConfetti();
  assert.equal(isConfettiEnabled(), true);
  globalThis.window.resetUiStudioDefaults();
  assert.equal(getActiveUiStyle(), 'glass');
  assert.equal(getActiveUiAccent(), 'violet');
  assert.equal(isConfettiEnabled(), false);
  assert.equal(docEl.getAttribute('data-ui-style'), 'glass');
  assert.equal(docEl.getAttribute('data-ui-accent'), 'violet');
});

test('3. celebrateTaskCompletion honors toggles, reduced-motion, and missing confetti CDN', () => {
  globalThis.window.resetUiStudioDefaults();
  confettiCalls.length = 0;
  assert.equal(celebrateTaskCompletion(), false);
  globalThis.window.toggleUiConfetti();
  globalThis.window.selectUiAccent('ocean');
  const fired = celebrateTaskCompletion();
  assert.equal(fired, true);
  assert.equal(confettiCalls.length, 2);
  assert.ok(confettiCalls[0].colors.includes('#0284c7'));

  confettiCalls.length = 0;
  globalThis.window.toggleUiConfetti();
  assert.equal(celebrateTaskCompletion(), false);
  assert.equal(confettiCalls.length, 0);

  assert.equal(celebrateTaskCompletion({ force: true }), true);
  confettiCalls.length = 0;

  reducedMotionMock = true;
  assert.equal(celebrateTaskCompletion({ force: true }), false);
  reducedMotionMock = false;

  const savedConfetti = globalThis.window.confetti;
  delete globalThis.window.confetti;
  globalThis.window.toggleUiConfetti();
  assert.equal(celebrateTaskCompletion(), false);
  globalThis.window.confetti = savedConfetti;
  globalThis.window.resetUiStudioDefaults();
});

test('4. animateKpiCounters formats integer and percentage counters cleanly', () => {
  const kpiInt = makeEl('k1');
  kpiInt.setAttribute('data-kpi-key', 'backlog');
  kpiInt.setAttribute('data-kpi-value', '42');
  kpiInt.setAttribute('data-kpi-suffix', '');
  kpiInt.setAttribute('data-kpi-decimals', '0');

  const kpiRate = makeEl('k2');
  kpiRate.setAttribute('data-kpi-key', 'rate');
  kpiRate.setAttribute('data-kpi-value', '78.5');
  kpiRate.setAttribute('data-kpi-suffix', '%');
  kpiRate.setAttribute('data-kpi-decimals', '1');

  animateKpiCounters({ querySelectorAll: () => [kpiInt, kpiRate] });
  assert.equal(kpiInt.textContent, '42');
  assert.equal(kpiRate.textContent, '78.5%');
});

test('5. configureUiStudioSync enforces Admin-only writes and prevents echo loops', () => {
  const emitted = [];
  let allowEdit = false;
  configureUiStudioSync({
    canEdit: () => allowEdit,
    onChange: (snap) => emitted.push(snap)
  });

  const pop = elements.get('uiStudioPopover');
  pop.classList.add('hidden');
  globalThis.window.toggleUiStudioPopover(null, 'profile');
  assert.ok(pop.classList.contains('hidden'));

  const before = getUiStudioSnapshot();
  globalThis.window.selectUiStyle('vibrant');
  globalThis.window.selectUiAccent('coral');
  globalThis.window.toggleUiConfetti();
  globalThis.window.resetUiStudioDefaults();
  assert.deepEqual(getUiStudioSnapshot(), before);
  assert.equal(emitted.length, 0);

  allowEdit = true;
  globalThis.window.selectUiStyle('linear');
  assert.equal(getActiveUiStyle(), 'linear');
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0].uiStyle, 'linear');

  applyGlobalUiStudioConfig({ uiStyle: 'vibrant', uiAccent: 'emerald', uiConfetti: true });
  assert.equal(getActiveUiStyle(), 'vibrant');
  assert.equal(getActiveUiAccent(), 'emerald');
  assert.equal(isConfettiEnabled(), true);
  assert.equal(docEl.getAttribute('data-ui-style'), 'vibrant');
  assert.equal(docEl.getAttribute('data-ui-accent'), 'emerald');
  assert.equal(emitted.length, 1);

  configureUiStudioSync({ canEdit: null, onChange: null });
  globalThis.window.resetUiStudioDefaults();
});
