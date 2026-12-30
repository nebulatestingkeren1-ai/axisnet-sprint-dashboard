/**
 * Optional Cloud Function v2 (requires Firebase Blaze Plan + Secret Manager).
 * Moves approval webhook secrets completely off the browser.
 *
 * Setup:
 *   firebase functions:secrets:set APPROVAL_WEBHOOK_URL
 *   firebase functions:secrets:set APPROVAL_WEBHOOK_SECRET
 *   See docs/security-setup.md for full deployment steps.
 */
const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');

if (!admin.apps.length) admin.initializeApp();

const APPROVAL_WEBHOOK_URL = defineSecret('APPROVAL_WEBHOOK_URL');
const APPROVAL_WEBHOOK_SECRET = defineSecret('APPROVAL_WEBHOOK_SECRET');

exports.notifyUserApproved = onDocumentUpdated(
  {
    document: 'artifacts/axisnet-dashboard/public/data/users/{email}',
    secrets: [APPROVAL_WEBHOOK_URL, APPROVAL_WEBHOOK_SECRET],
    region: 'asia-southeast2'
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;

    // Trigger only on transition to approved
    if (before.status === 'approved' || after.status !== 'approved') return;

    const webhookUrl = APPROVAL_WEBHOOK_URL.value();
    if (!webhookUrl || !/^https:\/\/.+/i.test(webhookUrl)) return;

    const isAppsScript = /^https:\/\/script\.google\.com\//i.test(webhookUrl);
    const headers = isAppsScript
      ? { 'Content-Type': 'text/plain;charset=utf-8' }
      : { 'Content-Type': 'application/json' };

    const email = after.email || event.params.email;
    const role = after.role || 'dev';
    const name = after.displayName || String(email).split('@')[0];

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          secret: APPROVAL_WEBHOOK_SECRET.value() || '',
          event: 'USER_APPROVED',
          timestamp: Date.now(),
          to_email: email,
          to_name: name,
          role,
          approved_by: after.approvedBy || 'Admin'
        })
      });

      await event.data.after.ref.update({
        approvalEmailStatus: res.ok ? 'sent' : 'failed',
        approvalEmailSentAt: Date.now(),
        approvalEmailError: res.ok ? '' : `Webhook HTTP ${res.status}`
      });
    } catch (err) {
      await event.data.after.ref.update({
        approvalEmailStatus: 'failed',
        approvalEmailSentAt: Date.now(),
        approvalEmailError: String(err?.message || err).slice(0, 280)
      });
    }
  }
);
