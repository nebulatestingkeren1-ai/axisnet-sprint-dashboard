import { db, docRef, setDoc, writeBatch } from './firebase.js';
import { cloneData, escapeHtml, escapeAttr, formatDateShort, getNextOrder, VALID_CATEGORIES } from './utils.js';

export const STORABLE_DEPLOY_STATUSES = ['Regression Release', 'Done'];

export function canStoreDeployStatus(status) {
  return STORABLE_DEPLOY_STATUSES.includes(status);
}

export function findReleaseItemForDeploy(ctx, item) {
  if (!item) return null;
  const relItems = Array.isArray(ctx.releaseItems) ? ctx.releaseItems : [];
  const backlogKey = String(item.fromBacklog?.id || item.id || '');
  return relItems.find(r => r.id === `rel_${backlogKey}` || r.backlogId === backlogKey)
    || (item.jiraKey ? relItems.find(r => r.jiraKey === item.jiraKey && r.name === item.name) : null)
    || null;
}

export function buildReleaseItemFromDeploy(ctx, item, now = Date.now()) {
  const src = item.fromBacklog && typeof item.fromBacklog === 'object' ? item.fromBacklog : null;
  const backlogKey = String(src?.id || item.id).slice(0, 128);
  const existing = findReleaseItemForDeploy(ctx, item);

  const platformsFromSrc = src && typeof ctx.getFrontendPlatforms === 'function' ? ctx.getFrontendPlatforms(src) : [];
  const fePlatforms = (Array.isArray(existing?.fePlatforms) && existing.fePlatforms.length > 0)
    ? existing.fePlatforms
    : platformsFromSrc;
  const devsFromSrc = src ? [
    ...(src.androDev || []).map(d => `${d} (Android)`),
    ...(src.iosDev || []).map(d => `${d} (iOS)`)
  ] : [];
  const feDevs = (Array.isArray(existing?.feDevs) && existing.feDevs.length > 0 ? existing.feDevs : devsFromSrc).slice(0, 8);
  const rawCategory = existing?.category || src?.category;
  const releaseVersion = String(item.release || existing?.releaseVersion || ctx.getDefaultNextReleaseVersion?.() || 'v.11.4').trim().slice(0, 100);

  return {
    id: existing?.id || `rel_${backlogKey}`,
    backlogId: existing?.backlogId || backlogKey,
    name: String(item.name || existing?.name || 'Untitled Release Item').slice(0, 500),
    sprint: String(item.sprint || existing?.sprint || '').slice(0, 100),
    jiraKey: String(item.jiraKey || existing?.jiraKey || '').slice(0, 200),
    category: VALID_CATEGORIES.includes(rawCategory) ? rawCategory : 'Uncategorized',
    fePlatforms,
    feDevs,
    releaseVersion,
    releaseNotes: String(existing?.releaseNotes ?? src?.notes ?? '').slice(0, 5000),
    addedAt: Number.isInteger(existing?.addedAt) ? existing.addedAt : now,
    updatedAt: now
  };
}

export function renderFinishedTable(ctx) {
  const tbody = document.getElementById('finishedTableBody');
  if (!tbody) return;

  const search = (document.getElementById('finishedSearchInput')?.value || '').toLowerCase().trim();
  const deployFilter = document.getElementById('finishedDeployFilter')?.value || 'ALL';
  const pentestFilter = document.getElementById('finishedPentestFilter')?.value || 'ALL';

  const items = ctx.getFilteredFinished().filter(item => {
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
    ctx.safeCreateIcons();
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
  const canEditDeploy = ctx.canEditDeployItems();

  tbody.innerHTML = items.map((item, idx) => {
    const isStorable = canStoreDeployStatus(item.deploymentStatus);
    const canStoreNow = canEditDeploy && isStorable;
    const storeBtnClass = canStoreNow
      ? 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition cursor-pointer'
      : 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 opacity-75 cursor-not-allowed';
    const storeBtnTitle = !canEditDeploy
      ? 'Hanya Admin & AO yang dapat melakukan Store Item'
      : isStorable
      ? `Store Item: arsipkan & tampilkan di Release Items ${item.release || ''}`.trim()
      : 'Tersedia jika Deployment Status sudah Regression Release atau Done';

    return `
    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
      <td class="px-4 py-3 text-center font-semibold font-mono text-slate-500 dark:text-slate-400">${idx + 1}</td>
      <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">${escapeHtml(item.name)}</td>
      <td class="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</td>
      <td class="px-4 py-3 whitespace-nowrap font-semibold text-axis-600 dark:text-axis-400">${escapeHtml(item.release || '—')}</td>
      <td class="px-4 py-3 whitespace-nowrap">${ctx.renderJiraLink(item.jiraKey)}</td>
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

  ctx.safeCreateIcons();
}

export function renderStoredItemsModal(ctx) {
  const tbody = document.getElementById('storedItemsTableBody');
  const countBadge = document.getElementById('storedModalCountBadge');
  const search = (document.getElementById('storedSearchInput')?.value || '').toLowerCase().trim();

  const filtered = ctx.storedDeployItems.filter(item => {
    if (!search) return true;
    const hay = [item.name, item.jiraKey, item.sprint, item.release, item.storedBy].join(' ').toLowerCase();
    return hay.includes(search);
  });

  if (countBadge) countBadge.textContent = `${ctx.storedDeployItems.length} Stored`;
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="px-6 py-10 text-center text-slate-400">Belum ada Deploy Item yang di-store di arsip.</td></tr>`;
    return;
  }

  const canRestore = ctx.canEditDeployItems();
  tbody.innerHTML = filtered.map((item, idx) => `
    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
      <td class="px-4 py-3 text-center font-semibold text-slate-400">${idx + 1}</td>
      <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">${escapeHtml(item.name)}</td>
      <td class="px-3 py-3 whitespace-nowrap">
        <div class="font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(item.sprint || '—')}</div>
        <div class="text-xs text-axis-600 dark:text-axis-400 font-bold">${escapeHtml(item.release || '—')}</div>
      </td>
      <td class="px-3 py-3 whitespace-nowrap">${ctx.renderJiraLink(item.jiraKey)}</td>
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

  ctx.safeCreateIcons();
}

export function initDeployModule(ctx) {
  window.renderFinishedTable = () => renderFinishedTable(ctx);

  window.updateFinishedField = async function(id, field, value) {
    if (!ctx.canEditDeployItems() || !db) {
      ctx.showToast('Hanya Admin & AO yang dapat mengedit Deploy Items.');
      renderFinishedTable(ctx);
      return;
    }
    const prevItem = ctx.deployItems.find(f => f.id === id);
    const oldVal = prevItem ? (prevItem[field] || '') : '';
    const patch = { [field]: value, updatedAt: Date.now() };
    if (!prevItem) patch.id = id;
    if (prevItem) prevItem[field] = value;

    ctx.indicateSaving();
    try {
      await setDoc(docRef('finished', id), patch, { merge: true });
      if (prevItem && String(oldVal) !== String(value)) {
        const label = field === 'deploymentStatus' ? 'Deployment Status'
          : field === 'deploymentDate' ? 'Deployment Date'
          : field === 'pentestStatus' ? 'Pentest Status'
          : field;
        await ctx.recordActivity('UPDATE', prevItem.jiraKey || prevItem.sprint, prevItem.name, `mengubah ${label}: "${oldVal || '-'}" -> "${value || '-'}"`);
      }
      ctx.indicateSaved();
      if (field === 'deploymentStatus' && value === 'Done' && String(oldVal) !== 'Done') {
        window.celebrateTaskCompletion?.();
      }
    } catch (e) {
      console.error('updateFinishedField error:', e);
      if (prevItem) prevItem[field] = oldVal;
      renderFinishedTable(ctx);
      ctx.indicateSaveError(e);
    }
    if (field === 'deploymentStatus') {
      renderFinishedTable(ctx);
    }
  };

  window.resetFinishedFilters = function() {
    const s = document.getElementById('finishedSearchInput');
    const d = document.getElementById('finishedDeployFilter');
    const p = document.getElementById('finishedPentestFilter');
    if (s) s.value = '';
    if (d) d.value = 'ALL';
    if (p) p.value = 'ALL';
    window.clearGlobalFilters();
  };

  window.storeDeployItem = async function(id) {
    if (!ctx.canEditDeployItems() || !db) {
      ctx.showToast('Hanya Admin & AO yang dapat melakukan Store Item.');
      return;
    }
    const item = ctx.deployItems.find(f => f.id === id);
    if (!item) return;

    if (!canStoreDeployStatus(item.deploymentStatus)) {
      ctx.showToast('Store Item hanya aktif jika Deployment Status sudah Regression Release atau Done.');
      return;
    }

    const backupItem = cloneData(item);
    const storedId = `stored_${item.id}_${Date.now()}`;
    const storedPayload = {
      ...backupItem,
      id: storedId,
      originalDeployId: item.id,
      storedAt: Date.now(),
      storedBy: ctx.currentUserProfile?.displayName || ctx.currentUserProfile?.email || 'Admin'
    };
    const prevRelease = findReleaseItemForDeploy(ctx, item);
    const prevReleaseBackup = prevRelease ? cloneData(prevRelease) : null;
    const relPayload = buildReleaseItemFromDeploy(ctx, item);

    ctx.indicateSaving('Storing Item...');
    try {
      const batch = writeBatch(db);
      batch.set(docRef('stored_deploy_items', storedId), storedPayload);
      batch.set(docRef('release_items', relPayload.id), relPayload, { merge: true });
      batch.delete(docRef('finished', id));
      await batch.commit();
      await ctx.recordActivity('STORE', item.jiraKey || item.sprint, item.name, `menyimpan (Store) Deploy Item ke arsip & Release Items ${relPayload.releaseVersion}`);
      ctx.indicateSaved();

      let undone = false;
      ctx.showToast(`✅ "${item.name}" di-store & masuk Release Items ${relPayload.releaseVersion}`, {
        actionLabel: 'Undo',
        onAction: async () => {
          if (undone) return;
          undone = true;
          ctx.indicateSaving('Undoing...');
          try {
            const undoBatch = writeBatch(db);
            undoBatch.delete(docRef('stored_deploy_items', storedId));
            undoBatch.set(docRef('finished', backupItem.id), backupItem);
            if (prevReleaseBackup) {
              undoBatch.set(docRef('release_items', relPayload.id), prevReleaseBackup, { merge: true });
            } else {
              undoBatch.delete(docRef('release_items', relPayload.id));
            }
            await undoBatch.commit();
            await ctx.recordActivity('RESTORE', backupItem.jiraKey || backupItem.sprint, backupItem.name, 'membatalkan Store Item (Undo)');
            ctx.indicateSaved();
            ctx.showToast(`"${backupItem.name}" dikembalikan ke Deploy Items`);
          } catch (err) {
            console.error('Undo storeDeployItem error:', err);
            ctx.indicateSaveError(err);
          }
        },
        secondaryLabel: 'Lihat Release Items',
        onSecondary: () => window.openReleaseItemsForVersion?.(relPayload.releaseVersion)
      });
    } catch (e) {
      console.error('storeDeployItem error:', e);
      ctx.indicateSaveError(e);
    }
  };

  window.openReleaseItemsForVersion = function(version) {
    window.switchTab?.('releases');
    const sel = document.getElementById('releaseVersionFilter');
    if (sel && version) {
      const hasOption = Array.from(sel.options || []).some(o => o.value === version);
      if (hasOption) {
        sel.value = version;
        window.renderReleaseItemsView?.();
      }
    }
  };

  window.openStoredItemsModal = function() {
    window.renderStoredItemsModal();
    const modal = document.getElementById('storedItemsModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    ctx.safeCreateIcons();
  };

  window.closeStoredItemsModal = function() {
    const modal = document.getElementById('storedItemsModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.renderStoredItemsModal = () => renderStoredItemsModal(ctx);

  window.restoreStoredItem = async function(storedId) {
    if (!ctx.canEditDeployItems() || !db) return;
    const item = ctx.storedDeployItems.find(s => s.id === storedId);
    if (!item) return;

    const restoredId = item.originalDeployId || `f_${Date.now()}`;
    const { storedAt, storedBy, originalDeployId, ...cleanDeploy } = cloneData(item);
    cleanDeploy.id = restoredId;

    ctx.indicateSaving('Restoring Item...');
    try {
      const batch = writeBatch(db);
      batch.set(docRef('finished', restoredId), cleanDeploy);
      batch.delete(docRef('stored_deploy_items', storedId));
      await batch.commit();
      await ctx.recordActivity('RESTORE', item.jiraKey || item.sprint, item.name, 'mengembalikan item dari Stored Archive ke Deploy Items');
      ctx.indicateSaved();
      ctx.showToast(`"${item.name}" dikembalikan ke Deploy Items`);
    } catch (e) {
      console.error('restoreStoredItem error:', e);
      ctx.indicateSaveError(e);
    }
  };

  window.exportStoredItemsCSV = function() {
    const headers = ['No', 'Feature / Backlog Item', 'Sprint', 'Release Version', 'JIRA Key', 'Deployment Date', 'Pentest Status', 'Stored By', 'Stored At'];
    const rows = ctx.storedDeployItems.map((i, idx) => [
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
    ctx.showToast('Exported axisnet_stored_deploy_archive.csv');
  };

  window.openFinishedModal = function(id) {
    if (!ctx.canEditDeployItems()) {
      ctx.showToast('Hanya Admin & AO yang dapat menambah atau mengedit Deploy Items.');
      return;
    }
    const modal = document.getElementById('finishedModal');
    const title = document.getElementById('finishedModalTitle');
    if (id) {
      const item = ctx.deployItems.find(f => f.id === id);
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
      document.getElementById('ff-sprint').value = ctx.getActiveSprintObj().name || 'Sprint 119';
      document.getElementById('ff-release').value = ctx.getDefaultNextReleaseVersion();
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
    if (!ctx.canEditDeployItems() || !db) return;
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

    ctx.indicateSaving('Saving Deploy Item...');
    try {
      if (id) {
        await setDoc(docRef('finished', id), { ...payload, updatedAt: Date.now() }, { merge: true });
        await ctx.recordActivity('UPDATE', payload.jiraKey || payload.sprint, payload.name, 'mengedit detail Deploy Item');
        ctx.showToast('Deploy item updated');
      } else {
        const newId = 'f_' + Date.now();
        await setDoc(docRef('finished', newId), { id: newId, order: getNextOrder(ctx.deployItems), ...payload, updatedAt: Date.now() });
        await ctx.recordActivity('CREATE', payload.jiraKey || payload.sprint, payload.name, 'menambahkan Deploy Item baru');
        ctx.showToast('New deploy item added');
      }
      ctx.indicateSaved();
      window.closeFinishedModal();
    } catch (err) {
      console.error('saveFinishedModal error:', err);
      ctx.indicateSaveError(err);
    }
  };
}
