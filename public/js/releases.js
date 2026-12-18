import { INITIAL_RELEASE_VERSIONS } from './seed-data.js';
import { db, docRef, setDoc, deleteDoc, writeBatch } from './firebase.js';
import { escapeHtml, escapeAttr, compareNaturalDesc, sanitizeDocId } from './utils.js';

export function updateNextReleaseBanner(ctx) {
  const next = ctx.releaseVersions.find(r => r.isNextRelease) || ctx.releaseVersions[0];
  const badge = document.getElementById('nextReleaseBadge');
  if (badge && next) {
    badge.textContent = `Next Release: ${next.version}${next.targetMonth ? ` • ${next.targetMonth}` : ''}`;
  }
}

export function getFilteredReleaseItems(ctx) {
  const search = (document.getElementById('releaseSearchInput')?.value || '').toLowerCase().trim();
  const verFilter = document.getElementById('releaseVersionFilter')?.value || 'ALL';
  const platFilter = document.getElementById('releasePlatformFilter')?.value || 'ALL';

  return ctx.releaseItems.filter(item => {
    if (ctx.globalSprint !== 'ALL' && (item.sprint || '') !== ctx.globalSprint) return false;
    if (ctx.globalRelease !== 'ALL' && (item.releaseVersion || '') !== ctx.globalRelease) return false;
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

export function renderReleaseVersionModalList(ctx) {
  const container = document.getElementById('releaseVersionList');
  if (!container) return;
  const list = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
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

export function renderReleaseItemsView(ctx) {
  const activeEl = document.activeElement;
  if (activeEl && activeEl.hasAttribute('data-release-note-id')) {
    ctx.pendingReleaseRerender = true;
    return;
  }

  const tbody = document.getElementById('releaseItemsTableBody');
  const cardsEl = document.getElementById('releaseSummaryCards');
  const filterSelect = document.getElementById('releaseVersionFilter');
  if (!tbody) return;

  const versionsList = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
  const versionNames = new Set(versionsList.map(v => v.version));
  ctx.releaseItems.forEach(r => { if (r.releaseVersion) versionNames.add(r.releaseVersion); });
  const sortedVersionNames = Array.from(versionNames).sort(compareNaturalDesc);

  if (filterSelect) {
    const prevVal = filterSelect.value || 'ALL';
    filterSelect.innerHTML = `<option value="ALL">All Release Versions (${ctx.releaseItems.length})</option>` +
      sortedVersionNames.map(v => {
        const meta = versionsList.find(rv => rv.version === v);
        const cnt = ctx.releaseItems.filter(r => r.releaseVersion === v).length;
        return `<option value="${escapeAttr(v)}" ${prevVal === v ? 'selected' : ''}>${escapeHtml(v)}${meta?.targetMonth ? ` (${escapeHtml(meta.targetMonth)})` : ''} — ${cnt} items</option>`;
      }).join('');
  }

  if (cardsEl) {
    const nextVer = ctx.getDefaultNextReleaseVersion();
    const nextMeta = versionsList.find(v => v.version === nextVer);
    const nextCount = ctx.releaseItems.filter(r => r.releaseVersion === nextVer).length;
    const androCount = ctx.releaseItems.filter(r => (r.fePlatforms || []).includes('Android')).length;
    const iosCount = ctx.releaseItems.filter(r => (r.fePlatforms || []).includes('iOS')).length;

    cardsEl.innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div class="text-[11px] font-bold uppercase text-slate-400">Total FE Release Queue</div>
        <div class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">${ctx.releaseItems.length}</div>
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

  const filtered = getFilteredReleaseItems(ctx);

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

  ctx.safeCreateIcons();
}

export function initReleasesModule(ctx) {
  window.renderReleaseItemsView = () => renderReleaseItemsView(ctx);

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
    if (v) v.value = 'ALL';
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
    const target = (document.getElementById('newRelTarget')?.value || '').trim();
    if (!ver) return;

    ctx.indicateSaving('Saving Release Version...');
    try {
      const existing = ctx.releaseVersions.find(r => r.version === ver);
      const docId = existing ? existing.id : sanitizeDocId(ver);
      await setDoc(docRef('release_versions', docId), {
        id: docId,
        version: ver,
        targetMonth: target,
        isNextRelease: existing ? existing.isNextRelease : (ctx.releaseVersions.length === 0)
      });

      document.getElementById('newRelVersion').value = '';
      document.getElementById('newRelTarget').value = '';
      ctx.indicateSaved();
      ctx.showToast(`Release ${ver} berhasil ditambahkan`);
    } catch (err) {
      console.error('handleAddReleaseVersion error:', err);
      ctx.indicateSaveError(err);
    }
  };

  window.setDefaultNextRelease = async function(id) {
    if (!ctx.canEditAllTabs() || !db) return;
    ctx.indicateSaving();
    try {
      const batch = writeBatch(db);
      const list = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
      const targetRv = list.find(r => r.id === id);
      for (const rv of list) {
        batch.set(docRef('release_versions', rv.id), { ...rv, isNextRelease: rv.id === id }, { merge: true });
      }
      await batch.commit();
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
      await setDoc(docRef('release_versions', id), { ...(rv || { id, version: id }), targetMonth }, { merge: true });
      ctx.indicateSaved();
      ctx.showToast(`Target bulan ${rv?.version || id} diperbarui`);
    } catch (e) {
      ctx.indicateSaveError(e);
    }
  };
}
