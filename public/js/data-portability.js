import { db, docRef } from './firebase.js';
import {
  cloneData,
  escapeHtml,
  escapeAttr,
  formatLocalIsoDate,
  getNextOrder,
  parseCsvText,
  mapCsvRowsToBacklogItems,
  parseWorkspaceBackupJson,
  extractJiraDisplayKey
} from './utils.js';
import { DEV_OPTIONS, UI_DESIGNER_OPTIONS, applyRosterSettings } from './roster.js';

let parsedBackupPreview = null;
let parsedCsvPreview = null;

export function buildWorkspaceBackupObject(ctx) {
  return {
    schemaVersion: 1,
    app: 'axisnet-sprint-dashboard',
    exportedAt: Date.now(),
    exportedAtIso: new Date().toISOString(),
    data: {
      backlog: cloneData(ctx.backlogItems || []),
      finished: cloneData(ctx.deployItems || []),
      stored_deploy_items: cloneData(ctx.storedDeployItems || []),
      release_items: cloneData(ctx.releaseItems || []),
      release_versions: cloneData(ctx.releaseVersions || []),
      sprints: cloneData(ctx.sprintSchedules || []),
      settings: {
        workspace: cloneData(ctx.workspaceSettings || {}),
        roster: {
          androDev: [...DEV_OPTIONS.androDev.choices],
          iosDev: [...DEV_OPTIONS.iosDev.choices],
          beDev: [...DEV_OPTIONS.beDev.choices],
          qaDev: [...DEV_OPTIONS.qaDev.choices],
          uiDesigners: [...UI_DESIGNER_OPTIONS],
          updatedAt: Date.now()
        },
        branding: {
          ...(window.getUiStudioSnapshot?.() || {}),
          ...(window.getBrandDoodleSnapshot?.() || {}),
          updatedAt: Date.now()
        }
      }
    }
  };
}

function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function readTextFromFile(file) {
  if (!file) return '';
  if (typeof file.text === 'function') return await file.text();
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsText(file);
    });
  }
  throw new Error('Browser tidak mendukung pembacaan file.');
}

function updateBackupPreviewUI(ctx) {
  const box = document.getElementById('backupJsonSummaryBox');
  const btn = document.getElementById('executeBackupRestoreBtn');
  if (box) {
    if (!parsedBackupPreview) {
      box.classList.add('hidden');
      box.innerHTML = '';
    } else {
      const d = parsedBackupPreview.data;
      box.classList.remove('hidden');
      box.innerHTML = `
        <div class="font-bold text-slate-900 dark:text-white mb-1">Siap di-restore (${parsedBackupPreview.exportedAtIso ? escapeHtml(parsedBackupPreview.exportedAtIso.slice(0, 10)) : 'Backup v1'})</div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs text-slate-700 dark:text-slate-200 font-mono">
          <span>Backlog: <strong>${d.backlog.length}</strong></span>
          <span>Deploy: <strong>${d.finished.length}</strong></span>
          <span>Stored: <strong>${d.stored_deploy_items.length}</strong></span>
          <span>Release: <strong>${d.release_items.length}</strong></span>
          <span>Versions: <strong>${d.release_versions.length}</strong></span>
          <span>Sprints: <strong>${d.sprints.length}</strong></span>
        </div>`;
    }
  }
  if (btn) btn.disabled = !parsedBackupPreview;
  ctx?.safeCreateIcons?.();
}

function updateCsvPreviewUI(ctx) {
  const summaryEl = document.getElementById('importCsvSummary');
  const tbody = document.getElementById('importCsvPreviewBody');
  const btn = document.getElementById('executeImportCsvBtn');
  if (!parsedCsvPreview) {
    if (summaryEl) summaryEl.classList.add('hidden');
    if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="px-3 py-6 text-center text-xs text-slate-400">Pilih file CSV dari JIRA atau export AXISNET untuk melihat preview.</td></tr>`;
    if (btn) btn.disabled = true;
    return;
  }

  const { items, skippedDuplicates, invalidRows } = parsedCsvPreview;
  if (summaryEl) {
    summaryEl.classList.remove('hidden');
    summaryEl.innerHTML = `
      <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">${items.length} Siap Import</span>
      <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">${skippedDuplicates.length} Duplikat Dilewati</span>
      <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">${invalidRows.length} Baris Kosong/Invalid</span>`;
  }
  if (tbody) {
    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-3 py-6 text-center text-xs text-slate-400">Tidak ada baris valid untuk di-import.</td></tr>`;
    } else {
      tbody.innerHTML = items.slice(0, 8).map(item => `
        <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
          <td class="px-3 py-2 font-mono font-bold text-axis-700 dark:text-axis-300 whitespace-nowrap" title="${escapeAttr(item.jiraKey || '')}">${escapeHtml(extractJiraDisplayKey(item.jiraKey) || '—')}</td>
          <td class="px-3 py-2 font-medium text-slate-900 dark:text-white max-w-[240px] truncate">${escapeHtml(item.name)}</td>
          <td class="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">${escapeHtml(item.category)}</td>
          <td class="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">${escapeHtml(item.sprint || '—')}</td>
          <td class="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">${escapeHtml(item.overallStatus)}</td>
        </tr>`).join('') + (items.length > 8
        ? `<tr><td colspan="5" class="px-3 py-2 text-center text-xs text-slate-500">+ ${items.length - 8} item lainnya akan ikut di-import...</td></tr>`
        : '');
    }
  }
  if (btn) btn.disabled = items.length === 0;
  ctx?.safeCreateIcons?.();
}

export function initDataPortabilityModule(ctx) {
  // ---------------- JSON BACKUP & RESTORE (ADMIN ONLY) ----------------
  window.openWorkspaceBackupModal = function() {
    if (!ctx.isAdmin()) {
      ctx.showToast('Hanya Admin yang dapat melakukan Backup & Restore JSON.');
      return;
    }
    const pp = document.getElementById('profilePopover');
    if (pp) pp.classList.add('hidden');
    parsedBackupPreview = null;
    const inp = document.getElementById('backupJsonFileInput');
    if (inp) inp.value = '';
    const rep = document.getElementById('backupReplaceModeCheck');
    if (rep) rep.checked = false;
    const counts = document.getElementById('backupLiveCounts');
    if (counts) {
      counts.textContent = `${ctx.backlogItems.length} Backlog • ${ctx.deployItems.length} Deploy • ${ctx.releaseItems.length} Release • ${ctx.sprintSchedules.length} Sprints`;
    }
    updateBackupPreviewUI(ctx);
    const modal = document.getElementById('workspaceBackupModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    ctx.safeCreateIcons();
  };

  window.closeWorkspaceBackupModal = function() {
    const modal = document.getElementById('workspaceBackupModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.exportWorkspaceBackupJSON = function() {
    if (!ctx.isAdmin()) {
      ctx.showToast('Hanya Admin yang dapat mengexport Backup JSON.');
      return;
    }
    const payload = buildWorkspaceBackupObject(ctx);
    const filename = `axisnet_workspace_backup_${formatLocalIsoDate()}.json`;
    triggerFileDownload(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;');
    ctx.showToast(`Backup ${filename} berhasil diunduh`);
  };

  window.handleBackupJsonFileSelect = async function(evt, rawTextOverride = null) {
    if (!ctx.isAdmin()) return;
    try {
      const text = rawTextOverride !== null ? String(rawTextOverride) : await readTextFromFile(evt?.target?.files?.[0]);
      if (!text) return;
      const actorFallback = ctx.currentUserProfile?.displayName || ctx.currentUserProfile?.email || 'Admin';
      parsedBackupPreview = parseWorkspaceBackupJson(text, actorFallback);
      updateBackupPreviewUI(ctx);
    } catch (err) {
      parsedBackupPreview = null;
      updateBackupPreviewUI(ctx);
      ctx.showToast(err?.message || 'File backup JSON tidak valid.');
    }
  };

  async function runWorkspaceRestore(replaceMode) {
    if (!ctx.isAdmin() || !db || !parsedBackupPreview) return;
    const d = parsedBackupPreview.data;
    ctx.indicateSaving('Restoring Workspace JSON...');
    try {
      ctx.clearPendingNotesAndTimers?.();

      const ops = [];
      const addSyncOps = (colName, currentList, nextList) => {
        if (replaceMode) {
          const incomingIds = new Set(nextList.map(i => i.id));
          for (const oldItem of currentList) {
            if (!incomingIds.has(oldItem.id)) {
              ops.push({ type: 'delete', ref: docRef(colName, oldItem.id) });
            }
          }
        }
        for (const nextItem of nextList) {
          ops.push({ type: 'set', ref: docRef(colName, nextItem.id), data: nextItem });
        }
      };

      addSyncOps('backlog', ctx.backlogItems, d.backlog);
      addSyncOps('finished', ctx.deployItems, d.finished);
      addSyncOps('stored_deploy_items', ctx.storedDeployItems, d.stored_deploy_items);
      addSyncOps('release_items', ctx.releaseItems, d.release_items);
      addSyncOps('release_versions', ctx.releaseVersions, d.release_versions);
      addSyncOps('sprints', ctx.sprintSchedules, d.sprints);

      if (d.settings?.workspace) {
        ops.push({ type: 'set', ref: docRef('settings', 'workspace'), data: d.settings.workspace });
      }
      if (d.settings?.roster) {
        ops.push({ type: 'set', ref: docRef('settings', 'roster'), data: d.settings.roster });
      }
      if (d.settings?.branding) {
        ops.push({ type: 'set', ref: docRef('settings', 'branding'), data: d.settings.branding });
      }
      ops.push({ type: 'set', ref: docRef('settings', 'seed_meta'), data: { initialized: true, seededAt: Date.now() } });

      await ctx.commitBatchedOps(ops, 450);

      if (d.settings?.roster) applyRosterSettings(d.settings.roster);
      if (d.settings?.branding) {
        window.applyGlobalUiStudioConfig?.(d.settings.branding);
        window.applyGlobalBrandDoodleConfig?.(d.settings.branding);
      }

      const summary = `${d.backlog.length} backlog, ${d.finished.length} deploy, ${d.release_items.length} release (${replaceMode ? 'Replace' : 'Merge'})`;
      await ctx.recordActivity?.('RESTORE', 'BACKUP', 'Workspace JSON Restore', `melakukan restore JSON: ${summary}`);
      ctx.indicateSaved();
      ctx.showToast(`Restore berhasil: ${summary}`);
      parsedBackupPreview = null;
      window.closeWorkspaceBackupModal();
    } catch (err) {
      console.error('executeWorkspaceBackupRestore error:', err);
      ctx.indicateSaveError(err);
    }
  }

  window.executeWorkspaceBackupRestore = async function(skipConfirm = false) {
    if (!ctx.isAdmin() || !parsedBackupPreview) return;
    const replaceMode = Boolean(document.getElementById('backupReplaceModeCheck')?.checked);
    if (replaceMode && !skipConfirm && typeof ctx.openConfirmModal === 'function') {
      ctx.openConfirmModal(
        'Konfirmasi Replace Workspace',
        'Mode Replace akan menghapus data Sprint Backlog, Deploy, Release, dan Sprint saat ini yang tidak ada dalam file backup, lalu menggantinya dengan isi JSON. Lanjutkan?',
        'Ya, Replace Workspace',
        () => runWorkspaceRestore(true)
      );
      return;
    }
    await runWorkspaceRestore(replaceMode);
  };

  // ---------------- BULK CSV / JIRA IMPORT (ADMIN / AO) ----------------
  let lastRawCsvText = '';

  function recomputeCsvPreview() {
    if (!lastRawCsvText) {
      parsedCsvPreview = null;
      updateCsvPreviewUI(ctx);
      return;
    }
    const rows = parseCsvText(lastRawCsvText);
    const defaultSprint = document.getElementById('importCsvSprintSelect')?.value || ctx.getActiveSprintObj()?.name || '';
    const defaultRelease = document.getElementById('importCsvReleaseSelect')?.value || ctx.getDefaultNextReleaseVersion?.() || '';
    const skipCheckEl = document.getElementById('importCsvSkipDuplicates');
    const skipDuplicates = skipCheckEl ? Boolean(skipCheckEl.checked) : true;
    parsedCsvPreview = mapCsvRowsToBacklogItems(rows, {
      defaultSprint,
      defaultRelease,
      existingItems: ctx.backlogItems,
      skipDuplicates,
      startOrder: getNextOrder(ctx.backlogItems)
    });
    updateCsvPreviewUI(ctx);
  }

  window.openImportCsvModal = function() {
    if (!ctx.canEditAllTabs()) {
      ctx.showToast('Hanya Admin & AO yang dapat melakukan import CSV.');
      return;
    }
    lastRawCsvText = '';
    parsedCsvPreview = null;
    const fileInp = document.getElementById('importCsvFileInput');
    if (fileInp) fileInp.value = '';
    const skipEl = document.getElementById('importCsvSkipDuplicates');
    if (skipEl) skipEl.checked = true;

    const sprintSel = document.getElementById('importCsvSprintSelect');
    if (sprintSel) {
      const sprints = ctx.sprintSchedules.length > 0 ? ctx.sprintSchedules : [];
      const activeName = ctx.getActiveSprintObj()?.name || 'Sprint 119';
      const opts = [...new Set([activeName, ...sprints.map(s => s.name).filter(Boolean)])];
      sprintSel.innerHTML = opts.map(s => `<option value="${escapeAttr(s)}">${escapeHtml(s)}</option>`).join('');
      sprintSel.value = activeName;
    }
    const relSel = document.getElementById('importCsvReleaseSelect');
    if (relSel) {
      const rels = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : [];
      const defVer = ctx.getDefaultNextReleaseVersion?.() || 'v.11.4';
      const opts = [...new Set([defVer, ...rels.map(r => r.version).filter(Boolean)])];
      relSel.innerHTML = opts.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
      relSel.value = defVer;
    }

    updateCsvPreviewUI(ctx);
    const modal = document.getElementById('importCsvModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    ctx.safeCreateIcons();
  };

  window.closeImportCsvModal = function() {
    const modal = document.getElementById('importCsvModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  window.handleImportCsvFileSelect = async function(evt, rawTextOverride = null) {
    if (!ctx.canEditAllTabs()) return;
    try {
      const text = rawTextOverride !== null ? String(rawTextOverride) : await readTextFromFile(evt?.target?.files?.[0]);
      lastRawCsvText = text || '';
      recomputeCsvPreview();
    } catch (err) {
      parsedCsvPreview = null;
      updateCsvPreviewUI(ctx);
      ctx.showToast(err?.message || 'Gagal membaca file CSV.');
    }
  };

  window.renderImportCsvPreview = function() {
    recomputeCsvPreview();
  };

  window.downloadBacklogCsvTemplate = function() {
    const headers = ['Feature / Backlog Item', 'JIRA Key', 'Category', 'Sprint', 'Release', 'UI Designer', 'Figma Status', 'Figma URL', 'Andro Pts', 'Andro Dev', 'iOS Pts', 'iOS Dev', 'BE Pts', 'BE Dev', 'QA Pts', 'QA Dev', 'Overall Status', 'Notes'];
    const sample = ['[Sample] New Paket Promo Banner', 'NSA-55001', 'New Feature', ctx.getActiveSprintObj()?.name || 'Sprint 119', ctx.getDefaultNextReleaseVersion?.() || 'v.11.4', 'Bimbim', 'Need', 'https://www.figma.com/design/example', '5', 'Ilham', '5', 'Endang', '3', 'Hari', '3', 'Dewi', 'To Do', 'Catatan standup awal'];
    const csv = '\uFEFF' + [headers, sample].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    triggerFileDownload('axisnet_backlog_import_template.csv', csv, 'text/csv;charset=utf-8;');
    ctx.showToast('Template CSV berhasil diunduh.');
  };

  window.executeImportCsv = async function() {
    if (!ctx.canEditAllTabs() || !db || !parsedCsvPreview || parsedCsvPreview.items.length === 0) return;
    const itemsToInsert = parsedCsvPreview.items;
    ctx.indicateSaving(`Importing ${itemsToInsert.length} Backlog Items...`);
    try {
      const ops = itemsToInsert.map(item => ({
        type: 'set',
        ref: docRef('backlog', item.id),
        data: item
      }));
      await ctx.commitBatchedOps(ops, 450);
      await ctx.recordActivity?.('CREATE', 'CSV_IMPORT', 'Bulk Import CSV/JIRA', `mengimport ${itemsToInsert.length} backlog items dari CSV`);
      ctx.indicateSaved();
      ctx.showToast(`${itemsToInsert.length} item berhasil di-import ke Sprint Backlog!`);
      parsedCsvPreview = null;
      lastRawCsvText = '';
      window.closeImportCsvModal();
    } catch (err) {
      console.error('executeImportCsv error:', err);
      ctx.indicateSaveError(err);
    }
  };
}
