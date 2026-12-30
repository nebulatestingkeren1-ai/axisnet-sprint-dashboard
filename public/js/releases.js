import { INITIAL_RELEASE_VERSIONS } from './seed-data.js';
import { db, docRef, setDoc, deleteDoc, writeBatch } from './firebase.js';
import {
  escapeHtml,
  escapeAttr,
  compareNaturalDesc,
  sanitizeDocId,
  getTodayWibIsoDate,
  diffDaysIso,
  formatSprintDateIndo,
  formatMonthYearFromIso,
  isReleaseDatePassed,
  resolveActiveReleaseSchedule
} from './utils.js';

let lastRolloverKey = '';
let rolloverInFlight = false;

export function resetReleaseRolloverGuard() {
  lastRolloverKey = '';
  rolloverInFlight = false;
}

function buildReleaseVersionPayload(rv, overrides = {}) {
  const src = { ...(rv || {}), ...overrides };
  const rawDate = String(src.releaseDate || '').trim();
  const id = String(src.id || sanitizeDocId(src.version || 'rel')).trim().slice(0, 120);
  const version = String(src.version || id || 'v.1.0').trim().slice(0, 60) || 'v.1.0';
  return {
    id,
    version,
    targetMonth: String(src.targetMonth || '').trim().slice(0, 80),
    releaseDate: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '',
    isNextRelease: Boolean(src.isNextRelease)
  };
}

function getEffectiveVersionsList(ctx, activeReleaseOverride = null) {
  const base = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
  if (activeReleaseOverride && !base.some(r => r.id === activeReleaseOverride.id || r.version === activeReleaseOverride.version)) {
    return [activeReleaseOverride, ...base];
  }
  return base;
}

export function getActiveReleaseSchedule(ctx, todayIso = getTodayWibIsoDate()) {
  const list = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
  return resolveActiveReleaseSchedule(list, todayIso);
}

function getReleaseCountdownInfo(rv, todayIso = getTodayWibIsoDate()) {
  const relDate = String(rv?.releaseDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(relDate)) {
    return { text: 'Tanggal belum diset', shortBadge: 'Tanggal belum diset', passed: false, isToday: false };
  }
  const diff = diffDaysIso(todayIso, relDate);
  const formatted = formatSprintDateIndo(relDate);
  if (diff === 0) {
    return { text: `Hari Ini Release! • ${formatted}`, shortBadge: 'Hari Ini Release!', passed: false, isToday: true };
  }
  if (diff > 0) {
    return { text: `H-${diff} • ${formatted}`, shortBadge: `H-${diff}`, passed: false, isToday: false };
  }
  return { text: `Released • ${formatted}`, shortBadge: `Lewat tanggal • ${formatted}`, passed: true, isToday: false };
}

export async function syncReleaseRolloverIfNeeded(ctx, todayIso = getTodayWibIsoDate()) {
  const schedule = getActiveReleaseSchedule(ctx, todayIso);
  if (!schedule.rolledOver || !schedule.activeRelease || !schedule.previousRelease) {
    return schedule;
  }

  const rolloverKey = `${schedule.previousRelease.id}->${schedule.activeRelease.id}@${todayIso}`;
  if (!ctx.canEditAllTabs() || !db || rolloverInFlight || rolloverKey === lastRolloverKey) {
    return schedule;
  }

  rolloverInFlight = true;
  lastRolloverKey = rolloverKey;

  try {
    const existingList = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
    const batch = writeBatch(db);
    for (const rv of existingList) {
      batch.set(
        docRef('release_versions', rv.id),
        buildReleaseVersionPayload(rv, { isNextRelease: rv.id === schedule.activeRelease.id }),
        { merge: true }
      );
    }
    if (schedule.autoCreatedRelease) {
      batch.set(
        docRef('release_versions', schedule.autoCreatedRelease.id),
        buildReleaseVersionPayload(schedule.autoCreatedRelease, { isNextRelease: true }),
        { merge: true }
      );
    }
    await batch.commit();

    const updatedLocal = existingList.map(rv => ({
      ...rv,
      isNextRelease: rv.id === schedule.activeRelease.id
    }));
    if (schedule.autoCreatedRelease && !updatedLocal.some(rv => rv.id === schedule.autoCreatedRelease.id)) {
      updatedLocal.unshift({ ...schedule.autoCreatedRelease, isNextRelease: true });
    }
    ctx.releaseVersions = updatedLocal.sort((a, b) => compareNaturalDesc(a.version, b.version));

    await ctx.recordActivity?.(
      'UPDATE',
      'RELEASE_ROLLOVER',
      `${schedule.previousRelease.version} -> ${schedule.activeRelease.version}`,
      `otomatis memindahkan Next Release karena tanggal rilis ${schedule.previousRelease.version} (${schedule.previousRelease.releaseDate}) sudah terlewati`
    );
    ctx.showToast(`Tanggal release ${schedule.previousRelease.version} sudah lewat — Next Release otomatis beralih ke ${schedule.activeRelease.version}!`);
    updateNextReleaseBanner(ctx, todayIso);
    renderReleaseItemsView(ctx);
    renderReleaseVersionModalList(ctx);
  } catch (err) {
    console.error('syncReleaseRolloverIfNeeded error:', err);
    lastRolloverKey = '';
  } finally {
    rolloverInFlight = false;
  }

  return schedule;
}

export function updateNextReleaseBanner(ctx, todayIso = getTodayWibIsoDate()) {
  const { activeRelease: next } = getActiveReleaseSchedule(ctx, todayIso);
  const badge = document.getElementById('nextReleaseBadge');
  const labelEl = document.getElementById('activeReleaseDateVersionLabel');
  const dateInp = document.getElementById('activeReleaseDateInput');
  const countdownEl = document.getElementById('activeReleaseCountdownBadge');
  if (!next) return;

  const info = getReleaseCountdownInfo(next, todayIso);
  if (badge) {
    const detail = next.releaseDate
      ? `${formatSprintDateIndo(next.releaseDate)} (${info.shortBadge})`
      : (next.targetMonth || '');
    badge.textContent = `Next Release: ${next.version}${detail ? ` • ${detail}` : ''}`;
  }
  if (labelEl) {
    labelEl.textContent = next.version;
  }
  if (dateInp) {
    dateInp.value = next.releaseDate || '';
    dateInp.disabled = !ctx.canEditAllTabs();
  }
  if (countdownEl) {
    countdownEl.textContent = info.text;
  }
}

export function getFilteredReleaseItems(ctx) {
  const search = (document.getElementById('releaseSearchInput')?.value || '').toLowerCase().trim();
  const rawVer = document.getElementById('releaseVersionFilter')?.value;
  const verFilter = rawVer || '__ACTIVE__';
  const platFilter = document.getElementById('releasePlatformFilter')?.value || 'ALL';
  const activeVer = getActiveReleaseSchedule(ctx).activeRelease?.version || '';

  return ctx.releaseItems.filter(item => {
    if (ctx.globalSprint !== 'ALL' && (item.sprint || '') !== ctx.globalSprint) return false;

    if (ctx.globalRelease !== 'ALL') {
      if ((item.releaseVersion || '') !== ctx.globalRelease) return false;
      if (verFilter !== 'ALL' && verFilter !== '__ACTIVE__' && (item.releaseVersion || '') !== verFilter) return false;
    } else if (verFilter === '__ACTIVE__') {
      if (activeVer && (item.releaseVersion || '') !== activeVer) return false;
    } else if (verFilter !== 'ALL' && (item.releaseVersion || '') !== verFilter) {
      return false;
    }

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

export function renderReleaseVersionModalList(ctx) {
  const container = document.getElementById('releaseVersionList');
  if (!container) return;
  const schedule = getActiveReleaseSchedule(ctx);
  const todayIso = schedule.todayIso;
  const activeId = schedule.activeRelease?.id || '';
  const list = getEffectiveVersionsList(ctx, schedule.autoCreatedRelease);

  container.innerHTML = list.map(rv => {
    const isActive = rv.id === activeId;
    const passed = isReleaseDatePassed(rv, todayIso);
    const countdown = getReleaseCountdownInfo(rv, todayIso);
    const statusPill = isActive
      ? '<span class="px-2 py-0.5 rounded-md text-xs font-extrabold bg-axis-600 text-white">NEXT RELEASE AKTIF</span>'
      : passed
      ? `<span class="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">RELEASED (${escapeHtml(formatSprintDateIndo(rv.releaseDate))})</span>`
      : `<button type="button" data-rel-action="default" data-id="${escapeAttr(rv.id)}" class="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-axis-100 dark:hover:bg-axis-950/60 text-slate-700 dark:text-slate-200 cursor-pointer">Jadikan Next Release</button>`;

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-xl border ${isActive ? 'bg-axis-50/80 dark:bg-axis-950/35 border-axis-300 dark:border-axis-700' : 'bg-white dark:bg-[#161d2e] border-slate-200 dark:border-slate-700'}">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">${escapeHtml(rv.version)}</span>
            ${statusPill}
          </div>
          <div class="text-xs text-slate-600 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Target: <strong>${escapeHtml(rv.targetMonth || 'Belum ditentukan')}</strong></span>
            <span>•</span>
            <span class="font-medium ${isActive ? 'text-axis-700 dark:text-axis-300' : ''}">${escapeHtml(countdown.text)}</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <input type="date" value="${escapeAttr(rv.releaseDate || '')}" data-rel-date-id="${escapeAttr(rv.id)}" aria-label="Tanggal release untuk ${escapeAttr(rv.version)}" title="Tanggal release (otomatis rollover jika lewat)"
            class="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500" />
          <input type="text" value="${escapeAttr(rv.targetMonth || '')}" placeholder="Target bulan..." data-rel-target-id="${escapeAttr(rv.id)}" aria-label="Target bulan untuk ${escapeAttr(rv.version)}"
            class="w-36 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500" />
        </div>
      </div>`;
  }).join('');
}

export function renderReleaseItemsView(ctx) {
  const activeEl = document.activeElement;
  if (activeEl && activeEl.hasAttribute('data-release-note-id')) {
    ctx.pendingReleaseRerender = true;
    return;
  }

  updateNextReleaseBanner(ctx);

  const tbody = document.getElementById('releaseItemsTableBody');
  const cardsEl = document.getElementById('releaseSummaryCards');
  const filterSelect = document.getElementById('releaseVersionFilter');
  if (!tbody) return;

  const schedule = getActiveReleaseSchedule(ctx);
  const todayIso = schedule.todayIso;
  const activeRel = schedule.activeRelease;
  const activeVer = activeRel?.version || ctx.getDefaultNextReleaseVersion();
  const versionsList = getEffectiveVersionsList(ctx, schedule.autoCreatedRelease);

  const versionNames = new Set(versionsList.map(v => v.version));
  ctx.releaseItems.forEach(r => { if (r.releaseVersion) versionNames.add(r.releaseVersion); });
  const sortedVersionNames = Array.from(versionNames).sort(compareNaturalDesc);

  const activeCount = ctx.releaseItems.filter(r => r.releaseVersion === activeVer).length;
  const prevVal = filterSelect?.value || '__ACTIVE__';

  if (filterSelect) {
    const activeDateStr = activeRel?.releaseDate
      ? formatSprintDateIndo(activeRel.releaseDate)
      : (activeRel?.targetMonth || '');
    const activeOption = `<option value="__ACTIVE__" ${prevVal === '__ACTIVE__' ? 'selected' : ''}>Next Release Aktif: ${escapeHtml(activeVer)}${activeDateStr ? ` (${escapeHtml(activeDateStr)})` : ''} — ${activeCount} items</option>`;
    const allOption = `<option value="ALL" ${prevVal === 'ALL' ? 'selected' : ''}>Semua Release Versions (${ctx.releaseItems.length} items)</option>`;
    const perVerOptions = sortedVersionNames.map(v => {
      const meta = versionsList.find(rv => rv.version === v);
      const cnt = ctx.releaseItems.filter(r => r.releaseVersion === v).length;
      const dateOrMonth = meta?.releaseDate ? formatSprintDateIndo(meta.releaseDate) : (meta?.targetMonth || '');
      const statusTag = v === activeVer
        ? ' • Aktif'
        : (meta && isReleaseDatePassed(meta, todayIso) ? ' • Released' : '');
      return `<option value="${escapeAttr(v)}" ${prevVal === v ? 'selected' : ''}>${escapeHtml(v)}${dateOrMonth ? ` (${escapeHtml(dateOrMonth)})` : ''}${statusTag} — ${cnt} items</option>`;
    }).join('');
    filterSelect.innerHTML = activeOption + allOption + perVerOptions;
    const allowedValues = new Set(['__ACTIVE__', 'ALL', ...sortedVersionNames]);
    filterSelect.value = allowedValues.has(prevVal) ? prevVal : '__ACTIVE__';
  }

  const effectiveVerFilter = filterSelect?.value || '__ACTIVE__';
  const scopeItems = ctx.releaseItems.filter(r => {
    if (ctx.globalRelease !== 'ALL') return r.releaseVersion === ctx.globalRelease;
    if (effectiveVerFilter === '__ACTIVE__') return !activeVer || r.releaseVersion === activeVer;
    if (effectiveVerFilter !== 'ALL') return r.releaseVersion === effectiveVerFilter;
    return true;
  });

  if (cardsEl) {
    const countdown = getReleaseCountdownInfo(activeRel, todayIso);
    const activeSub = activeRel?.releaseDate
      ? countdown.text
      : (activeRel?.targetMonth || 'Upcoming Release');
    const androCount = scopeItems.filter(r => (r.fePlatforms || []).includes('Android')).length;
    const iosCount = scopeItems.filter(r => (r.fePlatforms || []).includes('iOS')).length;

    cardsEl.innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-axis-200 dark:border-axis-800/70 p-4 shadow-sm">
        <div class="text-xs font-bold uppercase text-axis-600 dark:text-axis-400">Next Release: ${escapeHtml(activeVer)}</div>
        <div class="mt-1 text-2xl font-extrabold text-axis-700 dark:text-axis-300">${activeCount}</div>
        <div class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">${escapeHtml(activeSub)}</div>
      </div>
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Total Semua Versi</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${ctx.releaseItems.length}</div>
        <div class="text-xs text-slate-500 mt-0.5">Auto-sync dari Backlog Done & Store Item</div>
      </div>
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">Android FE Scope</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${androCount}</div>
        <div class="text-xs text-slate-500 mt-0.5">Items dengan pengerjaan Android</div>
      </div>
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">iOS FE Scope</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${iosCount}</div>
        <div class="text-xs text-slate-500 mt-0.5">Items dengan pengerjaan iOS</div>
      </div>
    `;
  }

  const filtered = getFilteredReleaseItems(ctx);

  if (filtered.length === 0) {
    const hasOtherVersions = ctx.releaseItems.length > 0 && effectiveVerFilter !== 'ALL';
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center">
          <div class="max-w-md mx-auto space-y-2.5">
            <div class="text-sm font-bold text-slate-700 dark:text-slate-200">
              ${hasOtherVersions
                ? `Belum ada FE Release Item untuk ${escapeHtml(effectiveVerFilter === '__ACTIVE__' ? activeVer : effectiveVerFilter)}`
                : 'Belum ada FE Release Item di filter ini'}
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Ubah status item yang memiliki pengerjaan <strong>Android / iOS</strong> di tab <strong>Sprint Backlog</strong> menjadi <strong>Done</strong>, atau klik <strong>Store Item</strong> di tab <strong>Deploy Items</strong> (status Regression Release / Done) untuk mengisinya.
            </p>
            <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
              ${hasOtherVersions ? `
                <button type="button" onclick="showAllReleaseVersions()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-axis-600 hover:bg-axis-700 text-white shadow-sm cursor-pointer transition">
                  <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                  <span>Lihat Semua Versi (${ctx.releaseItems.length})</span>
                </button>` : ''}
              <button type="button" onclick="resetReleaseFilters()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer transition">
                <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
                <span>Reset Filter Release</span>
              </button>
            </div>
          </div>
        </td>
      </tr>`;
    ctx.safeCreateIcons();
    return;
  }

  const canEdit = ctx.canEditAllTabs();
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
          ${item.jiraKey ? `<div class="mt-1">${ctx.renderJiraLink(item.jiraKey)}</div>` : ''}
        </td>
        <td class="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</td>
        <td class="px-3 py-3 whitespace-nowrap">${platBadges || '<span class="text-xs text-slate-500 dark:text-slate-400">—</span>'}</td>
        <td class="px-3 py-3">${devsHtml}</td>
        <td class="px-3 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">${escapeHtml(item.category || 'Uncategorized')}</td>
        <td class="px-3 py-3 whitespace-nowrap">
          <select ${canEdit ? '' : 'disabled'} data-release-ver-id="${escapeAttr(item.id)}" aria-label="Versi release untuk ${escapeAttr(item.name)}"
            class="inline-select w-full px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-axis-50 dark:bg-axis-950/50 text-axis-800 dark:text-axis-200 border border-axis-200 dark:border-axis-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-axis-500 disabled:opacity-75 disabled:cursor-not-allowed">
            ${sortedVersionNames.map(v => {
              const meta = versionsList.find(rv => rv.version === v);
              const metaLabel = meta?.releaseDate ? formatSprintDateIndo(meta.releaseDate) : (meta?.targetMonth || '');
              return `<option value="${escapeAttr(v)}" ${item.releaseVersion === v ? 'selected' : ''}>${escapeHtml(v)}${metaLabel ? ` (${escapeHtml(metaLabel)})` : ''}</option>`;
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

  ctx.safeCreateIcons();
}

export function initReleasesModule(ctx) {
  window.renderReleaseItemsView = () => renderReleaseItemsView(ctx);

  window.showAllReleaseVersions = function() {
    const v = document.getElementById('releaseVersionFilter');
    if (v) v.value = 'ALL';
    renderReleaseItemsView(ctx);
  };

  window.toggleAutoAssignNextRelease = function(checked) {
    ctx.autoAssignNextRelease = !!checked;
    ctx.showToast(checked ? `Item baru otomatis diarahkan ke ${ctx.getDefaultNextReleaseVersion()}` : 'Auto-assign Next Release dimatikan');
  };

  window.updateReleaseItemVersion = async function(relId, newVersion) {
    if (!ctx.canEditAllTabs() || !db) {
      ctx.showToast('Hanya Admin & AO yang dapat mengganti Release Version.');
      renderReleaseItemsView(ctx);
      return;
    }
    const relItem = ctx.releaseItems.find(r => r.id === relId);
    const oldVer = relItem ? relItem.releaseVersion : '';
    if (relItem) relItem.releaseVersion = newVersion;

    ctx.indicateSaving();
    try {
      await setDoc(docRef('release_items', relId), { releaseVersion: newVersion, updatedAt: Date.now() }, { merge: true });
      if (relItem && relItem.backlogId) {
        const linkedDeploy = ctx.deployItems.find(d => d.fromBacklog?.id === relItem.backlogId || (relItem.jiraKey && d.jiraKey === relItem.jiraKey && d.name === relItem.name));
        if (linkedDeploy) {
          await setDoc(docRef('finished', linkedDeploy.id), { release: newVersion, updatedAt: Date.now() }, { merge: true });
        }
      }
      if (relItem && oldVer !== newVersion) {
        await ctx.recordActivity('UPDATE', relItem.jiraKey || relItem.sprint, relItem.name, `mengubah Release Version: "${oldVer || '-'}" -> "${newVersion}"`);
      }
      ctx.indicateSaved();
      ctx.showToast(`Release Version diubah ke ${newVersion}`);
    } catch (e) {
      console.error('updateReleaseItemVersion error:', e);
      if (relItem) relItem.releaseVersion = oldVer;
      renderReleaseItemsView(ctx);
      ctx.indicateSaveError(e);
    }
  };

  window.handleReleaseNoteTyping = function(relId, value) {
    if (!ctx.canEditAllTabs() || !db) return;
    ctx.pendingReleaseNotesDraft[relId] = value;
    const item = ctx.releaseItems.find(r => r.id === relId);
    if (item) item.releaseNotes = value;

    ctx.indicateSaving('Auto-Saving...');
    if (ctx.releaseNoteTimers[relId]) clearTimeout(ctx.releaseNoteTimers[relId]);
    ctx.releaseNoteTimers[relId] = setTimeout(() => {
      window.flushReleaseNoteSave(relId);
    }, 600);
  };

  window.flushReleaseNoteSave = async function(relId, isBlur = false) {
    if (ctx.releaseNoteTimers[relId]) {
      clearTimeout(ctx.releaseNoteTimers[relId]);
      delete ctx.releaseNoteTimers[relId];
    }
    if (Object.prototype.hasOwnProperty.call(ctx.pendingReleaseNotesDraft, relId)) {
      const value = ctx.pendingReleaseNotesDraft[relId];
      const item = ctx.releaseItems.find(r => r.id === relId);
      const prevSaved = Object.prototype.hasOwnProperty.call(ctx.lastSavedReleaseNotes, relId)
        ? ctx.lastSavedReleaseNotes[relId]
        : '';
      if (value === prevSaved) {
        delete ctx.pendingReleaseNotesDraft[relId];
        ctx.indicateSaved();
      } else {
        try {
          if (item) item.releaseNotes = value;
          await setDoc(docRef('release_items', relId), { releaseNotes: value, updatedAt: Date.now() }, { merge: true });
          ctx.lastSavedReleaseNotes[relId] = value;
          if (ctx.pendingReleaseNotesDraft[relId] === value) {
            delete ctx.pendingReleaseNotesDraft[relId];
          }
          await ctx.recordActivity('NOTES', item?.jiraKey || item?.sprint || '', item?.name || '', 'memperbarui Release Notes');
          ctx.indicateSaved();
        } catch (e) {
          console.error('Release note save error:', e);
          ctx.indicateSaveError(e);
        }
      }
    }
    if (isBlur && ctx.pendingReleaseRerender) {
      ctx.pendingReleaseRerender = false;
      renderReleaseItemsView(ctx);
    }
  };

  window.removeReleaseItem = async function(relId) {
    if (!ctx.canEditAllTabs() || !db) return;
    ctx.indicateSaving('Removing...');
    try {
      if (ctx.releaseNoteTimers[relId]) {
        clearTimeout(ctx.releaseNoteTimers[relId]);
        delete ctx.releaseNoteTimers[relId];
      }
      delete ctx.pendingReleaseNotesDraft[relId];
      delete ctx.lastSavedReleaseNotes[relId];
      await deleteDoc(docRef('release_items', relId));
      ctx.indicateSaved();
      ctx.showToast('Item dihapus dari daftar Release Items');
    } catch (e) {
      console.error('removeReleaseItem error:', e);
      ctx.indicateSaveError(e);
    }
  };

  window.resetReleaseFilters = function() {
    const s = document.getElementById('releaseSearchInput');
    const v = document.getElementById('releaseVersionFilter');
    const p = document.getElementById('releasePlatformFilter');
    if (s) s.value = '';
    if (v) v.value = '__ACTIVE__';
    if (p) p.value = 'ALL';
    window.clearGlobalFilters();
  };

  window.openReleaseVersionModal = function() {
    if (!ctx.canEditAllTabs()) {
      ctx.showToast('Hanya Admin & AO yang dapat mengelola Release Version.');
      return;
    }
    renderReleaseVersionModalList(ctx);
    const modal = document.getElementById('releaseVersionModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    ctx.safeCreateIcons();
  };

  window.closeReleaseVersionModal = function() {
    const modal = document.getElementById('releaseVersionModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.handleAddReleaseVersion = async function(e) {
    e.preventDefault();
    if (!ctx.canEditAllTabs() || !db) return;
    const ver = (document.getElementById('newRelVersion')?.value || '').trim();
    const targetInput = (document.getElementById('newRelTarget')?.value || '').trim();
    const rawDate = (document.getElementById('newRelDate')?.value || '').trim();
    if (!ver) return;
    const releaseDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
    const target = targetInput || (releaseDate ? formatMonthYearFromIso(releaseDate) : '');

    ctx.indicateSaving('Saving Release Version...');
    try {
      const existing = ctx.releaseVersions.find(r => r.version === ver);
      const docId = existing ? existing.id : sanitizeDocId(ver);
      await setDoc(docRef('release_versions', docId), {
        id: docId,
        version: ver,
        targetMonth: target,
        releaseDate,
        isNextRelease: existing ? Boolean(existing.isNextRelease) : (ctx.releaseVersions.length === 0)
      });

      const vEl = document.getElementById('newRelVersion');
      const tEl = document.getElementById('newRelTarget');
      const dEl = document.getElementById('newRelDate');
      if (vEl) vEl.value = '';
      if (tEl) tEl.value = '';
      if (dEl) dEl.value = '';
      ctx.indicateSaved();
      ctx.showToast(`Release ${ver} berhasil ditambahkan`);
    } catch (err) {
      console.error('handleAddReleaseVersion error:', err);
      ctx.indicateSaveError(err);
    }
  };

  window.setDefaultNextRelease = async function(id) {
    if (!ctx.canEditAllTabs() || !db) return;
    const list = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
    const targetRv = list.find(r => r.id === id);
    if (targetRv && isReleaseDatePassed(targetRv)) {
      ctx.showToast(`Tanggal release ${targetRv.version} (${formatSprintDateIndo(targetRv.releaseDate)}) sudah lewat. Ubah/kosongkan tanggal terlebih dahulu untuk menjadikannya Next Release.`);
      return;
    }

    ctx.indicateSaving();
    try {
      lastRolloverKey = '';
      const batch = writeBatch(db);
      for (const rv of list) {
        batch.set(docRef('release_versions', rv.id), buildReleaseVersionPayload(rv, { isNextRelease: rv.id === id }), { merge: true });
      }
      await batch.commit();
      ctx.releaseVersions = list.map(rv => buildReleaseVersionPayload(rv, { isNextRelease: rv.id === id }));
      updateNextReleaseBanner(ctx);
      renderReleaseItemsView(ctx);
      renderReleaseVersionModalList(ctx);
      ctx.indicateSaved();
      ctx.showToast(`Next Release default diatur ke ${targetRv?.version || id}`);
    } catch (e) {
      ctx.indicateSaveError(e);
    }
  };

  window.updateReleaseVersionTarget = async function(id, targetMonth) {
    if (!ctx.canEditAllTabs() || !db) return;
    ctx.indicateSaving();
    try {
      const rv = ctx.releaseVersions.find(r => r.id === id) || INITIAL_RELEASE_VERSIONS.find(r => r.id === id);
      const cleanPayload = {
        id,
        version: rv?.version || id,
        targetMonth: String(targetMonth || '').trim().slice(0, 80),
        releaseDate: rv?.releaseDate || '',
        isNextRelease: Boolean(rv?.isNextRelease)
      };
      await setDoc(docRef('release_versions', id), cleanPayload, { merge: true });
      ctx.releaseVersions = (ctx.releaseVersions.length > 0 ? ctx.releaseVersions : [...INITIAL_RELEASE_VERSIONS]).map(item =>
        item.id === id ? { ...item, targetMonth: cleanPayload.targetMonth } : item
      );
      ctx.indicateSaved();
      ctx.showToast(`Target bulan ${cleanPayload.version} diperbarui`);
    } catch (e) {
      ctx.indicateSaveError(e);
    }
  };

  window.updateReleaseVersionDate = async function(id, releaseDate) {
    if (!ctx.canEditAllTabs() || !db) {
      ctx.showToast('Hanya Admin & AO yang dapat mengatur Tanggal Release.');
      updateNextReleaseBanner(ctx);
      return;
    }
    const cleanDate = String(releaseDate || '').trim();
    if (cleanDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      ctx.showToast('Format tanggal release harus YYYY-MM-DD.');
      updateNextReleaseBanner(ctx);
      return;
    }

    const scheduleNow = getActiveReleaseSchedule(ctx);
    const baseList = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : [...INITIAL_RELEASE_VERSIONS];
    const rv = baseList.find(r => r.id === id)
      || (scheduleNow.autoCreatedRelease && scheduleNow.autoCreatedRelease.id === id ? scheduleNow.autoCreatedRelease : null);
    if (!rv) return;

    const prevAutoMonth = rv.releaseDate ? formatMonthYearFromIso(rv.releaseDate) : '';
    const isAutoMonth = Boolean(prevAutoMonth && rv.targetMonth === prevAutoMonth);
    const targetMonth = (!rv.targetMonth || isAutoMonth)
      ? (cleanDate ? formatMonthYearFromIso(cleanDate) : '')
      : rv.targetMonth;
    const cleanPayload = buildReleaseVersionPayload(rv, { targetMonth, releaseDate: cleanDate });

    ctx.indicateSaving('Menyimpan Tanggal Release...');
    try {
      await setDoc(docRef('release_versions', rv.id), cleanPayload, { merge: true });
      const existsInBase = baseList.some(item => item.id === rv.id);
      const nextList = existsInBase
        ? baseList.map(item => item.id === rv.id ? { ...item, ...cleanPayload } : item)
        : [cleanPayload, ...baseList];
      ctx.releaseVersions = nextList.sort((a, b) => compareNaturalDesc(a.version, b.version));
      lastRolloverKey = '';

      const schedule = await syncReleaseRolloverIfNeeded(ctx);
      updateNextReleaseBanner(ctx);
      renderReleaseItemsView(ctx);
      renderReleaseVersionModalList(ctx);

      if (!schedule.rolledOver) {
        ctx.showToast(cleanDate
          ? `Tanggal release ${rv.version} diatur ke ${formatSprintDateIndo(cleanDate)}`
          : `Tanggal release ${rv.version} dikosongkan`);
      }
      await ctx.recordActivity?.(
        'UPDATE',
        rv.version,
        `Tanggal Release ${rv.version}`,
        cleanDate ? `mengatur tanggal release menjadi ${cleanDate}` : 'mengosongkan tanggal release'
      );
      ctx.indicateSaved();
    } catch (e) {
      console.error('updateReleaseVersionDate error:', e);
      updateNextReleaseBanner(ctx);
      ctx.indicateSaveError(e);
    }
  };

  window.updateActiveReleaseDate = async function(releaseDate) {
    const active = getActiveReleaseSchedule(ctx).activeRelease;
    if (!active) return;
    return window.updateReleaseVersionDate(active.id, releaseDate);
  };
}
