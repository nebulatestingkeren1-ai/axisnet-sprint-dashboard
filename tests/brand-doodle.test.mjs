import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const REPO_DIR = path.resolve(import.meta.dirname, '..');

const storageMap = new Map();
globalThis.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k)
};

function makeMockEl(id) {
  const classes = new Set();
  const attrs = new Map();
  return {
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    title: '',
    disabled: false,
    style: {},
    className: '',
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) {
          classes.add(c);
        } else {
          classes.delete(c);
        }
      },
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    removeAttribute: (k) => attrs.delete(k)
  };
}

const domIds = [
  'loadingBrandLogoCanvas', 'authBrandLogoCanvas', 'headerBrandLogoCanvas',
  'doodlePopoverPreview', 'headerBrandLogoBtn', 'authBrandLogoBtn',
  'headerBrandLogoDot', 'authBrandLogoDot', 'headerHolidayCaption', 'authHolidayCaption',
  'doodlePopoverHero', 'doodlePopoverModeBadge', 'doodlePopoverTitle',
  'doodlePopoverGreeting', 'doodlePopoverDateInfo', 'doodleCustomRow',
  'doodleCustomNoteInput', 'doodleThemeGrid', 'doodleResetAutoBtn',
  'doodleMotionToggleBtn', 'brandDoodlePopover', 'brandDoodleProfileBtn', 'profileBtn'
];
const elements = new Map(domIds.map((id) => [id, makeMockEl(id)]));
const docEl = makeMockEl('html');

globalThis.document = {
  readyState: 'loading',
  documentElement: docEl,
  getElementById: (id) => elements.get(id) || null,
  addEventListener: () => {}
};
globalThis.window = {
  innerWidth: 1440,
  innerHeight: 900,
  location: { search: '' },
  matchMedia: () => ({ matches: false })
};

const {
  BRAND_DOODLE_THEMES,
  HOLIDAY_SCHEDULE,
  getJakartaDateParts,
  resolveHolidayTheme,
  renderDoodleSvg,
  applyBrandDoodle,
  configureBrandDoodleSync,
  getBrandDoodleSnapshot,
  applyGlobalBrandDoodleConfig
} = await import(path.join(REPO_DIR, 'public/brand-doodle.js'));

test('1. All 15 doodle themes exist with unique IDs and valid SVG output', () => {
  assert.equal(BRAND_DOODLE_THEMES.length, 15);
  const uniqueThemeIds = new Set(BRAND_DOODLE_THEMES.map((t) => t.id));
  assert.equal(uniqueThemeIds.size, 15);
  for (const theme of BRAND_DOODLE_THEMES) {
    const svg = renderDoodleSvg(theme.id, 'test');
    assert.ok(svg.startsWith('<svg ') && svg.includes('viewBox="0 0 48 48"') && svg.endsWith('</svg>'));
  }
});

test('2. Zero SVG gradient/clipPath ID collisions across concurrent slots', () => {
  const slots = ['loading', 'auth', 'header', 'preview'];
  for (const theme of BRAND_DOODLE_THEMES) {
    const seenIds = new Set();
    for (const slot of slots) {
      const svg = renderDoodleSvg(theme.id, slot);
      const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      for (const id of ids) {
        assert.ok(!seenIds.has(id), `Duplicate SVG ID ${id} across slots for theme ${theme.id}`);
        seenIds.add(id);
      }
      for (const urlMatch of svg.matchAll(/url\(#([^)]+)\)/g)) {
        assert.ok(ids.includes(urlMatch[1]), `Missing referenced defs ID ${urlMatch[1]} in theme ${theme.id}`);
      }
    }
  }
});

test('3. Holiday schedule resolution across 2026 and WIB UTC+7 rollover', () => {
  const expectations = [
    ['2026-12-15T10:00:00+07:00', 'christmas', true, 'Menyambut Natal'],
    ['2026-12-25T10:00:00+07:00', 'christmas', true, 'Selamat Hari Natal'],
    ['2026-12-31T20:00:00+07:00', 'new_year', true, '2027'],
    ['2026-01-01T08:00:00+07:00', 'new_year', true, '2026'],
    ['2026-02-17T09:00:00+07:00', 'imlek', true, 'Gong Xi Fa Cai'],
    ['2026-02-14T09:00:00+07:00', 'valentine', true, 'Valentine'],
    ['2026-02-25T09:00:00+07:00', 'ramadan', true, 'Ramadan'],
    ['2026-03-19T09:00:00+07:00', 'nyepi', true, 'Nyepi'],
    ['2026-03-20T09:00:00+07:00', 'idul_fitri', true, 'Idul Fitri'],
    ['2026-04-21T09:00:00+07:00', 'kartini', true, 'Kartini'],
    ['2026-05-27T09:00:00+07:00', 'idul_adha', true, 'Idul Adha'],
    ['2026-05-31T09:00:00+07:00', 'waisak', true, 'Waisak'],
    ['2026-08-17T09:00:00+07:00', 'independence', true, 'ke-81'],
    ['2026-10-02T09:00:00+07:00', 'batik', true, 'Batik'],
    ['2026-10-31T09:00:00+07:00', 'halloween', true, 'Halloween'],
    ['2026-07-10T09:00:00+07:00', 'default', false, 'Mode harian aktif'],
    ['2026-08-13T17:30:00Z', 'independence', true, 'ke-81']
  ];

  assert.equal(HOLIDAY_SCHEDULE.length, 13);
  for (const [isoInput, expectedId, expectedHoliday, expectedSubstr] of expectations) {
    const res = resolveHolidayTheme(new Date(isoInput));
    assert.equal(res.theme.id, expectedId);
    assert.equal(res.isHoliday, expectedHoliday);
    assert.ok(res.greeting.includes(expectedSubstr));
  }
  assert.equal(getJakartaDateParts(new Date('2026-12-15T20:00:00Z')).iso, '2026-12-16');
});

test('4. Every doodle CSS motion class exists in public/styles.css', () => {
  const cssSrc = fs.readFileSync(path.join(REPO_DIR, 'public/styles.css'), 'utf8');
  const brandSrc = fs.readFileSync(path.join(REPO_DIR, 'public/brand-doodle.js'), 'utf8');
  const cssClassesInSvg = [...new Set([...brandSrc.matchAll(/class="(doodle-[^"]+)"/g)].map((m) => m[1]))];
  assert.ok(cssClassesInSvg.length > 0);
  for (const cls of cssClassesInSvg) {
    assert.ok(cssSrc.includes(`.${cls}`), `Missing CSS rule .${cls} in public/styles.css`);
  }
});

test('5. Custom celebration note escapes HTML safely and updates slots', () => {
  const xssNote = '<img src=x onerror=alert(1)> Selamat Rilis "v.11.4"!';
  storageMap.set('axisnet_brand_doodle_mode', 'celebration');
  storageMap.set('axisnet_brand_doodle_custom_note', xssNote);
  const applied = applyBrandDoodle({ animateSwap: true });
  assert.equal(applied.theme.id, 'celebration');
  assert.equal(elements.get('doodlePopoverGreeting').textContent, xssNote);
  assert.ok(!elements.get('headerHolidayCaption').innerHTML.includes('<img'));
  assert.ok(!elements.get('doodleThemeGrid').innerHTML.includes('<script'));
  assert.ok(elements.get('headerBrandLogoCanvas').innerHTML.includes('doodle-header-celebration'));
  assert.ok(!elements.get('doodleCustomRow').classList.contains('hidden'));
});

test('6. Passive captions, Admin doodle lock, debounced note flag, and echo-free sync', () => {
  assert.ok(!elements.get('authHolidayCaption').innerHTML.includes('Ganti Tema'));
  assert.ok(!elements.get('authBrandLogoBtn').title.includes('Klik untuk ganti'));
  assert.ok(!elements.get('headerHolidayCaption').className.includes('cursor-pointer'));

  const emitted = [];
  let allowEdit = false;
  configureBrandDoodleSync({
    canEdit: () => allowEdit,
    onChange: (snap, meta) => emitted.push({ snap, meta })
  });

  const pop = elements.get('brandDoodlePopover');
  pop.classList.add('hidden');
  globalThis.window.toggleBrandDoodlePopover(null, 'profile');
  assert.ok(pop.classList.contains('hidden'));

  const before = getBrandDoodleSnapshot();
  globalThis.window.selectBrandDoodleTheme('christmas');
  globalThis.window.saveBrandDoodleCustomNote('Unauthorized edit');
  globalThis.window.toggleBrandDoodleMotion();
  globalThis.window.resetBrandDoodleAuto();
  assert.deepEqual(getBrandDoodleSnapshot(), before);
  assert.equal(emitted.length, 0);

  allowEdit = true;
  globalThis.window.selectBrandDoodleTheme('batik');
  assert.equal(getBrandDoodleSnapshot().doodleMode, 'batik');
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0].meta?.debounced, false);

  globalThis.window.saveBrandDoodleCustomNote('Rilis v.11.5!');
  assert.equal(emitted.length, 2);
  assert.equal(emitted[1].meta?.debounced, true);

  applyGlobalBrandDoodleConfig({ doodleMode: 'ramadan', doodleCustomNote: '', doodleReducedMotion: true });
  assert.equal(getBrandDoodleSnapshot().doodleMode, 'ramadan');
  assert.equal(getBrandDoodleSnapshot().doodleReducedMotion, true);
  assert.equal(docEl.getAttribute('data-doodle-motion'), 'reduced');
  assert.equal(emitted.length, 2);

  configureBrandDoodleSync({ canEdit: null, onChange: null });
});
