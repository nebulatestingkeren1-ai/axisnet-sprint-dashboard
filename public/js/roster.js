import { DEFAULT_DEV_ROSTER, DEFAULT_UI_DESIGNER_OPTIONS } from './seed-data.js';
import { db, docRef, setDoc } from './firebase.js';
import { cloneData, escapeHtml, escapeAttr, sanitizeRosterList, sanitizeRosterDoc } from './utils.js';

export const DEV_OPTIONS = cloneData(DEFAULT_DEV_ROSTER);
export const UI_DESIGNER_OPTIONS = [...DEFAULT_UI_DESIGNER_OPTIONS];

const ROSTER_GROUPS = [
  { key: 'androDev', label: 'Android Developers', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  { key: 'iosDev', label: 'iOS Developers', badge: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  { key: 'beDev', label: 'Backend (BE) Developers', badge: 'bg-axis-50 text-axis-700 dark:bg-axis-950/60 dark:text-axis-300' },
  { key: 'qaDev', label: 'QA Engineers', badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  { key: 'uiDesigners', label: 'UI Designers', badge: 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300' }
];

let rosterDraft = {
  androDev: [...DEV_OPTIONS.androDev.choices],
  iosDev: [...DEV_OPTIONS.iosDev.choices],
  beDev: [...DEV_OPTIONS.beDev.choices],
  qaDev: [...DEV_OPTIONS.qaDev.choices],
  uiDesigners: [...UI_DESIGNER_OPTIONS]
};

export function populateUiDesignerSelect(preserveValue = '') {
  if (typeof document === 'undefined') return;
  const sel = document.getElementById('bf-ui');
  if (!sel) return;
  const prev = preserveValue || sel.value || 'N/A';
  const list = [...UI_DESIGNER_OPTIONS];
  if (prev && !list.includes(prev)) {
    list.unshift(prev);
  }
  sel.innerHTML = list
    .map(name => `<option value="${escapeAttr(name)}">${escapeHtml(name)}</option>`)
    .join('');
  sel.value = prev;
}

export function applyRosterSettings(data) {
  if (!data || typeof data !== 'object') return;
  const sanitized = sanitizeRosterDoc(data);

  DEV_OPTIONS.androDev.choices = sanitized.androDev;
  DEV_OPTIONS.iosDev.choices = sanitized.iosDev;
  DEV_OPTIONS.beDev.choices = sanitized.beDev;
  DEV_OPTIONS.qaDev.choices = sanitized.qaDev;

  UI_DESIGNER_OPTIONS.length = 0;
  UI_DESIGNER_OPTIONS.push(...sanitized.uiDesigners);

  populateUiDesignerSelect();
}

export function resetLocalRosterToDefaults() {
  DEV_OPTIONS.androDev.choices = [...DEFAULT_DEV_ROSTER.androDev.choices];
  DEV_OPTIONS.iosDev.choices = [...DEFAULT_DEV_ROSTER.iosDev.choices];
  DEV_OPTIONS.beDev.choices = [...DEFAULT_DEV_ROSTER.beDev.choices];
  DEV_OPTIONS.qaDev.choices = [...DEFAULT_DEV_ROSTER.qaDev.choices];

  UI_DESIGNER_OPTIONS.length = 0;
  UI_DESIGNER_OPTIONS.push(...DEFAULT_UI_DESIGNER_OPTIONS);
  populateUiDesignerSelect();
}

function syncDraftFromLive() {
  rosterDraft = {
    androDev: [...DEV_OPTIONS.androDev.choices],
    iosDev: [...DEV_OPTIONS.iosDev.choices],
    beDev: [...DEV_OPTIONS.beDev.choices],
    qaDev: [...DEV_OPTIONS.qaDev.choices],
    uiDesigners: [...UI_DESIGNER_OPTIONS]
  };
}

export function renderRosterModal(ctx) {
  if (typeof document === 'undefined') return;
  const container = document.getElementById('rosterSettingsGroups');
  if (!container) return;

  container.innerHTML = ROSTER_GROUPS.map(g => {
    const members = rosterDraft[g.key] || [];
    const chipsHtml = members.length
      ? members.map(name => {
        const locked = g.key === 'uiDesigners' && name === 'N/A';
        return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100">
          <span>${escapeHtml(name)}</span>
          ${locked ? '' : `<button type="button" data-roster-remove-group="${escapeAttr(g.key)}" data-roster-remove-name="${escapeAttr(name)}" aria-label="Hapus ${escapeAttr(name)} dari ${escapeAttr(g.label)}" class="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer leading-none font-bold" title="Hapus">×</button>`}
        </span>`;
      }).join('')
      : `<span class="text-xs text-slate-400 italic">Belum ada anggota.</span>`;

    return `
      <div class="pt-3 first:pt-0 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-bold ${g.badge}">${escapeHtml(g.label)}</span>
          <span class="text-xs font-mono text-slate-500 dark:text-slate-400">${members.length}/25</span>
        </div>
        <div class="flex flex-wrap gap-1.5">${chipsHtml}</div>
        <div class="flex items-center gap-2">
          <input id="rosterInput-${escapeAttr(g.key)}" data-roster-input-group="${escapeAttr(g.key)}" type="text" maxlength="60" placeholder="Tambah nama ke ${escapeAttr(g.label)}..." class="flex-1 px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-600" />
          <button type="button" data-roster-add-group="${escapeAttr(g.key)}" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-axis-600 hover:bg-axis-700 text-white cursor-pointer shrink-0">+ Tambah</button>
        </div>
      </div>`;
  }).join('');

  ctx?.safeCreateIcons?.();
}

export function initRosterModule(ctx) {
  if (typeof document !== 'undefined') {
    const groupsEl = document.getElementById('rosterSettingsGroups');
    groupsEl?.addEventListener('click', (e) => {
      const remBtn = e.target?.closest?.('[data-roster-remove-group]');
      if (remBtn) {
        window.removeRosterMember(remBtn.getAttribute('data-roster-remove-group'), remBtn.getAttribute('data-roster-remove-name'));
        return;
      }
      const addBtn = e.target?.closest?.('[data-roster-add-group]');
      if (addBtn) {
        window.addRosterMember(addBtn.getAttribute('data-roster-add-group'));
      }
    });
    groupsEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target?.hasAttribute?.('data-roster-input-group')) {
        e.preventDefault();
        window.addRosterMember(e.target.getAttribute('data-roster-input-group'));
      }
    });
  }
  window.openRosterSettingsModal = function() {
    if (!ctx.canEditAllTabs()) {
      ctx.showToast('Hanya Admin & AO yang dapat mengelola Roster Tim.');
      return;
    }
    syncDraftFromLive();
    renderRosterModal(ctx);
    const modal = document.getElementById('rosterSettingsModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    ctx.safeCreateIcons();
  };

  window.closeRosterSettingsModal = function() {
    const modal = document.getElementById('rosterSettingsModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.addRosterMember = function(groupKey, explicitName = null) {
    if (!ctx.canEditAllTabs()) return;
    if (!Object.prototype.hasOwnProperty.call(rosterDraft, groupKey)) return;
    const inp = typeof document !== 'undefined' ? document.getElementById(`rosterInput-${groupKey}`) : null;
    const raw = explicitName !== null ? explicitName : (inp?.value || '');
    const clean = String(raw || '').trim().slice(0, 60);
    if (!clean) {
      ctx.showToast('Masukkan nama anggota terlebih dahulu.');
      return;
    }
    const existing = rosterDraft[groupKey] || [];
    if (existing.some(n => n.toLowerCase() === clean.toLowerCase())) {
      ctx.showToast(`"${clean}" sudah ada di daftar ini.`);
      return;
    }
    if (existing.length >= 25) {
      ctx.showToast('Maksimal 25 anggota per kategori.');
      return;
    }
    rosterDraft[groupKey] = sanitizeRosterList([...existing, clean], 25, groupKey === 'uiDesigners');
    if (inp) inp.value = '';
    renderRosterModal(ctx);
  };

  window.removeRosterMember = function(groupKey, name) {
    if (!ctx.canEditAllTabs()) return;
    if (!Object.prototype.hasOwnProperty.call(rosterDraft, groupKey)) return;
    if (groupKey === 'uiDesigners' && name === 'N/A') return;
    rosterDraft[groupKey] = sanitizeRosterList(
      (rosterDraft[groupKey] || []).filter(n => n !== name),
      25,
      groupKey === 'uiDesigners'
    );
    renderRosterModal(ctx);
  };

  window.resetDefaultRoster = function() {
    if (!ctx.canEditAllTabs()) return;
    rosterDraft = {
      androDev: [...DEFAULT_DEV_ROSTER.androDev.choices],
      iosDev: [...DEFAULT_DEV_ROSTER.iosDev.choices],
      beDev: [...DEFAULT_DEV_ROSTER.beDev.choices],
      qaDev: [...DEFAULT_DEV_ROSTER.qaDev.choices],
      uiDesigners: [...DEFAULT_UI_DESIGNER_OPTIONS]
    };
    renderRosterModal(ctx);
    ctx.showToast('Draft roster dikembalikan ke default (klik Simpan untuk menerapkan).');
  };

  window.saveRosterSettings = async function(e) {
    e?.preventDefault?.();
    if (!ctx.canEditAllTabs() || !db) {
      ctx.showToast('Hanya Admin & AO yang dapat menyimpan Roster Tim.');
      return;
    }
    const payload = sanitizeRosterDoc({ ...rosterDraft, updatedAt: Date.now() });
    ctx.indicateSaving('Menyimpan Roster Tim...');
    try {
      await setDoc(docRef('settings', 'roster'), payload);
      applyRosterSettings(payload);
      ctx.updateMyTasksButtonUI?.();
      ctx.refreshAllViews?.();
      await ctx.recordActivity?.('UPDATE', 'ROSTER', 'Team Roster', 'memperbarui daftar Developer & UI Designer');
      ctx.indicateSaved();
      ctx.showToast('Roster tim berhasil disimpan untuk semua user');
      window.closeRosterSettingsModal();
    } catch (err) {
      console.error('saveRosterSettings error:', err);
      ctx.indicateSaveError(err);
    }
  };
}
