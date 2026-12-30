import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const REPO_DIR = path.resolve(import.meta.dirname, '..');
const NS = 'artifacts/axisnet-dashboard/public/data';
const PROJECT_ID = 'demo-axisnet';

let testEnv;

function nowSec() {
  return Math.floor(Date.now() / 1000);
}

function makeBacklogDoc(id, overrides = {}) {
  return {
    id,
    order: 1,
    name: 'Test Backlog Item',
    sprint: 'Sprint 120',
    release: 'v.11.5',
    uiDesigner: 'Nadia',
    jiraKey: 'NSA-1001',
    figma: false,
    figmaUrl: '',
    category: 'New Feature',
    androDev: ['Ilham'],
    androStatus: 'In Progress',
    iosDev: [],
    iosStatus: 'N/A',
    beDev: [],
    beStatus: 'N/A',
    qaDev: [],
    qaStatus: 'N/A',
    overallStatus: 'In Progress',
    notes: 'initial note',
    ...overrides
  };
}

function authCtx(email, { provider = 'password', emailVerified = true, authTimeSec = nowSec() } = {}) {
  return testEnv.authenticatedContext(`uid_${email}`, {
    email,
    email_verified: emailVerified,
    auth_time: authTimeSec,
    firebase: { sign_in_provider: provider }
  }).firestore();
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(path.join(REPO_DIR, 'firestore.rules'), 'utf8')
    }
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, `${NS}/users/admin@axis.test`), {
      email: 'admin@axis.test',
      displayName: 'Admin',
      role: 'admin',
      status: 'approved'
    });
    await setDoc(doc(db, `${NS}/users/ao@axis.test`), {
      email: 'ao@axis.test',
      displayName: 'AO User',
      role: 'ao',
      status: 'approved'
    });
    await setDoc(doc(db, `${NS}/users/dev@axis.test`), {
      email: 'dev@axis.test',
      displayName: 'Dev User',
      role: 'dev',
      status: 'approved'
    });
    await setDoc(doc(db, `${NS}/users/pending@axis.test`), {
      email: 'pending@axis.test',
      displayName: 'Pending User',
      role: 'dev',
      status: 'pending'
    });
    await setDoc(doc(db, `${NS}/backlog/b1`), makeBacklogDoc('b1'));
    await setDoc(doc(db, `${NS}/settings/branding`), {
      uiStyle: 'glass',
      uiAccent: 'violet',
      uiConfetti: false,
      doodleMode: 'auto',
      doodleCustomNote: '',
      doodleReducedMotion: false,
      updatedAt: Date.now()
    });
    await setDoc(doc(db, `${NS}/admin_settings/email_notifications`), {
      enabled: false,
      mode: 'disabled'
    });
  });
});

test('1. Unauthenticated users can only read settings/branding', async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, `${NS}/settings/branding`)));
  await assertFails(getDoc(doc(db, `${NS}/backlog/b1`)));
  await assertFails(getDoc(doc(db, `${NS}/users/admin@axis.test`)));
  await assertFails(getDoc(doc(db, `${NS}/admin_settings/email_notifications`)));
});

test('2. Unverified password user is denied creating profile and reading backlog', async () => {
  const db = authCtx('unverified@axis.test', { provider: 'password', emailVerified: false });
  await assertFails(setDoc(doc(db, `${NS}/users/unverified@axis.test`), {
    email: 'unverified@axis.test',
    displayName: 'Unverified',
    role: 'dev',
    status: 'pending'
  }));
  await assertFails(getDoc(doc(db, `${NS}/backlog/b1`)));
});

test('3. Verified password user can self-register only as pending dev', async () => {
  const db = authCtx('newuser@axis.test', { provider: 'password', emailVerified: true });
  await assertFails(setDoc(doc(db, `${NS}/users/newuser@axis.test`), {
    email: 'newuser@axis.test',
    role: 'admin',
    status: 'approved'
  }));
  await assertSucceeds(setDoc(doc(db, `${NS}/users/newuser@axis.test`), {
    email: 'newuser@axis.test',
    displayName: 'New User',
    role: 'dev',
    status: 'pending'
  }));
});

test('4. Pending user cannot read backlog', async () => {
  const db = authCtx('pending@axis.test', { provider: 'password', emailVerified: true });
  await assertFails(getDoc(doc(db, `${NS}/backlog/b1`)));
});

test('5. Approved dev can update notes/devs/category only, not overallStatus/finished/admin_settings', async () => {
  const db = authCtx('dev@axis.test');
  await assertSucceeds(updateDoc(doc(db, `${NS}/backlog/b1`), { notes: 'updated by dev', updatedAt: Date.now() }));
  await assertFails(updateDoc(doc(db, `${NS}/backlog/b1`), { overallStatus: 'Done' }));
  await assertFails(updateDoc(doc(db, `${NS}/backlog/b1`), { androPts: 5 }));
  await assertFails(setDoc(doc(db, `${NS}/finished/f1`), {
    id: 'f1', name: 'Hack', sprint: 'Sprint 120', release: 'v.11.5',
    jiraKey: '', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Waiting'
  }));
  await assertFails(getDoc(doc(db, `${NS}/admin_settings/email_notifications`)));
});

test('6. Approved AO can manage backlog/finished/release_items but not admin_settings or branding', async () => {
  const db = authCtx('ao@axis.test');
  await assertSucceeds(setDoc(doc(db, `${NS}/backlog/b2`), makeBacklogDoc('b2')));
  await assertSucceeds(setDoc(doc(db, `${NS}/finished/f1`), {
    id: 'f1', name: 'Deploy Item', sprint: 'Sprint 120', release: 'v.11.5',
    jiraKey: 'NSA-1002', deploymentStatus: 'Regression Release', deploymentDate: '', pentestStatus: 'Waiting'
  }));
  await assertSucceeds(setDoc(doc(db, `${NS}/release_items/rel_b2`), {
    id: 'rel_b2', backlogId: 'b2', name: 'Deploy Item', sprint: 'Sprint 120', jiraKey: 'NSA-1002',
    category: 'New Feature', fePlatforms: ['Android'], feDevs: ['Ilham (Android)'],
    releaseVersion: 'v.11.5', releaseNotes: '', addedAt: Date.now()
  }));
  await assertFails(getDoc(doc(db, `${NS}/admin_settings/email_notifications`)));
  await assertFails(updateDoc(doc(db, `${NS}/settings/branding`), { uiAccent: 'emerald', updatedAt: Date.now() }));
});

test('7. Server enforces forceReloginAfter while allowing self profile read for sign-out flow', async () => {
  const cutoffMs = Date.now() - 10_000;
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), `${NS}/users/dev@axis.test`), { forceReloginAfter: cutoffMs });
  });

  const staleDb = authCtx('dev@axis.test', { authTimeSec: Math.floor((cutoffMs - 5000) / 1000) });
  await assertFails(getDoc(doc(staleDb, `${NS}/backlog/b1`)));
  await assertSucceeds(getDoc(doc(staleDb, `${NS}/users/dev@axis.test`)));

  const freshDb = authCtx('dev@axis.test', { authTimeSec: Math.floor((cutoffMs + 2000) / 1000) });
  await assertSucceeds(getDoc(doc(freshDb, `${NS}/backlog/b1`)));
});

test('8. Server enforces 14-day max session age from auth_time', async () => {
  const fifteenDaysAgoSec = nowSec() - (15 * 24 * 60 * 60);
  const expiredDb = authCtx('dev@axis.test', { authTimeSec: fifteenDaysAgoSec });
  await assertFails(getDoc(doc(expiredDb, `${NS}/backlog/b1`)));
  await assertSucceeds(getDoc(doc(expiredDb, `${NS}/users/dev@axis.test`)));

  const validDb = authCtx('dev@axis.test', { authTimeSec: nowSec() - (13 * 24 * 60 * 60) });
  await assertSucceeds(getDoc(doc(validDb, `${NS}/backlog/b1`)));
});

test('9. Admin cannot demote, revoke, or delete their own account', async () => {
  const db = authCtx('admin@axis.test', { provider: 'google.com' });
  await assertFails(updateDoc(doc(db, `${NS}/users/admin@axis.test`), { role: 'dev' }));
  await assertFails(updateDoc(doc(db, `${NS}/users/admin@axis.test`), { status: 'rejected' }));
  await assertFails(deleteDoc(doc(db, `${NS}/users/admin@axis.test`)));

  await assertSucceeds(updateDoc(doc(db, `${NS}/users/dev@axis.test`), { role: 'ao' }));
});
