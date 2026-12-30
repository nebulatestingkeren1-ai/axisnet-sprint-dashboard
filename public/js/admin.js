import { db, docRef, setDoc, updateDoc } from './firebase.js';
import {
  escapeHtml,
  escapeAttr,
  formatDateShort,
  getRemainingDays,
  normalizeRole,
  getRoleLabel,
  sanitizeHttpUrl
} from './utils.js';

export const BASE_DOCUMENT_TITLE = 'AXISNET Sprint & Release Management Dashboard';

export function updateBrowserTabTitle(pendingCount = 0, adminAllowed = false) {
  if (typeof document === 'undefined') return;
  const count = Math.max(0, Number(pendingCount) || 0);
  document.title = (adminAllowed && count > 0)
    ? `(${count}) ${BASE_DOCUMENT_TITLE}`
    : BASE_DOCUMENT_TITLE;
}

function getProviderBadgeHtml(provider, longLabel = false) {
  if (provider === 'password') {
    const text = longLabel ? '✓ Email & Password' : '✓ Email';
    return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">${text}</span>`;
  }
  if (provider === 'google') {
    const text = longLabel ? '✓ Gmail Verified' : '✓ Google';
    return `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">${text}</span>`;
  }
  return '';
}

function renderEmailNotifStatusBanner(cfg, ctx) {
  const banner = document.getElementById('emailNotifStatusBanner');
  if (!banner) return;
  const active = Boolean(cfg?.enabled && cfg?.mode && cfg.mode !== 'disabled');
  if (active) {
    const modeName = cfg.mode === 'emailjs' ? 'EmailJS API' : 'HTTPS Webhook (Power Automate / Google Apps Script)';
    banner.className = 'p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/30 flex items-start gap-3';
    banner.innerHTML = `
      <i data-lucide="circle-check" class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"></i>
      <div>
        <div class="font-bold text-emerald-900 dark:text-emerald-200">Notifikasi Email Otomatis Aktif (${escapeHtml(modeName)})</div>
        <p class="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5 leading-relaxed">Setiap user baru yang disetujui Admin otomatis dikirimi email pemberitahuan ke alamat login mereka.</p>
      </div>`;
  } else {
    banner.className = 'p-4 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 flex items-start gap-3';
    banner.innerHTML = `
      <i data-lucide="info" class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"></i>
      <div>
        <div class="font-bold text-amber-900 dark:text-amber-200">Notifikasi Email Otomatis Belum Aktif</div>
        <p class="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5 leading-relaxed">Pilih mode <strong>EmailJS</strong> (gratis 200 email/bln) atau <strong>Webhook</strong> (Microsoft Power Automate / Google Apps Script) di bawah agar user menerima email saat disetujui Admin.</p>
      </div>`;
  }
  ctx.safeCreateIcons();
}

export function renderEmailNotifSettingsForm(ctx) {
  const cfg = { ...ctx.defaultEmailNotifSettings(), ...(ctx.emailNotifSettings || {}) };
  const enabledEl = document.getElementById('emailNotifEnabled');
  const modeEl = document.getElementById('emailNotifMode');
  const ejsServiceEl = document.getElementById('emailjsServiceId');
  const ejsTemplateEl = document.getElementById('emailjsTemplateId');
  const ejsKeyEl = document.getElementById('emailjsPublicKey');
  const whUrlEl = document.getElementById('webhookUrl');
  const whSecretEl = document.getElementById('webhookSecret');
  const dashUrlEl = document.getElementById('emailDashboardUrl');
  const senderEl = document.getElementById('emailSenderName');
  const subjEl = document.getElementById('emailCustomSubject');

  if (enabledEl) enabledEl.checked = Boolean(cfg.enabled);
  if (modeEl) modeEl.value = cfg.mode || 'emailjs';
  if (ejsServiceEl) ejsServiceEl.value = cfg.emailjsServiceId || '';
  if (ejsTemplateEl) ejsTemplateEl.value = cfg.emailjsTemplateId || '';
  if (ejsKeyEl) ejsKeyEl.value = cfg.emailjsPublicKey || '';
  if (whUrlEl) whUrlEl.value = cfg.webhookUrl || '';
  if (whSecretEl) whSecretEl.value = cfg.webhookSecret || '';
  if (dashUrlEl) dashUrlEl.value = cfg.dashboardUrl || ctx.getDefaultDashboardUrl();
  if (senderEl) senderEl.value = cfg.senderName || 'AXISNET Sprint Dashboard';
  if (subjEl) subjEl.value = cfg.customSubject || '[AXISNET Dashboard] Akses Dashboard Kamu Sudah Disetujui!';

  window.toggleEmailNotifModeFields?.();
  renderEmailNotifStatusBanner(cfg, ctx);
}

function readEmailNotifFormValues(ctx) {
  const defaults = ctx.defaultEmailNotifSettings();
  return {
    enabled: Boolean(document.getElementById('emailNotifEnabled')?.checked),
    mode: document.getElementById('emailNotifMode')?.value || 'emailjs',
    emailjsServiceId: (document.getElementById('emailjsServiceId')?.value || '').trim(),
    emailjsTemplateId: (document.getElementById('emailjsTemplateId')?.value || '').trim(),
    emailjsPublicKey: (document.getElementById('emailjsPublicKey')?.value || '').trim(),
    webhookUrl: (document.getElementById('webhookUrl')?.value || '').trim(),
    webhookSecret: (document.getElementById('webhookSecret')?.value || '').trim(),
    dashboardUrl: (document.getElementById('emailDashboardUrl')?.value || '').trim() || defaults.dashboardUrl,
    senderName: (document.getElementById('emailSenderName')?.value || '').trim() || defaults.senderName,
    customSubject: (document.getElementById('emailCustomSubject')?.value || '').trim() || defaults.customSubject
  };
}

function validateEmailNotifConfig(cfg, requireActiveFields = true) {
  if (!requireActiveFields && (!cfg.enabled || cfg.mode === 'disabled')) return null;
  if (cfg.mode === 'emailjs') {
    if (!cfg.emailjsServiceId || !cfg.emailjsTemplateId || !cfg.emailjsPublicKey) {
      return 'Lengkapi Service ID, Template ID, dan Public Key EmailJS terlebih dahulu.';
    }
  } else if (cfg.mode === 'webhook') {
    if (!cfg.webhookUrl || !/^https:\/\/.+/i.test(cfg.webhookUrl)) {
      return 'Webhook URL wajib diawali https:// (mendukung Power Automate & Google Apps Script).';
    }
  } else if (requireActiveFields) {
    return 'Pilih metode pengiriman EmailJS atau Webhook terlebih dahulu.';
  }
  if (cfg.dashboardUrl && !/^https?:\/\/.+/i.test(cfg.dashboardUrl)) {
    return 'Dashboard Link harus berupa URL valid (http:// atau https://).';
  }
  return null;
}

function buildApprovalEmailParams(targetUser, role, cfg, ctx, isTest = false) {
  const cleanRole = normalizeRole(role);
  const roleLabel = getRoleLabel(cleanRole);
  const email = String(targetUser?.email || '').toLowerCase();
  const name = targetUser?.displayName || (email ? email.split('@')[0] : 'Team');
  const approvedBy = ctx.currentUserProfile?.displayName || ctx.currentUserProfile?.email || 'Admin (PM)';
  const dashUrl = cfg.dashboardUrl || ctx.getDefaultDashboardUrl();
  const senderName = cfg.senderName || 'AXISNET Sprint Dashboard';
  const baseSubject = cfg.customSubject || '[AXISNET Dashboard] Akses Dashboard Kamu Sudah Disetujui!';
  const subject = isTest ? `[TEST] ${baseSubject}` : baseSubject;
  const message =
    `Halo ${name},\n\n` +
    `${isTest ? '[INI EMAIL UJI COBA] ' : ''}Akses akun kamu (${email}) ke AXISNET Sprint & Release Management Dashboard telah disetujui oleh ${approvedBy}.\n\n` +
    `Role kamu: ${roleLabel}\n` +
    `Buka dashboard: ${dashUrl}\n\n` +
    `Silakan login menggunakan Email & Password atau Google (Gmail) yang kamu daftarkan.\n\n` +
    `Salam,\n${senderName}`;

  return {
    to_email: email,
    to_name: name,
    role: roleLabel,
    approved_by: approvedBy,
    dashboard_url: dashUrl,
    sender_name: senderName,
    app_name: 'AXISNET Sprint Dashboard',
    subject,
    message
  };
}

export async function sendApprovalEmailNotification(targetUser, role, options = {}, ctx) {
  const cfg = { ...ctx.defaultEmailNotifSettings(), ...(options.overrideConfig || ctx.emailNotifSettings || {}) };
  if (!cfg.enabled || cfg.mode === 'disabled') {
    return { status: 'skipped', reason: 'not_configured' };
  }
  const validationError = validateEmailNotifConfig(cfg, true);
  if (validationError) {
    return { status: 'failed', error: validationError };
  }

  const params = buildApprovalEmailParams(targetUser, role, cfg, ctx, Boolean(options.isTest));
  try {
    if (cfg.mode === 'emailjs') {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: cfg.emailjsServiceId,
          template_id: cfg.emailjsTemplateId,
          user_id: cfg.emailjsPublicKey,
          template_params: params
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`EmailJS HTTP ${res.status}${errBody ? `: ${errBody}` : ''}`);
      }
      return { status: 'sent' };
    }

    if (cfg.mode === 'webhook') {
      const isAppsScript = /^https:\/\/script\.google\.com\//i.test(cfg.webhookUrl);
      const headers = isAppsScript
        ? { 'Content-Type': 'text/plain;charset=utf-8' }
        : { 'Content-Type': 'application/json' };
      const res = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          secret: cfg.webhookSecret || '',
          event: options.isTest ? 'TEST_NOTIFICATION' : 'USER_APPROVED',
          timestamp: Date.now(),
          ...params
        })
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Webhook HTTP ${res.status}${errBody ? `: ${errBody}` : ''}`);
      }
      return { status: 'sent' };
    }

    return { status: 'skipped', reason: 'unsupported_mode' };
  } catch (err) {
    console.error('sendApprovalEmailNotification error:', err);
    return {
      status: 'failed',
      error: String(err?.message || err || 'Gagal mengirim email').slice(0, 280)
    };
  }
}

export function initAdminModule(ctx) {
  window.switchAdminTab = function(tab) {
    const active = tab === 'logs' ? 'logs' : (tab === 'email' ? 'email' : 'users');
    const uTab = document.getElementById('adminTabUsers');
    const lTab = document.getElementById('adminTabLogs');
    const eTab = document.getElementById('adminTabEmail');
    const uBtn = document.getElementById('adminTabBtnUsers');
    const lBtn = document.getElementById('adminTabBtnLogs');
    const eBtn = document.getElementById('adminTabBtnEmail');

    if (uTab) uTab.classList.toggle('hidden', active !== 'users');
    if (lTab) lTab.classList.toggle('hidden', active !== 'logs');
    if (eTab) eTab.classList.toggle('hidden', active !== 'email');

    const activeCls = 'px-3.5 py-2 rounded-lg text-xs font-bold bg-white text-axis-800 shadow-sm cursor-pointer transition flex items-center gap-1.5';
    const inactiveCls = 'px-3.5 py-2 rounded-lg text-xs font-bold text-white/85 hover:text-white cursor-pointer transition flex items-center gap-1.5';
    if (uBtn) uBtn.className = active === 'users' ? activeCls : inactiveCls;
    if (lBtn) lBtn.className = active === 'logs' ? activeCls : inactiveCls;
    if (eBtn) eBtn.className = active === 'email' ? activeCls : inactiveCls;

    if (active === 'logs') window.renderLoginLogs();
    if (active === 'email') renderEmailNotifSettingsForm(ctx);
    ctx.safeCreateIcons();
  };

  window.updateAdminBadgesAndLists = function() {
    const pendingUsers = ctx.allUsers.filter(u => u.status === 'pending');
    const approvedUsers = ctx.allUsers.filter(u => u.status === 'approved');
    const rejectedUsers = ctx.allUsers.filter(u => u.status === 'rejected');
    const aoCount = approvedUsers.filter(u => normalizeRole(u.role) === 'ao').length;
    const devCount = approvedUsers.filter(u => normalizeRole(u.role) === 'dev').length;

    updateBrowserTabTitle(pendingUsers.length, ctx.isAdmin());

    const badge = document.getElementById('adminPendingBadge');
    const tabBadge = document.getElementById('tab-accounts-pending-badge');
    const pendLabel = document.getElementById('adminPendingCountLabel');
    const appLabel = document.getElementById('adminApprovedCountLabel');
    const statPend = document.getElementById('statPendingUsers');
    const statApp = document.getElementById('statApprovedUsers');
    const statAo = document.getElementById('statAoUsers');
    const statDev = document.getElementById('statDevUsers');

    if (badge) {
      badge.textContent = pendingUsers.length;
      badge.classList.toggle('hidden', pendingUsers.length === 0 || !ctx.isAdmin());
    }
    if (tabBadge) {
      tabBadge.textContent = pendingUsers.length;
      tabBadge.classList.toggle('hidden', pendingUsers.length === 0 || !ctx.isAdmin());
    }
    if (pendLabel) pendLabel.textContent = pendingUsers.length;
    if (appLabel) appLabel.textContent = approvedUsers.length;
    if (statPend) statPend.textContent = pendingUsers.length;
    if (statApp) statApp.textContent = approvedUsers.length;
    if (statAo) statAo.textContent = aoCount;
    if (statDev) statDev.textContent = devCount;

    const pendingListEl = document.getElementById('adminPendingList');
    if (pendingListEl) {
      if (pendingUsers.length === 0) {
        pendingListEl.innerHTML = `<div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 text-center">Tidak ada pendaftaran akun baru yang menunggu approval.</div>`;
      } else {
        pendingListEl.innerHTML = pendingUsers.map(u => {
          const safePhoto = sanitizeHttpUrl(u.photoURL);
          const labelName = u.displayName || u.email.split('@')[0];
          return `
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60">
            <div class="flex items-center gap-3">
              ${safePhoto ? `<img src="${escapeAttr(safePhoto)}" alt="${escapeAttr(labelName)}" loading="lazy" referrerpolicy="no-referrer" class="w-9 h-9 rounded-xl object-cover shrink-0" />` : ''}
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">${escapeHtml(labelName)}</span>
                  ${getProviderBadgeHtml(u.authProvider, true)}
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">Default: Dev</span>
                </div>
                <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">${escapeHtml(u.email)}</div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="dev" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 hover:bg-teal-800 text-white cursor-pointer transition">✓ Approve as Dev</button>
              <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="ao" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white cursor-pointer transition">Assign AO</button>
              <button data-admin-action="reject" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-100 hover:bg-rose-200 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 cursor-pointer transition">Reject</button>
            </div>
          </div>`;
        }).join('');
      }
    }

    const searchTerm = (document.getElementById('accountSearchInput')?.value || '').toLowerCase().trim();
    const roleFilter = document.getElementById('accountRoleFilter')?.value || 'ALL';
    const filteredApproved = approvedUsers.filter(u => {
      const uRole = normalizeRole(u.role);
      if (roleFilter !== 'ALL' && uRole !== roleFilter) return false;
      if (searchTerm && !u.email.toLowerCase().includes(searchTerm) && !(u.displayName || '').toLowerCase().includes(searchTerm)) return false;
      return true;
    });

    const approvedListEl = document.getElementById('adminApprovedList');
    if (approvedListEl) {
      if (filteredApproved.length === 0) {
        approvedListEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-500 dark:text-slate-400">Tidak ada akun yang cocok dengan filter.</div>`;
      } else {
        approvedListEl.innerHTML = filteredApproved.map(u => {
          const isSelf = u.email === ctx.currentUserProfile?.email;
          const uRole = normalizeRole(u.role);
          const remDays = u.sessionExpiresAt ? getRemainingDays(u.sessionExpiresAt) : null;
          const safePhoto = sanitizeHttpUrl(u.photoURL);
          const labelName = u.displayName || u.email.split('@')[0];
          const roleBadgeStyle = uRole === 'admin'
            ? 'bg-axis-100 text-axis-800 dark:bg-axis-950/70 dark:text-axis-300 border-axis-200 dark:border-axis-800'
            : uRole === 'ao'
            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800'
            : 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 border-teal-200 dark:border-teal-800';
          const emailBadge = u.approvalEmailStatus === 'sent'
            ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" title="${u.approvalEmailSentAt ? `Terkirim ${formatDateShort(u.approvalEmailSentAt)}` : 'Notifikasi terkirim'}">✉️ Notif Terkirim</span>`
            : u.approvalEmailStatus === 'failed'
            ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" title="${escapeAttr(u.approvalEmailError || 'Gagal mengirim email notifikasi')}">⚠️ Notif Gagal</span>`
            : '';
          return `
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
              <div class="flex items-center gap-3">
                ${safePhoto ? `<img src="${escapeAttr(safePhoto)}" alt="${escapeAttr(labelName)}" loading="lazy" referrerpolicy="no-referrer" class="w-9 h-9 rounded-xl object-cover shrink-0" />` : ''}
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">${escapeHtml(labelName)}</span>
                    ${isSelf ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-axis-600 text-white">You</span>' : ''}
                    ${getProviderBadgeHtml(u.authProvider, false)}
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold border ${roleBadgeStyle}">${getRoleLabel(uRole)}</span>
                    ${emailBadge}
                  </div>
                  <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">${escapeHtml(u.email)}</div>
                  <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Last login: <span class="font-medium text-slate-700 dark:text-slate-300">${formatDateShort(u.lastLoginAt)}</span>
                    ${remDays !== null ? ` • Sesi tersisa: <span class="font-mono font-semibold text-emerald-700 dark:text-emerald-400">${remDays} hari</span>` : ''}
                  </div>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <div class="flex items-center gap-1.5">
                  <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Role:</span>
                  <select data-admin-role-email="${escapeAttr(u.email)}" aria-label="Role untuk ${escapeAttr(labelName)}" ${isSelf ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-axis-500 cursor-pointer disabled:opacity-60">
                    <option value="dev" ${uRole === 'dev' ? 'selected' : ''}>Dev (Category, Dev, Notes)</option>
                    <option value="ao" ${uRole === 'ao' ? 'selected' : ''}>AO (Edit Sprint Backlog &amp; All Tabs)</option>
                    <option value="admin" ${uRole === 'admin' ? 'selected' : ''}>Admin (PM)</option>
                  </select>
                </div>
                ${!isSelf ? `
                  <button data-admin-action="resend-email" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-axis-50 hover:bg-axis-100 text-axis-700 dark:bg-axis-950/50 dark:text-axis-300 border border-axis-200 dark:border-axis-800 cursor-pointer" title="Kirim / kirim ulang notifikasi email persetujuan">Kirim Notif</button>
                  <button data-admin-action="relogin" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 cursor-pointer" title="Paksa login ulang">Force Re-login</button>
                  <button data-admin-action="reject" data-email="${escapeAttr(u.email)}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 cursor-pointer">Revoke</button>
                ` : ''}
              </div>
            </div>`;
        }).join('');
      }
    }

    const rejectedSection = document.getElementById('adminRejectedSection');
    const rejectedCountLabel = document.getElementById('adminRejectedCountLabel');
    const rejectedListEl = document.getElementById('adminRejectedList');
    if (rejectedSection) rejectedSection.classList.toggle('hidden', rejectedUsers.length === 0);
    if (rejectedCountLabel) rejectedCountLabel.textContent = rejectedUsers.length;
    if (rejectedListEl && rejectedUsers.length > 0) {
      rejectedListEl.innerHTML = rejectedUsers.map(u => {
        const labelName = u.displayName || u.email.split('@')[0];
        return `
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">${escapeHtml(labelName)}</span>
                ${getProviderBadgeHtml(u.authProvider, false)}
              </div>
              <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(u.email)}</div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="dev" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer transition">Re-approve as Dev</button>
              <button data-admin-action="approve" data-email="${escapeAttr(u.email)}" data-role="ao" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer transition">Assign AO</button>
            </div>
          </div>`;
      }).join('');
    }
    ctx.safeCreateIcons();
  };

  window.toggleEmailNotifModeFields = function() {
    const mode = document.getElementById('emailNotifMode')?.value || 'emailjs';
    const ejsWrap = document.getElementById('emailjsConfigFields');
    const whWrap = document.getElementById('webhookConfigFields');
    if (ejsWrap) ejsWrap.classList.toggle('hidden', mode !== 'emailjs');
    if (whWrap) whWrap.classList.toggle('hidden', mode !== 'webhook');
  };

  window.saveEmailNotificationSettings = async function(e) {
    e?.preventDefault?.();
    if (!ctx.isAdmin() || !db) return;
    const formCfg = readEmailNotifFormValues(ctx);
    if (formCfg.enabled && formCfg.mode !== 'disabled') {
      const errMsg = validateEmailNotifConfig(formCfg, true);
      if (errMsg) {
        ctx.showToast(errMsg);
        return;
      }
    } else if (formCfg.webhookUrl && !/^https:\/\/.+/i.test(formCfg.webhookUrl)) {
      ctx.showToast('Webhook URL harus diawali https://.');
      return;
    }

    ctx.indicateSaving('Menyimpan Pengaturan Email...');
    try {
      const payload = {
        ...formCfg,
        updatedAt: Date.now(),
        updatedBy: ctx.currentUserProfile.email
      };
      await setDoc(docRef('admin_settings', 'email_notifications'), payload);
      ctx.emailNotifSettings = payload;
      renderEmailNotifStatusBanner(ctx.emailNotifSettings, ctx);
      ctx.indicateSaved();
      ctx.showToast('Pengaturan notifikasi email tersimpan.');
    } catch (err) {
      console.error('saveEmailNotificationSettings error:', err);
      ctx.indicateSaveError(err);
    }
  };

  window.copyAppsScriptSnippet = async function() {
    const pre = document.getElementById('appsScriptSnippet');
    const txt = pre?.textContent || '';
    if (!txt) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(txt);
        ctx.showToast('Snippet Google Apps Script disalin ke clipboard.');
        return;
      }
    } catch (e) {}
    ctx.showToast('Salin snippet secara manual dari kotak kode di bawah.');
  };

  window.testEmailNotificationSettings = async function() {
    if (!ctx.isAdmin() || !ctx.currentUserProfile?.email) return;
    const formCfg = { ...readEmailNotifFormValues(ctx), enabled: true };
    const errMsg = validateEmailNotifConfig(formCfg, true);
    if (errMsg) {
      ctx.showToast(errMsg);
      return;
    }
    const btn = document.getElementById('testEmailSettingsBtn');
    if (btn) btn.disabled = true;
    ctx.indicateSaving('Mengirim Test Email...');
    try {
      const res = await sendApprovalEmailNotification(ctx.currentUserProfile, ctx.getUserRole(), {
        overrideConfig: formCfg,
        isTest: true
      }, ctx);
      if (res.status === 'sent') {
        ctx.indicateSaved();
        ctx.showToast(`✅ Test email berhasil dikirim ke ${ctx.currentUserProfile.email}`);
      } else {
        ctx.indicateSaveError(new Error(res.error || 'Gagal mengirim test email'));
        ctx.showToast(`Gagal mengirim test email: ${res.error || 'cek konfigurasi'}`);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.resendApprovalEmail = async function(email) {
    if (!ctx.isAdmin() || !db || !email) return;
    const targetUser = ctx.allUsers.find(u => u.email === email) || { email, displayName: email.split('@')[0], role: 'dev' };
    const role = normalizeRole(targetUser.role);
    const active = Boolean(ctx.emailNotifSettings?.enabled && ctx.emailNotifSettings?.mode !== 'disabled');

    if (!active) {
      const params = buildApprovalEmailParams(targetUser, role, ctx.defaultEmailNotifSettings(), ctx, false);
      const mailtoUrl = `mailto:${encodeURIComponent(params.to_email)}?subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.message)}`;
      try {
        const opened = window.open(mailtoUrl, '_blank');
        if (!opened) window.location.href = mailtoUrl;
      } catch (e) {}
      ctx.showToast('Email otomatis belum aktif — membuka mailto manual. Atur auto-send di tab Notifikasi Email.');
      return;
    }

    ctx.indicateSaving('Mengirim Notifikasi Email...');
    const mailRes = await sendApprovalEmailNotification(targetUser, role, {}, ctx);
    try {
      await updateDoc(docRef('users', email), {
        approvalEmailStatus: mailRes.status,
        approvalEmailSentAt: Date.now(),
        approvalEmailError: mailRes.status === 'failed' ? (mailRes.error || 'Gagal mengirim email') : ''
      });
    } catch (e) {
      console.error('Failed to record email status:', e);
    }
    if (mailRes.status === 'sent') {
      ctx.indicateSaved();
      ctx.showToast(`✉️ Email notifikasi approval terkirim ke ${email}`);
    } else {
      ctx.indicateSaveError(new Error(mailRes.error || 'Gagal mengirim email'));
      ctx.showToast(`⚠️ Gagal mengirim email ke ${email}: ${mailRes.error || 'Cek pengaturan email'}`);
    }
  };

  window.renderLoginLogs = function() {
    const tbody = document.getElementById('loginLogsTableBody');
    if (!tbody) return;
    const search = (document.getElementById('loginLogsSearch')?.value || '').toLowerCase().trim();
    const evFilter = document.getElementById('loginLogsEventFilter')?.value || 'ALL';

    const filtered = ctx.loginLogs.filter(l => {
      if (evFilter !== 'ALL' && l.event !== evFilter) return false;
      if (search && !(l.email || '').toLowerCase().includes(search) && !(l.name || '').toLowerCase().includes(search)) return false;
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400">Belum ada riwayat login tercatat.</td></tr>`;
      return;
    }

    const eventMeta = {
      FRESH_LOGIN: { label: 'Login Baru', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
      AUTO_LOGIN: { label: 'Auto-Login (14 Hari)', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
      SESSION_EXPIRED: { label: 'Expired (14 Hari)', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
      LOGOUT: { label: 'Sign Out', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
      FORCE_RELOGIN: { label: 'Force Re-login', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' }
    };

    tbody.innerHTML = filtered.slice(0, 100).map(l => {
      const meta = eventMeta[l.event] || { label: l.event, cls: 'bg-slate-100 text-slate-700' };
      return `
        <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
          <td class="px-3.5 py-2.5">
            <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(l.name || l.email)}</div>
            <div class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(l.email)}</div>
          </td>
          <td class="px-3.5 py-2.5 whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-full text-xs font-bold ${meta.cls}">${meta.label}</span>
          </td>
          <td class="px-3.5 py-2.5 whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">${formatDateShort(l.timestamp)}</td>
          <td class="px-3.5 py-2.5 whitespace-nowrap font-mono text-xs text-slate-500 dark:text-slate-400">${l.expiresAt ? formatDateShort(l.expiresAt) : '-'}</td>
          <td class="px-3.5 py-2.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">${escapeHtml(l.deviceInfo || '-')}</td>
        </tr>`;
    }).join('');
  };

  window.handlePreApproveEmail = async function(e) {
    e.preventDefault();
    if (!ctx.isAdmin() || !db) return;
    const input = document.getElementById('inviteEmailInput');
    const roleSelect = document.getElementById('inviteRoleSelect');
    const sendEmailCheck = document.getElementById('inviteSendEmailCheck');
    const email = (input?.value || '').trim().toLowerCase();
    const role = normalizeRole(roleSelect?.value || 'dev');
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      ctx.showToast('Masukkan alamat email yang valid.');
      return;
    }

    ctx.indicateSaving('Pre-approving Email...');
    try {
      const existing = ctx.allUsers.find(u => u.email === email);
      const payload = {
        email,
        displayName: existing?.displayName || '',
        status: 'approved',
        role,
        requestedAt: existing?.requestedAt || Date.now(),
        approvedAt: Date.now(),
        approvedBy: ctx.currentUserProfile.email
      };
      if (existing?.authProvider === 'google' || existing?.authProvider === 'password') {
        payload.authProvider = existing.authProvider;
      }
      if (existing?.photoURL) {
        const cleanPhoto = sanitizeHttpUrl(existing.photoURL);
        if (cleanPhoto) payload.photoURL = cleanPhoto;
      }

      await setDoc(docRef('users', email), payload, { merge: true });

      let emailMsg = '';
      if (sendEmailCheck?.checked && ctx.emailNotifSettings?.enabled && ctx.emailNotifSettings?.mode !== 'disabled') {
        const mailRes = await sendApprovalEmailNotification({ email, displayName: payload.displayName || email.split('@')[0] }, role, {}, ctx);
        if (mailRes.status === 'sent' || mailRes.status === 'failed') {
          try {
            await updateDoc(docRef('users', email), {
              approvalEmailStatus: mailRes.status,
              approvalEmailSentAt: Date.now(),
              approvalEmailError: mailRes.status === 'failed' ? (mailRes.error || 'Gagal mengirim email') : ''
            });
          } catch (err) {}
        }
        emailMsg = mailRes.status === 'sent'
          ? ' • Email notif terkirim'
          : (mailRes.status === 'failed' ? ' • Email notif gagal' : '');
      }

      if (input) input.value = '';
      if (roleSelect) roleSelect.value = 'dev';
      ctx.indicateSaved();
      ctx.showToast(`Pre-approved ${email} sebagai ${getRoleLabel(role)}${emailMsg}`);
    } catch (err) {
      console.error('handlePreApproveEmail error:', err);
      ctx.indicateSaveError(err);
    }
  };

  window.approveUserWithRole = async function(email, role = 'dev') {
    if (!ctx.isAdmin() || !db || !email) return;
    const cleanRole = normalizeRole(role);
    ctx.indicateSaving('Approving User...');
    try {
      await updateDoc(docRef('users', email), {
        status: 'approved',
        role: cleanRole,
        approvedAt: Date.now(),
        approvedBy: ctx.currentUserProfile.email
      });

      const targetUser = ctx.allUsers.find(u => u.email === email) || { email, displayName: email.split('@')[0] };
      const mailRes = await sendApprovalEmailNotification(targetUser, cleanRole, {}, ctx);

      if (mailRes.status === 'sent' || mailRes.status === 'failed') {
        try {
          await updateDoc(docRef('users', email), {
            approvalEmailStatus: mailRes.status,
            approvalEmailSentAt: Date.now(),
            approvalEmailError: mailRes.status === 'failed' ? (mailRes.error || 'Gagal mengirim email') : ''
          });
        } catch (statusErr) {
          console.error('Failed to store approvalEmailStatus:', statusErr);
        }
      }

      ctx.indicateSaved();
      if (mailRes.status === 'sent') {
        ctx.showToast(`Approved ${email} sebagai ${getRoleLabel(cleanRole)} • Email notifikasi terkirim`);
      } else if (mailRes.status === 'failed') {
        ctx.showToast(`Approved ${email} sebagai ${getRoleLabel(cleanRole)} • Email notif gagal: ${mailRes.error}`);
      } else {
        ctx.showToast(`Approved ${email} sebagai ${getRoleLabel(cleanRole)}`);
      }
    } catch (err) {
      console.error('approveUserWithRole error:', err);
      ctx.indicateSaveError(err);
    }
  };

  function isLastApprovedAdmin(email, users) {
    const target = String(email || '').toLowerCase();
    const approvedAdmins = (Array.isArray(users) ? users : [])
      .filter(u => u && u.status === 'approved' && normalizeRole(u.role) === 'admin');
    return approvedAdmins.some(u => String(u.email || '').toLowerCase() === target) && approvedAdmins.length <= 1;
  }

  window.rejectUser = async function(email) {
    if (!ctx.isAdmin() || !db || !email) return;
    const targetEmail = String(email || '').toLowerCase();
    const myEmail = String(ctx.currentUserProfile?.email || '').toLowerCase();
    if (targetEmail === myEmail) {
      ctx.showToast('Tidak dapat mencabut akses akun Admin milik sendiri.');
      return;
    }
    if (isLastApprovedAdmin(targetEmail, ctx.allUsers)) {
      ctx.showToast('Tidak dapat mencabut akses Admin terakhir yang aktif.');
      return;
    }
    ctx.indicateSaving('Revoking Access...');
    try {
      await updateDoc(docRef('users', targetEmail), { status: 'rejected' });
      ctx.indicateSaved();
      ctx.showToast(`Access declined for ${targetEmail}`);
    } catch (err) {
      console.error('rejectUser error:', err);
      ctx.indicateSaveError(err);
    }
  };

  window.changeUserRole = async function(email, role) {
    if (!ctx.isAdmin() || !db || !email) return;
    const targetEmail = String(email || '').toLowerCase();
    const myEmail = String(ctx.currentUserProfile?.email || '').toLowerCase();
    const cleanRole = normalizeRole(role);
    if (targetEmail === myEmail) {
      ctx.showToast('Tidak dapat mengubah role akun Admin milik sendiri.');
      window.updateAdminBadgesAndLists?.();
      return;
    }
    if (cleanRole !== 'admin' && isLastApprovedAdmin(targetEmail, ctx.allUsers)) {
      ctx.showToast('Minimal harus ada satu Admin aktif di workspace.');
      window.updateAdminBadgesAndLists?.();
      return;
    }
    ctx.indicateSaving('Updating Role...');
    try {
      await updateDoc(docRef('users', targetEmail), { role: cleanRole });
      ctx.indicateSaved();
      ctx.showToast(`Role ${targetEmail} diubah menjadi ${getRoleLabel(cleanRole)}`);
    } catch (err) {
      console.error('changeUserRole error:', err);
      window.updateAdminBadgesAndLists();
      ctx.indicateSaveError(err);
    }
  };

  window.forceUserRelogin = async function(email) {
    if (!ctx.isAdmin() || !db || !email) return;
    ctx.indicateSaving('Resetting Session...');
    try {
      await updateDoc(docRef('users', email), { forceReloginAfter: Date.now() });
      await ctx.logAuthEvent(email, email.split('@')[0], 'FORCE_RELOGIN', null);
      ctx.indicateSaved();
      ctx.showToast(`Sesi ${email} di-reset. User diminta login ulang.`);
    } catch (err) {
      console.error('forceUserRelogin error:', err);
      ctx.indicateSaveError(err);
    }
  };
}
