import { INITIAL_RELEASE_VERSIONS } from './seed-data.js';
import {
  escapeHtml,
  escapeAttr,
  isBlockerItem,
  getInitials,
  formatDateShort,
  formatSprintDateIndo,
  extractJiraDisplayKey,
  normalizeJiraUrlInput
} from './utils.js';
import { DEV_OPTIONS } from './roster.js';

let categoryChartInstance = null;
let statusChartInstance = null;

export function destroyDashboardCharts() {
  if (categoryChartInstance) {
    categoryChartInstance.destroy();
    categoryChartInstance = null;
  }
  if (statusChartInstance) {
    statusChartInstance.destroy();
    statusChartInstance = null;
  }
}

export function getItemTotalPts(item) {
  return (Number(item.androPts) || 0) + (Number(item.iosPts) || 0) + (Number(item.bePts) || 0) + (Number(item.qaPts) || 0);
}

export function hasAssignedDevelopers(item) {
  return (Array.isArray(item.androDev) && item.androDev.length > 0) ||
    (Array.isArray(item.iosDev) && item.iosDev.length > 0) ||
    (Array.isArray(item.beDev) && item.beDev.length > 0) ||
    (Array.isArray(item.qaDev) && item.qaDev.length > 0);
}

export function renderRecentActivity(ctx) {
  const list = document.getElementById('recentActivityList');
  const badge = document.getElementById('activityCountBadge');
  if (badge) badge.textContent = `${ctx.activityLogs.length} Log${ctx.activityLogs.length === 1 ? '' : 's'}`;
  if (!list) return;

  if (ctx.activityLogs.length === 0) {
    list.innerHTML = `<div class="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">Belum ada aktivitas perubahan tercatat. Setiap edit status, point, PIC, atau notes akan otomatis muncul di sini.</div>`;
    return;
  }

  const actionIcons = {
    UPDATE: { icon: 'pen-line', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400' },
    NOTES: { icon: 'message-square', cls: 'bg-axis-50 text-axis-700 dark:bg-axis-950/60 dark:text-axis-300' },
    DEPLOY: { icon: 'rocket', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' },
    STORE: { icon: 'archive', cls: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400' },
    RESTORE: { icon: 'undo-2', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400' },
    CARRY_OVER: { icon: 'forward', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
    CREATE: { icon: 'circle-plus', cls: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400' }
  };

  list.innerHTML = ctx.activityLogs.slice(0, 30).map(log => {
    const meta = actionIcons[log.action] || actionIcons.UPDATE;
    return `
      <div class="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
        <div class="flex items-start gap-3 min-w-0">
          <div class="w-7 h-7 rounded-xl ${meta.cls} flex items-center justify-center shrink-0 mt-0.5">
            <i data-lucide="${meta.icon}" class="w-3.5 h-3.5"></i>
          </div>
          <div class="min-w-0 text-xs">
            <p class="text-slate-700 dark:text-slate-200 leading-snug">
              <span class="font-bold text-slate-900 dark:text-white">${escapeHtml(log.actorName || log.actorEmail)}</span>
              <span class="text-slate-600 dark:text-slate-400"> ${escapeHtml(log.detail)}</span>
              ${log.targetName ? ` pada <strong class="text-slate-800 dark:text-slate-100">${escapeHtml(log.targetName)}</strong>` : ''}
              ${log.targetKey ? ` ${normalizeJiraUrlInput(log.targetKey) ? ctx.renderJiraLink(log.targetKey) : `<span class="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-axis-50 dark:bg-axis-950/60 text-axis-700 dark:text-axis-300" title="${escapeAttr(log.targetKey)}">${escapeHtml(extractJiraDisplayKey(log.targetKey) || log.targetKey)}</span>`}` : ''}
            </p>
          </div>
        </div>
        <span class="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">${formatDateShort(log.timestamp)}</span>
      </div>`;
  }).join('');
  ctx.safeCreateIcons();
}

export function renderReleaseReadiness(items, ctx) {
  const versionsList = ctx.releaseVersions.length > 0 ? ctx.releaseVersions : INITIAL_RELEASE_VERSIONS;
  const versionStages = versionsList.map(rv => {
    const dateOrMonth = rv.releaseDate ? formatSprintDateIndo(rv.releaseDate) : rv.targetMonth;
    return {
      label: `Release ${rv.version}${dateOrMonth ? ` (${dateOrMonth})` : ''}`,
      filter: i => i.release === rv.version,
      queuedFeCount: ctx.releaseItems.filter(r => r.releaseVersion === rv.version).length
    };
  });

  const workflowStages = [
    { label: 'Waiting Deployment', filter: i => i.deploymentStatus === 'Waiting' },
    { label: 'Regression Release', filter: i => i.deploymentStatus === 'Regression Release' },
    { label: 'Production Live', filter: i => i.deploymentStatus === 'Done' }
  ];

  const tbody = document.getElementById('releaseReadinessBody');
  if (!tbody) return;

  const calcRow = (label, subset, isBold = false, queuedFe = 0) => {
    const total = subset.length;
    const pentestCleared = subset.filter(i => i.pentestStatus === 'Done' || i.pentestStatus === 'No Need').length;
    const deployCleared = subset.filter(i => i.deploymentStatus === 'Done').length;
    const readiness = total > 0 ? ((pentestCleared + deployCleared) / (total * 2)) * 100 : 0;
    return `
      <tr class="${isBold ? 'bg-slate-50/90 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-slate-700' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'}">
        <td class="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
          <div>${escapeHtml(label)}</div>
          ${queuedFe > 0 ? `<div class="text-xs font-medium text-axis-700 dark:text-axis-300">${queuedFe} FE items di Release Queue</div>` : ''}
        </td>
        <td class="px-3 py-3 text-center font-mono font-bold">${total}</td>
        <td class="px-3 py-3 text-center font-mono text-emerald-700 dark:text-emerald-400 font-semibold">${pentestCleared}/${total}</td>
        <td class="px-3 py-3 text-center font-mono text-sky-700 dark:text-sky-400 font-semibold">${deployCleared}/${total}</td>
        <td class="px-4 py-3">
          <div class="flex items-center gap-2">
            <div class="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div class="h-full rounded-full bg-emerald-500" style="width: ${Math.min(100, readiness)}%"></div>
            </div>
            <span class="text-[11px] font-bold w-10 text-right">${readiness.toFixed(0)}%</span>
          </div>
        </td>
      </tr>`;
  };

  tbody.innerHTML =
    versionStages.map(s => calcRow(s.label, items.filter(s.filter), false, s.queuedFeCount)).join('') +
    `<tr><td colspan="7" class="px-4 py-1.5 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-y border-slate-100 dark:border-slate-800">Status Pipeline Deploy (Summary Terpisah)</td></tr>` +
    workflowStages.map(s => calcRow(s.label, items.filter(s.filter))).join('') +
    calcRow('TOTAL DEPLOY ITEMS', items, true);
}

function renderIndividualWorkload(items, finishedItems = [], ctx) {
  const grid = document.getElementById('individualWorkloadGrid');
  if (!grid) return;

  document.querySelectorAll('.wdisc-btn').forEach(btn => {
    const isSel = btn.getAttribute('data-wdisc') === ctx.workloadDisciplineFilter;
    btn.className = isSel
      ? 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-axis-600 text-white cursor-pointer transition'
      : 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer transition';
  });

  const roster = [
    ...DEV_OPTIONS.androDev.choices.map(name => ({ name, disc: 'Android', devKey: 'androDev', ptsKey: 'androPts', statusKey: 'androStatus', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' })),
    ...DEV_OPTIONS.iosDev.choices.map(name => ({ name, disc: 'iOS', devKey: 'iosDev', ptsKey: 'iosPts', statusKey: 'iosStatus', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' })),
    ...DEV_OPTIONS.beDev.choices.map(name => ({ name, disc: 'BE', devKey: 'beDev', ptsKey: 'bePts', statusKey: 'beStatus', badge: 'bg-axis-50 text-axis-700 dark:bg-axis-950/60 dark:text-axis-300' })),
    ...DEV_OPTIONS.qaDev.choices.map(name => ({ name, disc: 'QA', devKey: 'qaDev', ptsKey: 'qaPts', statusKey: 'qaStatus', badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' }))
  ].filter(p => ctx.workloadDisciplineFilter === 'ALL' || p.disc === ctx.workloadDisciplineFilter);

  const stats = roster.map(person => {
    let totalTasks = 0, activeTasks = 0, doneTasks = 0, totalPts = 0;
    items.forEach(item => {
      const assigned = Array.isArray(item[person.devKey]) && item[person.devKey].includes(person.name);
      if (assigned) {
        totalTasks++;
        totalPts += Number(item[person.ptsKey]) || 0;
        const st = item[person.statusKey] || item.overallStatus;
        if (st === 'Done') doneTasks++;
        else activeTasks++;
      }
    });
    finishedItems.forEach(fin => {
      const src = fin.fromBacklog;
      if (!src) return;
      const assigned = Array.isArray(src[person.devKey]) && src[person.devKey].includes(person.name);
      if (assigned) {
        totalTasks++;
        doneTasks++;
        totalPts += Number(src[person.ptsKey]) || 0;
      }
    });
    return { ...person, totalTasks, activeTasks, doneTasks, totalPts };
  }).sort((a, b) => (b.activeTasks - a.activeTasks) || (b.totalPts - a.totalPts));

  const maxTasks = Math.max(1, ...stats.map(s => s.totalTasks));

  grid.innerHTML = stats.map(s => {
    const pct = Math.round((s.totalTasks / maxTasks) * 100);
    const isHighLoad = s.activeTasks >= 4;
    return `
      <button type="button" data-pic-card="${escapeAttr(s.name)}" aria-label="Filter Sprint Backlog berdasarkan PIC ${escapeAttr(s.name)}" class="w-full text-left p-3.5 rounded-xl border ${isHighLoad ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20' : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40'} hover:border-axis-500 dark:hover:border-axis-400 cursor-pointer transition space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-axis-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">${getInitials(s.name)}</span>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(s.name)}</div>
              <span class="inline-block px-1.5 py-0.5 rounded text-[11px] font-bold ${s.badge}">${s.disc}</span>
            </div>
          </div>
          ${isHighLoad ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 shrink-0">High Load</span>' : ''}
        </div>
        <div class="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 pt-1">
          <span>Aktif: <strong class="font-mono text-sky-700 dark:text-sky-400">${s.activeTasks}</strong> • Done: <strong class="font-mono text-emerald-700 dark:text-emerald-400">${s.doneTasks}</strong></span>
          <span class="font-mono font-extrabold text-slate-800 dark:text-slate-100">${s.totalPts} pts</span>
        </div>
        <div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div class="h-full rounded-full ${isHighLoad ? 'bg-amber-600' : 'bg-axis-600'}" style="width: ${pct}%"></div>
        </div>
      </button>`;
  }).join('');
}

function renderCategoryBreakdown(items) {
  const categories = [
    { name: 'New Feature', focus: 'FE & BE Core', color: '#6d28d9' },
    { name: 'Improvement', focus: 'Mobile UX / SDK', color: '#0284c7' },
    { name: 'Tech Debt', focus: 'Architecture & Security', color: '#d97706' },
    { name: 'Bugfix', focus: 'Stability / QA', color: '#be123c' },
    { name: 'Uncategorized', focus: 'Needs Triage', color: '#64748b' }
  ];
  const totalItems = items.length;
  const rows = categories.map(c => {
    const matched = items.filter(i => (i.category || 'Uncategorized') === c.name);
    const pts = matched.reduce((acc, i) => acc + getItemTotalPts(i), 0);
    const share = totalItems > 0 ? (matched.length / totalItems) * 100 : 0;
    return { ...c, count: matched.length, pts, share };
  });

  const tbody = document.getElementById('categoryTableBody');
  if (tbody) {
    tbody.innerHTML = rows.map(r => `
      <tr data-drill-category="${escapeAttr(r.name)}" tabindex="0" role="button" aria-label="Filter Sprint Backlog berdasarkan kategori ${escapeAttr(r.name)}" class="hover:bg-axis-50/60 dark:hover:bg-axis-950/30 cursor-pointer transition-colors" title="Klik untuk filter ${escapeAttr(r.name)}">
        <td class="py-2 pr-2 font-semibold flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.color}"></span>
          <span>${r.name}</span>
        </td>
        <td class="py-2 px-2 text-right font-mono font-bold">${r.count}</td>
        <td class="py-2 px-2 text-right font-mono text-slate-600 dark:text-slate-400">${r.share.toFixed(1)}%</td>
        <td class="py-2 px-2 text-right font-mono font-semibold">${r.pts}</td>
        <td class="py-2 pl-2 text-slate-600 dark:text-slate-400 truncate max-w-[120px]">${r.focus}</td>
      </tr>`).join('');
  }

  const ctxChart = document.getElementById('categoryChart');
  if (ctxChart && typeof Chart !== 'undefined') {
    if (categoryChartInstance) categoryChartInstance.destroy();
    categoryChartInstance = new Chart(ctxChart, {
      type: 'doughnut',
      data: {
        labels: rows.map(r => r.name),
        datasets: [{ data: rows.map(r => r.count), backgroundColor: rows.map(r => r.color), borderWidth: 0, hoverOffset: 6 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        onClick: (_, elements) => {
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            if (rows[idx]) window.drillDownCategory(rows[idx].name);
          }
        },
        plugins: { legend: { display: false } }
      }
    });
  }
}

function renderStatusBreakdown(items, finishedItems = []) {
  const statuses = [
    { name: 'Done', phase: '✅ Completed', color: '#059669' },
    { name: 'In Progress', phase: '🚀 Active Dev', color: '#0284c7' },
    { name: 'To Do', phase: '⏳ In Backlog', color: '#64748b' },
    { name: 'Hold', phase: '🛑 Needs PM Action', color: '#be123c' }
  ];
  const totalItems = items.length + finishedItems.length;
  const rows = statuses.map(s => {
    const matched = items.filter(i => (i.overallStatus || 'To Do') === s.name);
    let count = matched.length;
    let pts = matched.reduce((acc, i) => acc + getItemTotalPts(i), 0);
    if (s.name === 'Done') {
      count += finishedItems.length;
      pts += finishedItems.reduce((acc, f) => acc + (f.fromBacklog ? getItemTotalPts(f.fromBacklog) : 0), 0);
    }
    const share = totalItems > 0 ? (count / totalItems) * 100 : 0;
    return { ...s, count, pts, share };
  });

  const tbody = document.getElementById('statusTableBody');
  if (tbody) {
    tbody.innerHTML = rows.map(r => `
      <tr data-drill-status="${escapeAttr(r.name)}" tabindex="0" role="button" aria-label="Filter Sprint Backlog berdasarkan status ${escapeAttr(r.name)}" class="hover:bg-axis-50/60 dark:hover:bg-axis-950/30 cursor-pointer transition-colors" title="Klik untuk filter ${escapeAttr(r.name)}">
        <td class="py-2 pr-2 font-semibold flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.color}"></span>
          <span>${r.name}</span>
        </td>
        <td class="py-2 px-2 text-right font-mono font-bold">${r.count}</td>
        <td class="py-2 px-2 text-right font-mono text-slate-600 dark:text-slate-400">${r.share.toFixed(1)}%</td>
        <td class="py-2 px-2 text-right font-mono font-semibold">${r.pts}</td>
        <td class="py-2 pl-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">${r.phase}</td>
      </tr>`).join('');
  }

  const ctxChart = document.getElementById('statusChart');
  if (ctxChart && typeof Chart !== 'undefined') {
    if (statusChartInstance) statusChartInstance.destroy();
    const isDarkTheme = document.documentElement.classList.contains('dark');
    const tickColor = isDarkTheme ? '#cbd5e1' : '#334155';
    const gridColor = isDarkTheme ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';
    statusChartInstance = new Chart(ctxChart, {
      type: 'bar',
      data: {
        labels: rows.map(r => r.name),
        datasets: [{ data: rows.map(r => r.count), backgroundColor: rows.map(r => r.color), borderRadius: 6, barThickness: 20 }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            if (rows[idx]) window.drillDownStatus(rows[idx].name);
          }
        },
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { stepSize: 2, color: tickColor, font: { size: 11 } }, grid: { color: gridColor } },
          y: { ticks: { color: tickColor, font: { size: 11, weight: '600' } }, grid: { display: false } }
        }
      }
    });
  }
}

function renderBlockersWatchlist(blockers, ctx) {
  const badge = document.getElementById('watchlistCountBadge');
  const tbody = document.getElementById('watchlistTableBody');
  if (badge) badge.textContent = `${blockers.length} Item${blockers.length === 1 ? '' : 's'}`;
  if (!tbody) return;

  if (blockers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-5 py-8 text-center text-slate-500 dark:text-slate-400">🎉 No active blockers or Hold items in current scope!</td></tr>`;
    return;
  }

  tbody.innerHTML = blockers.map(item => {
    const isHold = item.overallStatus === 'Hold';
    const urgency = isHold
      ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">🛑 PM Action</span>'
      : '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">⚠️ Blocker</span>';
    return `
      <tr data-jump-backlog="${escapeAttr(item.id)}" tabindex="0" role="button" aria-label="Buka item blocker ${escapeAttr(item.name)} di Sprint Backlog" class="hover:bg-axis-50/60 dark:hover:bg-axis-950/30 cursor-pointer transition-colors">
        <td class="px-4 py-3 whitespace-nowrap">${ctx.renderJiraLink(item.jiraKey)}</td>
        <td class="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100 max-w-[200px] truncate" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</td>
        <td class="px-3 py-3 whitespace-nowrap text-slate-500">${escapeHtml(item.sprint || '—')}</td>
        <td class="px-3 py-3 whitespace-nowrap">${ctx.renderStatusBadge(item.overallStatus)}</td>
        <td class="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[220px] truncate" title="${escapeHtml(item.notes || '')}">${escapeHtml(item.notes || '—')}</td>
        <td class="px-4 py-3 whitespace-nowrap">${urgency}</td>
      </tr>`;
  }).join('');
}

export function renderDashboard(ctx) {
  const filteredBacklog = ctx.getFilteredBacklog();
  const filteredFinished = ctx.getFilteredFinished();
  const scopeBadge = document.getElementById('disciplineScopeBadge');
  if (scopeBadge) {
    scopeBadge.textContent = `Scope: ${ctx.globalSprint === 'ALL' ? 'All Sprints' : ctx.globalSprint} • ${ctx.globalRelease === 'ALL' ? 'All Versions' : ctx.globalRelease}`;
  }

  const disciplines = [
    { key: 'andro', name: 'Frontend Android', pics: DEV_OPTIONS.androDev.choices.join(', '), ptsKey: 'androPts', devKey: 'androDev', statusKey: 'androStatus', icon: 'smartphone', color: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'ios', name: 'Frontend iOS', pics: DEV_OPTIONS.iosDev.choices.join(', '), ptsKey: 'iosPts', devKey: 'iosDev', statusKey: 'iosStatus', icon: 'tablet-smartphone', color: 'text-blue-600 dark:text-blue-400' },
    { key: 'be', name: 'Backend (BE)', pics: DEV_OPTIONS.beDev.choices.join(', '), ptsKey: 'bePts', devKey: 'beDev', statusKey: 'beStatus', icon: 'server', color: 'text-axis-600 dark:text-axis-400' },
    { key: 'qa', name: 'QA Engineering', pics: DEV_OPTIONS.qaDev.choices.join(', '), ptsKey: 'qaPts', devKey: 'qaDev', statusKey: 'qaStatus', icon: 'shield-check', color: 'text-amber-600 dark:text-amber-400' }
  ];

  let totalCommitted = 0, totalCompleted = 0, totalInProgress = 0, totalToDo = 0;

  const disciplineStats = disciplines.map(d => {
    let committed = 0, completed = 0, inProgress = 0, toDo = 0, activeCount = 0;
    filteredBacklog.forEach(item => {
      const pts = Number(item[d.ptsKey]) || 0;
      const status = item[d.statusKey] || 'N/A';
      const devs = item[d.devKey] || [];
      if (status !== 'N/A' || devs.length > 0 || pts > 0) activeCount++;
      committed += pts;
      if (status === 'Done') completed += pts;
      else if (status === 'In Progress' || status === 'Selftest') inProgress += pts;
      else if (status === 'To Do' || status === 'Waiting') toDo += pts;
    });
    filteredFinished.forEach(fin => {
      const src = fin.fromBacklog;
      if (!src) return;
      const pts = Number(src[d.ptsKey]) || 0;
      const status = src[d.statusKey] || 'N/A';
      const devs = src[d.devKey] || [];
      if (status !== 'N/A' || devs.length > 0 || pts > 0) activeCount++;
      committed += pts;
      completed += pts;
    });

    totalCommitted += committed;
    totalCompleted += completed;
    totalInProgress += inProgress;
    totalToDo += toDo;

    const rate = committed > 0 ? (completed / committed) * 100 : 0;
    let health = { label: '⚪ No Pts', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
    if (committed > 0) {
      if (rate >= 75) health = { label: '🟢 On Track', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
      else if (rate >= 40) health = { label: '🟡 In Progress', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' };
      else health = { label: '🔴 Attention', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
    }
    return { ...d, committed, completed, inProgress, toDo, rate, health, activeCount };
  });

  const overallRate = totalCommitted > 0 ? (totalCompleted / totalCommitted) * 100 : 0;
  const doneTasksCount = filteredFinished.length;
  const totalScopeTasks = filteredBacklog.length + doneTasksCount;
  const finishedWithBacklogCount = filteredFinished.filter(f => Boolean(f.fromBacklog)).length;
  const blockers = filteredBacklog.filter(isBlockerItem);
  const pendingDeploy = filteredFinished.filter(item => item.deploymentStatus !== 'Done').length;

  const kpis = [
    { drill: 'backlog', title: 'TOTAL BACKLOG ITEMS', value: filteredBacklog.length, rawNum: filteredBacklog.length, suffix: '', decimals: 0, sub: 'Klik untuk buka Sprint Backlog ↗', icon: 'layers', accent: 'text-axis-700 dark:text-axis-300', bg: 'bg-axis-50 dark:bg-axis-950/50' },
    { drill: 'points', title: 'TOTAL STORY POINTS', value: totalCommitted, rawNum: totalCommitted, suffix: '', decimals: 0, sub: 'FE, BE & QA Capacity', icon: 'zap', accent: 'text-sky-700 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/50' },
    { drill: 'completed', title: 'COMPLETED POINTS', value: totalCompleted, rawNum: totalCompleted, suffix: '', decimals: 0, sub: `${doneTasksCount} tasks selesai di Deploy`, icon: 'circle-check', accent: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/50' },
    { drill: 'rate', title: 'COMPLETION RATE', value: `${overallRate.toFixed(1)}%`, rawNum: Number(overallRate.toFixed(1)), suffix: '%', decimals: 1, sub: `${doneTasksCount} dari ${totalScopeTasks} total tasks selesai`, icon: 'trending-up', accent: 'text-indigo-700 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/50' },
    { drill: 'blockers', title: 'CRITICAL BLOCKERS', value: blockers.length, rawNum: blockers.length, suffix: '', decimals: 0, sub: 'Klik untuk filter Hold/Blocker ↗', icon: 'octagon-alert', accent: blockers.length > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300', bg: blockers.length > 0 ? 'bg-rose-50 dark:bg-rose-950/50' : 'bg-slate-100 dark:bg-slate-800' },
    { drill: 'pendingDeploy', title: 'PENDING DEPLOYMENT', value: pendingDeploy, rawNum: pendingDeploy, suffix: '', decimals: 0, sub: 'Klik untuk cek Deploy Items ↗', icon: 'rocket', accent: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/50' }
  ];

  const kpiContainer = document.getElementById('kpiCardsContainer');
  if (kpiContainer) {
    kpiContainer.innerHTML = kpis.map((k, idx) => `
      <button type="button" data-kpi-drill="${k.drill}" aria-label="${k.title}: ${k.value}. ${k.sub}" style="--kpi-idx:${idx}" class="kpi-card w-full text-left bg-white dark:bg-[#161d2e] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-sm hover:border-axis-500 dark:hover:border-axis-400 transition-colors cursor-pointer">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold tracking-wider uppercase text-slate-600 dark:text-slate-400">${k.title}</span>
          <div class="kpi-icon w-8 h-8 rounded-xl ${k.bg} ${k.accent} flex items-center justify-center shrink-0">
            <i data-lucide="${k.icon}" class="w-4 h-4"></i>
          </div>
        </div>
        <div class="kpi-value mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white" data-kpi-key="${k.drill}" data-kpi-value="${k.rawNum}" data-kpi-suffix="${k.suffix}" data-kpi-decimals="${k.decimals}">${k.value}</div>
        <div class="mt-1 text-xs text-slate-600 dark:text-slate-400">${k.sub}</div>
      </button>`).join('');
    window.animateKpiCounters?.(kpiContainer);
  }

  const discBody = document.getElementById('disciplineTableBody');
  if (discBody) {
    let totalHealth = { label: '⚪ No Pts', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
    if (totalCommitted > 0) {
      if (overallRate >= 75) totalHealth = { label: '🟢 Healthy', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' };
      else if (overallRate >= 40) totalHealth = { label: '🟡 In Progress', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' };
      else totalHealth = { label: '🔴 Attention', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
    }

    discBody.innerHTML = disciplineStats.map(d => `
      <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-5 py-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
          <div class="flex items-center gap-2">
            <i data-lucide="${d.icon}" class="w-4 h-4 ${d.color}"></i>
            <span>${d.name}</span>
          </div>
        </td>
        <td class="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">${escapeHtml(d.pics)}</td>
        <td class="px-4 py-3.5 text-center font-semibold text-slate-700 dark:text-slate-200">${d.activeCount}</td>
        <td class="px-4 py-3.5 text-right font-bold text-slate-900 dark:text-white">${d.committed}</td>
        <td class="px-4 py-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">${d.completed}</td>
        <td class="px-4 py-3.5">
          <div class="flex items-center gap-2.5">
            <div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full rounded-full bg-axis-600 dark:bg-axis-500 transition-all duration-300" style="width: ${Math.min(100, d.rate)}%"></div>
            </div>
            <span class="text-xs font-bold w-11 text-right text-slate-700 dark:text-slate-200">${d.rate.toFixed(1)}%</span>
          </div>
        </td>
        <td class="px-4 py-3.5 text-right font-medium text-blue-600 dark:text-blue-400">${d.inProgress}</td>
        <td class="px-4 py-3.5 text-right font-medium text-slate-500 dark:text-slate-400">${d.toDo}</td>
        <td class="px-5 py-3.5 text-center whitespace-nowrap">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${d.health.cls}">${d.health.label}</span>
        </td>
      </tr>`).join('') + `
      <tr class="bg-slate-50/90 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-slate-700">
        <td class="px-5 py-3.5 text-slate-900 dark:text-white">TOTAL SPRINT SUMMARY</td>
        <td class="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">All Disciplines</td>
        <td class="px-4 py-3.5 text-center">${filteredBacklog.length + finishedWithBacklogCount}</td>
        <td class="px-4 py-3.5 text-right text-slate-900 dark:text-white">${totalCommitted}</td>
        <td class="px-4 py-3.5 text-right text-emerald-600 dark:text-emerald-400">${totalCompleted}</td>
        <td class="px-4 py-3.5">
          <div class="flex items-center gap-2.5">
            <div class="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div class="h-full rounded-full bg-emerald-500 transition-all duration-300" style="width: ${Math.min(100, overallRate)}%"></div>
            </div>
            <span class="text-xs font-extrabold w-11 text-right">${overallRate.toFixed(1)}%</span>
          </div>
        </td>
        <td class="px-4 py-3.5 text-right text-blue-600 dark:text-blue-400">${totalInProgress}</td>
        <td class="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">${totalToDo}</td>
        <td class="px-5 py-3.5 text-center whitespace-nowrap">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${totalHealth.cls}">${totalHealth.label}</span>
        </td>
      </tr>`;
  }

  renderCategoryBreakdown(filteredBacklog);
  renderStatusBreakdown(filteredBacklog, filteredFinished);
  renderIndividualWorkload(filteredBacklog, filteredFinished, ctx);
  renderReleaseReadiness(filteredFinished, ctx);
  renderBlockersWatchlist(blockers, ctx);
  renderRecentActivity(ctx);
  ctx.safeCreateIcons();
}

export function initDashboardModule(ctx) {
  window.drillDownKPI = function(type) {
    if (type === 'blockers') {
      ctx.resetLocalBacklogFilters();
      window.switchTab('backlog');
      const st = document.getElementById('backlogStatusFilter');
      if (st) st.value = 'Blockers';
      window.renderBacklogTable();
    } else if (type === 'pendingDeploy') {
      window.switchTab('finished');
      const dp = document.getElementById('finishedDeployFilter');
      if (dp) dp.value = 'Waiting';
      window.renderFinishedTable();
    } else if (type === 'backlog') {
      ctx.resetLocalBacklogFilters();
      window.switchTab('backlog');
    } else if (type === 'points' || type === 'completed' || type === 'rate') {
      const el = document.getElementById('disciplineVelocityCard');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  window.drillDownCategory = function(categoryName) {
    ctx.resetLocalBacklogFilters();
    window.switchTab('backlog');
    const cat = document.getElementById('backlogCategoryFilter');
    if (cat) cat.value = categoryName;
    window.renderBacklogTable();
  };

  window.drillDownStatus = function(statusName) {
    if (statusName === 'Done') {
      window.switchTab('finished');
      return;
    }
    ctx.resetLocalBacklogFilters();
    window.switchTab('backlog');
    const st = document.getElementById('backlogStatusFilter');
    if (st) st.value = statusName;
    window.renderBacklogTable();
  };

  window.setWorkloadDisciplineFilter = function(disc) {
    ctx.workloadDisciplineFilter = disc;
    ctx.saveViewState();
    document.querySelectorAll('.wdisc-btn').forEach(btn => {
      const isSel = btn.getAttribute('data-wdisc') === disc;
      btn.className = isSel
        ? 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-axis-600 text-white cursor-pointer transition'
        : 'wdisc-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer transition';
    });
    renderIndividualWorkload(ctx.getFilteredBacklog(), ctx.getFilteredFinished(), ctx);
    ctx.safeCreateIcons();
  };

  window.filterBacklogByPic = function(picName) {
    ctx.resetLocalBacklogFilters();
    window.switchTab('backlog');
    const sel = document.getElementById('backlogPicFilter');
    if (sel) {
      sel.value = picName;
      window.renderBacklogTable();
    }
  };

  window.jumpToBacklogItem = function(id) {
    if (ctx.backlogViewMode === 'kanban') {
      window.setBacklogViewMode('table');
    }
    window.switchTab('backlog');
    if (!ctx.getFilteredBacklogForView().some(item => item.id === id)) {
      ctx.resetLocalBacklogFilters();
      if (!ctx.getFilteredBacklogForView().some(item => item.id === id)) {
        window.clearGlobalFilters();
      } else {
        window.renderBacklogTable();
      }
    }
    setTimeout(() => {
      const row = document.getElementById(`backlog-row-${id}`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.add('row-highlight');
        setTimeout(() => row.classList.remove('row-highlight'), 2500);
      }
    }, 80);
  };
}
