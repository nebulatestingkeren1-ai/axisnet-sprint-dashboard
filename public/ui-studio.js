// =========================================================================
// AXISNET UI STUDIO (Transit Line Finishes, AA Accents, KPI Count-Up & Confetti)
// =========================================================================
// Zero-dependency ES module loaded before app.js so visual presets and micro-
// interactions initialize cleanly on both auth and dashboard screens.

const STORAGE_STYLE_KEY = 'axisnet_ui_style';
const STORAGE_ACCENT_KEY = 'axisnet_ui_accent';
const STORAGE_CONFETTI_KEY = 'axisnet_ui_confetti';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export const UI_STYLE_PRESETS = [
  {
    id: 'glass',
    name: 'Transit Line',
    tagline: 'Daylight Porcelain',
    badge: 'Default',
    previewBg: 'linear-gradient(135deg, rgba(30, 19, 56, 0.92) 0%, rgba(var(--axis-600), 0.78) 100%)',
    previewBorder: 'rgba(var(--axis-500), 0.5)'
  },
  {
    id: 'linear',
    name: 'Transit Hairline',
    tagline: 'Flat low-noise',
    badge: 'Flat',
    previewBg: 'linear-gradient(135deg, rgba(148, 163, 184, 0.22) 0%, rgba(100, 116, 139, 0.10) 100%)',
    previewBorder: 'rgba(148, 163, 184, 0.55)'
  },
  {
    id: 'vibrant',
    name: 'Transit Signal',
    tagline: 'Plum-rail contrast',
    badge: 'Bold',
    previewBg: 'linear-gradient(135deg, rgba(var(--axis-600), 0.88) 0%, rgba(var(--axis-800), 0.92) 100%)',
    previewBorder: 'rgba(var(--axis-600), 0.75)'
  }
];

export const UI_ACCENT_PRESETS = [
  {
    id: 'violet',
    name: 'AXIS Violet',
    swatchHex: '#6d28d9',
    confettiColors: ['#6d28d9', '#7c3aed', '#a78bfa']
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    swatchHex: '#0369a1',
    confettiColors: ['#0369a1', '#0284c7', '#38bdf8']
  },
  {
    id: 'emerald',
    name: 'Emerald Mint',
    swatchHex: '#047857',
    confettiColors: ['#047857', '#059669', '#34d399']
  },
  {
    id: 'coral',
    name: 'Coral Rose',
    swatchHex: '#be123c',
    confettiColors: ['#be123c', '#e11d48', '#fb7185']
  },
  {
    id: 'amber',
    name: 'Amber Glow',
    swatchHex: '#b45309',
    confettiColors: ['#b45309', '#d97706', '#fbbf24']
  }
];

const STYLE_BY_ID = new Map(UI_STYLE_PRESETS.map((s) => [s.id, s]));
const ACCENT_BY_ID = new Map(UI_ACCENT_PRESETS.map((a) => [a.id, a]));
const lastKpiValues = new Map();

const syncConfig = {
  canEdit: null,
  onChange: null
};

function canModifyUiStudio() {
  if (typeof syncConfig.canEdit === 'function') {
    try { return Boolean(syncConfig.canEdit()); } catch (e) { return false; }
  }
  return true;
}

export function configureUiStudioSync(options = {}) {
  if ('canEdit' in options) {
    syncConfig.canEdit = typeof options.canEdit === 'function' ? options.canEdit : null;
  }
  if ('onChange' in options) {
    syncConfig.onChange = typeof options.onChange === 'function' ? options.onChange : null;
  }
}

export function getUiStudioSnapshot() {
  return {
    uiStyle: getActiveUiStyle(),
    uiAccent: getActiveUiAccent(),
    uiConfetti: isConfettiEnabled()
  };
}

export function applyGlobalUiStudioConfig(config) {
  if (!config || typeof config !== 'object') return applyUiStudioPreferences();
  if (typeof config.uiStyle === 'string' && STYLE_BY_ID.has(config.uiStyle)) {
    writeStorage(STORAGE_STYLE_KEY, config.uiStyle);
  }
  if (typeof config.uiAccent === 'string' && ACCENT_BY_ID.has(config.uiAccent)) {
    writeStorage(STORAGE_ACCENT_KEY, config.uiAccent);
  }
  if (typeof config.uiConfetti === 'boolean') {
    writeStorage(STORAGE_CONFETTI_KEY, config.uiConfetti ? '1' : '0');
  }
  return applyUiStudioPreferences();
}

function readStorage(key, fallback = '') {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const val = localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch (e) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, String(value));
  } catch (e) {}
}

export function getActiveUiStyle() {
  const saved = readStorage(STORAGE_STYLE_KEY, 'glass');
  return STYLE_BY_ID.has(saved) ? saved : 'glass';
}

export function getActiveUiAccent() {
  const saved = readStorage(STORAGE_ACCENT_KEY, 'violet');
  return ACCENT_BY_ID.has(saved) ? saved : 'violet';
}

// Opt-in by default so 10:30 WIB live standup screen-shares stay calm unless enabled
export function isConfettiEnabled() {
  return readStorage(STORAGE_CONFETTI_KEY, '0') === '1';
}

function isReducedMotionPreferred() {
  try {
    return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    return false;
  }
}

export function applyUiStudioPreferences() {
  const styleId = getActiveUiStyle();
  const accentId = getActiveUiAccent();
  const confettiOn = isConfettiEnabled();
  const styleObj = STYLE_BY_ID.get(styleId) || UI_STYLE_PRESETS[0];
  const accentObj = ACCENT_BY_ID.get(accentId) || UI_ACCENT_PRESETS[0];

  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-ui-style', styleId);
    document.documentElement.setAttribute('data-ui-accent', accentId);
  }

  if (typeof document === 'undefined') {
    return { styleId, accentId, confettiOn };
  }

  const labelEl = document.getElementById('uiStudioActiveLabel');
  if (labelEl) {
    labelEl.textContent = `${styleObj.name} • ${accentObj.name}`;
  }

  const btnTooltip = `Theme Studio: ${styleObj.name} • ${accentObj.name}`;
  for (const id of ['uiStudioBtn', 'authUiStudioBtn']) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    btn.title = btnTooltip;
    btn.setAttribute('aria-label', btnTooltip);
  }

  const styleGrid = document.getElementById('uiStudioStyleGrid');
  if (styleGrid) {
    styleGrid.innerHTML = UI_STYLE_PRESETS.map((item) => {
      const isActive = item.id === styleId;
      const cls = isActive
        ? 'border-axis-600 bg-axis-50 dark:bg-axis-950/60 text-axis-800 dark:text-axis-200 ring-2 ring-axis-500/35 shadow-sm'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100';
      return `<button type="button" data-ui-style-id="${escapeHtml(item.id)}" onclick="event.stopPropagation(); selectUiStyle('${escapeHtml(item.id)}')" class="p-2 rounded-lg border text-left transition cursor-pointer flex flex-col gap-1.5 min-w-0 ${cls}">
        <div class="w-full h-8 rounded-md border overflow-hidden flex items-center justify-between px-1.5 gap-1" style="background:${item.previewBg}; border-color:${item.previewBorder};">
          <span class="w-2.5 h-2.5 rounded-sm bg-white/90 shrink-0" aria-hidden="true"></span>
          <span class="px-1.5 py-0.5 rounded text-xs font-bold leading-none bg-white/95 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 truncate">${escapeHtml(item.badge)}</span>
        </div>
        <div class="min-w-0">
          <div class="text-xs font-bold leading-tight truncate">${escapeHtml(item.name)}</div>
          <div class="text-xs text-slate-600 dark:text-slate-400 leading-tight mt-0.5 truncate">${escapeHtml(item.tagline)}</div>
        </div>
      </button>`;
    }).join('');
  }

  const accentGrid = document.getElementById('uiStudioAccentGrid');
  if (accentGrid) {
    accentGrid.innerHTML = UI_ACCENT_PRESETS.map((item) => {
      const isActive = item.id === accentId;
      const cls = isActive
        ? 'border-axis-600 bg-axis-50 dark:bg-axis-950/60 text-slate-900 dark:text-white ring-2 ring-axis-500/35'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200';
      return `<button type="button" data-ui-accent-id="${escapeHtml(item.id)}" onclick="event.stopPropagation(); selectUiAccent('${escapeHtml(item.id)}')" title="${escapeHtml(item.name)}" aria-label="Pilih aksen ${escapeHtml(item.name)}" class="px-1.5 py-2 rounded-lg border transition cursor-pointer flex flex-col items-center gap-1 min-w-0 ${cls}">
        <span class="w-5 h-5 rounded-full shadow-sm flex items-center justify-center text-xs font-extrabold text-white ring-2 ring-white dark:ring-slate-900" style="background:${escapeHtml(item.swatchHex)}">${isActive ? '✓' : ''}</span>
        <span class="text-xs font-bold truncate max-w-full">${escapeHtml(item.name.split(' ')[0])}</span>
      </button>`;
    }).join('');
  }

  const confettiBtn = document.getElementById('uiStudioConfettiBtn');
  if (confettiBtn) {
    confettiBtn.textContent = confettiOn ? 'Confetti: On' : 'Confetti: Off';
    confettiBtn.setAttribute('aria-pressed', confettiOn ? 'true' : 'false');
    confettiBtn.className = confettiOn
      ? 'px-2.5 py-1.5 rounded-lg text-xs font-bold bg-axis-50 dark:bg-axis-950/60 text-axis-700 dark:text-axis-300 border border-axis-300 dark:border-axis-800 transition cursor-pointer'
      : 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition cursor-pointer';
  }

  return { styleId, accentId, confettiOn };
}

function positionUiStudioPopover(triggerEl) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const pop = document.getElementById('uiStudioPopover');
  if (!pop) return;

  let rect = triggerEl?.getBoundingClientRect ? triggerEl.getBoundingClientRect() : null;
  if (!rect || (rect.width === 0 && rect.height === 0)) {
    const profileBtn = document.getElementById('profileBtn');
    const profileRect = profileBtn?.getBoundingClientRect ? profileBtn.getBoundingClientRect() : null;
    if (profileRect && (profileRect.width > 0 || profileRect.height > 0)) {
      rect = profileRect;
    } else {
      rect = {
        right: window.innerWidth - 16,
        bottom: 56
      };
    }
  }

  const popWidth = Math.min(356, Math.max(268, window.innerWidth - 24));
  const preferredLeft = rect.right - popWidth;
  const left = Math.max(12, Math.min(preferredLeft, window.innerWidth - popWidth - 12));

  pop.style.width = `${popWidth}px`;
  pop.style.left = `${left}px`;
  pop.style.top = `${Math.round(rect.bottom + 10)}px`;

  const popHeight = pop.offsetHeight || 420;
  if (rect.bottom + 10 + popHeight > window.innerHeight - 12) {
    pop.style.top = `${Math.max(12, window.innerHeight - popHeight - 12)}px`;
  }
}

export function closeUiStudioPopover() {
  if (typeof document === 'undefined') return;
  const pop = document.getElementById('uiStudioPopover');
  if (pop) pop.classList.add('hidden');
  for (const id of ['uiStudioBtn', 'authUiStudioBtn']) {
    const btn = document.getElementById(id);
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
}

function toggleUiStudioPopover(event, source = 'profile') {
  if (event?.stopPropagation) event.stopPropagation();
  if (typeof document === 'undefined') return;
  if (!canModifyUiStudio()) {
    closeUiStudioPopover();
    return;
  }

  const pop = document.getElementById('uiStudioPopover');
  if (!pop) return;

  const fallbackBtnId = source === 'auth' ? 'authUiStudioBtn' : 'uiStudioBtn';
  const triggerEl = event?.currentTarget || document.getElementById(fallbackBtnId);

  window.closeBrandDoodlePopover?.();
  const lp = document.getElementById('liveVisitorsPopover');
  if (lp) lp.classList.add('hidden');
  const pp = document.getElementById('profilePopover');
  if (pp) pp.classList.add('hidden');

  if (!pop.classList.contains('hidden')) {
    closeUiStudioPopover();
    return;
  }

  applyUiStudioPreferences();
  pop.classList.remove('hidden', 'ui-popover-enter');
  try {
    void pop.offsetWidth;
  } catch (e) {}
  pop.classList.add('ui-popover-enter');

  positionUiStudioPopover(triggerEl);
  if (triggerEl) {
    triggerEl.setAttribute('aria-expanded', 'true');
  }
}

function selectUiStyle(styleId) {
  if (!canModifyUiStudio() || !STYLE_BY_ID.has(styleId)) return;
  writeStorage(STORAGE_STYLE_KEY, styleId);
  applyUiStudioPreferences();
  syncConfig.onChange?.(getUiStudioSnapshot());
}

function selectUiAccent(accentId) {
  if (!canModifyUiStudio() || !ACCENT_BY_ID.has(accentId)) return;
  writeStorage(STORAGE_ACCENT_KEY, accentId);
  applyUiStudioPreferences();
  syncConfig.onChange?.(getUiStudioSnapshot());
}

function toggleUiConfetti() {
  if (!canModifyUiStudio()) return;
  const next = !isConfettiEnabled();
  writeStorage(STORAGE_CONFETTI_KEY, next ? '1' : '0');
  applyUiStudioPreferences();
  syncConfig.onChange?.(getUiStudioSnapshot());
}

function resetUiStudioDefaults() {
  if (!canModifyUiStudio()) return;
  writeStorage(STORAGE_STYLE_KEY, 'glass');
  writeStorage(STORAGE_ACCENT_KEY, 'violet');
  writeStorage(STORAGE_CONFETTI_KEY, '0');
  applyUiStudioPreferences();
  syncConfig.onChange?.(getUiStudioSnapshot());
}

function formatCounterValue(val, decimals, suffix) {
  const numStr = decimals > 0 ? Number(val).toFixed(decimals) : String(Math.round(Number(val)));
  return `${numStr}${suffix || ''}`;
}

export function animateKpiCounters(container) {
  if (!container || typeof container.querySelectorAll !== 'function') return;
  const els = container.querySelectorAll('[data-kpi-key][data-kpi-value]');
  if (!els || !els.length) return;

  const canAnimate = typeof requestAnimationFrame === 'function' && !isReducedMotionPreferred();
  els.forEach((el) => {
    const key = el.getAttribute('data-kpi-key') || '';
    const target = Number(el.getAttribute('data-kpi-value'));
    const suffix = el.getAttribute('data-kpi-suffix') || '';
    const decimals = Math.max(0, Number(el.getAttribute('data-kpi-decimals')) || 0);
    if (Number.isNaN(target)) return;

    const prev = lastKpiValues.has(key) ? lastKpiValues.get(key) : null;
    lastKpiValues.set(key, target);

    if (!canAnimate || prev === target || target === 0) {
      el.textContent = formatCounterValue(target, decimals, suffix);
      return;
    }

    const from = prev !== null ? prev : 0;
    const duration = 240;
    const startTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    el.textContent = formatCounterValue(from, decimals, suffix);

    const step = (nowTs) => {
      const elapsed = Math.max(0, (nowTs || Date.now()) - startTs);
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (target - from) * eased;
      el.textContent = formatCounterValue(t >= 1 ? target : current, decimals, suffix);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export function celebrateTaskCompletion(options = {}) {
  const force = Boolean(options?.force);
  if (!force && !isConfettiEnabled()) return false;
  if (isReducedMotionPreferred()) return false;
  if (typeof window === 'undefined' || typeof window.confetti !== 'function') return false;

  const accent = ACCENT_BY_ID.get(getActiveUiAccent()) || UI_ACCENT_PRESETS[0];
  const colors = [...accent.confettiColors, '#047857', '#d97706'];

  try {
    window.confetti({
      particleCount: 44,
      spread: 60,
      startVelocity: 32,
      ticks: 135,
      zIndex: 9999,
      colors,
      angle: 60,
      origin: { x: 0.22, y: 0.72 }
    });
    window.confetti({
      particleCount: 44,
      spread: 60,
      startVelocity: 32,
      ticks: 135,
      zIndex: 9999,
      colors,
      angle: 120,
      origin: { x: 0.78, y: 0.72 }
    });
    return true;
  } catch (e) {
    return false;
  }
}

function testUiConfetti() {
  if (!canModifyUiStudio()) return;
  celebrateTaskCompletion({ force: true });
}

if (typeof window !== 'undefined') {
  window.toggleUiStudioPopover = toggleUiStudioPopover;
  window.closeUiStudioPopover = closeUiStudioPopover;
  window.selectUiStyle = selectUiStyle;
  window.selectUiAccent = selectUiAccent;
  window.toggleUiConfetti = toggleUiConfetti;
  window.resetUiStudioDefaults = resetUiStudioDefaults;
  window.animateKpiCounters = animateKpiCounters;
  window.celebrateTaskCompletion = celebrateTaskCompletion;
  window.testUiConfetti = testUiConfetti;
  window.applyUiStudioPreferences = applyUiStudioPreferences;
  window.configureUiStudioSync = configureUiStudioSync;
  window.applyGlobalUiStudioConfig = applyGlobalUiStudioConfig;
  window.getUiStudioSnapshot = getUiStudioSnapshot;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyUiStudioPreferences());
  } else {
    applyUiStudioPreferences();
  }

  document.addEventListener('click', (e) => {
    const pop = document.getElementById('uiStudioPopover');
    if (!pop || pop.classList.contains('hidden')) return;
    const headerBtn = document.getElementById('uiStudioBtn');
    const authBtn = document.getElementById('authUiStudioBtn');
    const t = e.target;
    if (pop.contains(t) || headerBtn?.contains(t) || authBtn?.contains(t)) {
      return;
    }
    closeUiStudioPopover();
  });
}
