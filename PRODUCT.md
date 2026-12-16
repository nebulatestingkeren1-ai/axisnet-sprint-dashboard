# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary — PM / Scrum Lead (Jonathan Kurnia):** Leads the daily standup at 10:30 WIB while screen-sharing on desktop; tracks sprint backlog progress, carry-over items, blockers, account approvals, and release readiness.
- **Primary — Developers (FE/BE) & QA:** Update task status, blockers, daily standup notes (`+ DS`), Figma design status/links (`Need` / `No Need`), and deploy/testing readiness directly in the shared cockpit.
- **Secondary (inferred from codebase, unconfirmed active ritual):** AO / Release PIC monitoring Deploy Items, Pentest status, and FE Release Versions (`ao` role in `firestore.rules`). Mobile/tablet usage outside desk hours is not confirmed as a priority.

## Product Purpose

Provide a focused, fast-loading daily operational cockpit tailored for AXISNET's **10:30 WIB Daily Standup** ritual so blockers, daily standup notes, Figma design links, and deploy/release transitions stay immediately visible without the noise and friction of full Jira boards.

Success means the team can run standups smoothly from one shared desktop view, catch design/testing blockers early, and move completed (`Done`) items cleanly through Deploy and Release tracking without losing context at handover.

## Positioning

Purpose-built around AXISNET's 10:30 WIB standup workflow rather than generic ticket tracking: combines an always-accessible right-frozen `Standup Notes & Blockers` column (with WIB `+ DS` timestamps and a full-notes modal), an inline `Figma` (`Need` / `No Need` + direct link) column, automatic `Done` handover to `Deploy Items` and FE `Release Items`, and an admin-gated approval queue with zero-cost email alerts.

## Operating Context

- Used primarily on **desktop/laptop** during live screen-sharing at the **10:30 WIB** (`Asia/Jakarta`) Daily Standup.
- Runs alongside **Jira** (referenced via Jira keys and sync settings), **Figma** (linked directly from backlog rows), and free **EmailJS / HTTPS Webhook** integrations (Power Automate / Google Apps Script) for admin approval notifications.
- **Onboarding & Access Flow:** Users sign up with Name/Email/Password or Google Sign-In, enter a **Waiting Approval** gate (`pending`), receive email notification upon admin approval (`admin`, `ao`, or `dev` role), and then gain role-scoped workspace access.

## Capabilities and Constraints

- **Core Modules (`public/`):** Dashboard KPI & Delivery Analytics (`dashboard`), Sprint Backlog (`backlog`), Deploy Items (`finished`), Release Versions (`releases`), Account Mgmt & Approval Queue (`accounts`), plus Theme Studio & Seasonal Brand Doodle.
- **Zero-Build Static Web Architecture:** All frontend assets live under `public/` using relative paths (`./app.js`, `./brand-doodle.js`, `./ui-studio.js`, `./styles.css`) so the same bundle deploys cleanly to both subpath GitHub Pages and root Firebase Hosting (`firebase.json`).
- **Backend & Cost Constraint:** Powered by Firebase Auth and Cloud Firestore with strict RBAC in `firestore.rules` on the free **Firebase Spark Plan** (no paid Cloud Functions).

### Non-Negotiable Engineering Invariants (UI/UX Revamp)

- **Zero-Build Static Architecture & File Boundaries:** Keep vanilla HTML, CSS, and ES modules under `public/` (`public/index.html`, `public/styles.css`, `public/app.js`, `public/brand-doodle.js`, `public/ui-studio.js`) with relative asset paths (`./...`), zero build-step bundler requirement, and `firestore.rules` untouched unless explicitly requested.
- **Function Signatures, Global Handlers & Event Bindings:** Preserve all existing function signatures and `window.*` exports (`108` in `public/app.js`, `7` in `public/brand-doodle.js`, `10` in `public/ui-studio.js` — `125` total), plus all inline DOM bindings in `public/index.html` (`96 onclick`, `15 onchange`, `8 oninput`, `10 onsubmit`) and delegated `click`/`keydown` (`Escape`) listeners.
- **Firebase Auth, Firestore & Validation Contracts:** Preserve all Firebase Auth flows (`signInWithPopup`, `signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `updateProfile`, `sendPasswordResetEmail`, `signOut`), Cloud Firestore reads/writes/realtime listeners across all 12 collections (`activity_logs`, `admin_settings`, `backlog`, `finished`, `login_logs`, `presence`, `release_items`, `release_versions`, `settings`, `sprints`, `stored_deploy_items`, `users`), `firestore.rules` RBAC schema, form validation, and `EmailJS`/Webhook approval notification payloads.
- **Client State & Persistence Keys:** Preserve module-level state in `public/app.js` (`activeTab`, `globalSprint`, `globalRelease`, `backlogItems`, `deployItems`, `storedDeployItems`, `releaseItems`, `releaseVersions`, `sprintSchedules`, `allUsers`, `liveVisitors`, `loginLogs`, `activityLogs`, `workspaceSettings`, `myTasksOnly`, `backlogViewMode`, `workloadDisciplineFilter`, `freezeNotesCol`, `wideNotesCol`, etc.) and all `localStorage` keys (`axisnet_theme`, `axisnet_ui_style`, `axisnet_ui_accent`, `axisnet_ui_confetti`, `axisnet_brand_doodle_*`, `axisnet_dashboard_session_v2`, `axisnet_dashboard_view_state_v1`, `axisnet_dev_banner_dismissed`, plus CSV export state keys). Note: no URL query params (`URLSearchParams` / `location.search`) are currently used.
- **Role & Status Conditional Rendering:** Preserve all auth/approval screen gates (`#screen-loading`, `#screen-auth`, `#screen-pending`, `#screen-app`) and permission helpers (`normalizeRole`, `getUserRole`, `isAdmin`, `canEditAllTabs`, `canEditDeployItems`, `canManageSprints`, `canEditBacklogField`, `startAdminListeners` / `stopAdminListeners`) for `admin`, `ao`, and `dev` roles as well as `pending` / `approved` / `rejected` user statuses.
- **Interactive Controls & DOM ID Contracts:** Do not remove any core interactive elements or break JS-referenced DOM IDs (`278` HTML IDs), including all 5 tab views (`view-dashboard`, `view-backlog`, `view-finished`, `view-releases`, `view-accounts`), all 10 modals (`backlogModal`, `finishedModal`, `sprintSettingsModal`, `releaseVersionModal`, `standupModal`, `confirmModal`, `carryOverModal`, `jiraSettingsModal`, `storedItemsModal`, `notesModal`), all 5 popovers (`liveVisitorsPopover`, `profilePopover`, `pickerPopover`, `brandDoodlePopover`, `uiStudioPopover`), all global & per-tab filters/search controls (`globalSprintFilter`, `globalReleaseFilter`, `clearGlobalFiltersBtn`, `myTasksFilterBtn`, `backlogSearchInput`, `backlogCategoryFilter`, `backlogStatusFilter`, `backlogPicFilter`, `finishedSearchInput`, `finishedDeployFilter`, `finishedPentestFilter`, `releaseSearchInput`, `releasePlatformFilter`, `releaseVersionFilter`, `accountSearchInput`, `accountRoleFilter`, `loginLogsSearch`, `loginLogsEventFilter`, `storedSearchInput`, `workloadFilterPills`), primary CRUD/export/CSV/drag-drop/Figma/Standup-Notes-freeze actions, and opaque sticky frozen table columns (`sticky-no-col`, `sticky-col`, `sticky-col-right-notes`, `sticky-col-right-status`, `sticky-col-right-actions`).
- **Open Decisions:** Active priority of the `ao` role during the upcoming revamp, target revamp screen scope (all screens vs specific views), mobile/tablet responsiveness expectations outside desktop standup sessions (quick-check vs full editing), whether Theme Studio presets (`3` styles, `5` accents) & Confetti must remain intact or can be simplified, and target WCAG accessibility tier remain open for confirmation.

## Brand Commitments

- **Product Identity:** Retain the **AXISNET** (*AXISNET Sprint & Release Management Dashboard*) name and the **Daily Standup: 10:30 WIB** / PM context prominently in the workspace identity.
- **Seasonal Brand Doodle:** Preserve the Google-Doodle-inspired animated holiday/celebration emblem in the top-left header and login screen (`public/brand-doodle.js`).
- **Language & Voice:** Concise Indonesian operational copy paired with familiar English engineering/agile terminology (*Sprint Backlog*, *Blocker*, *Need/No Need*, *Deploy Items*, *Waiting Approval*).

## Evidence on Hand

- `README.md` — setup, deployment, Firebase Auth/Spark Plan constraints, and approval notification documentation.
- `package.json` — local server (`npm run dev` on port `4173`), syntax check (`npm run check`), and Firebase deploy scripts.
- `public/index.html`, `public/app.js`, `public/brand-doodle.js`, `public/ui-studio.js`, `public/styles.css` — current production web implementation.
- `firestore.rules`, `firebase.json` — RBAC schema/permissions and hosting configuration.
- **Not on hand (do not fabricate):** No formal UX research transcripts, standup duration benchmarks, or written `DESIGN.md` token specification yet.

## Product Principles

1. **Standup-First Scanability:** Surface critical daily signals (status, Figma need/link, WIB standup notes, blockers) in one glance during screen-sharing without extra modal hunting.
2. **Continuous Handover Without Noise:** Keep the Sprint Backlog → Deploy Items → Release Items lifecycle tight and automatic while hiding Jira administrative clutter.
3. **Zero-Friction, Zero-Cost Stack:** Preserve static deployment compatibility and Firebase Spark Plan compliance without introducing paid backend dependencies or heavy build steps.
4. **Preserve Team Rituals & Character:** Keep the 10:30 WIB anchor and seasonal brand doodle intact so the tool feels tailored to the AXISNET squad rather than generic enterprise software.

## Accessibility & Inclusion

- No formal accessibility compliance tier has been mandated yet; the current UI includes baseline `aria-*` / `role` attributes on header controls and `prefers-reduced-motion` support for dense data views (`public/styles.css`, `public/ui-studio.js`). Detailed WCAG audit requirements remain open.
