---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: ["public/styles.css","public/app.js","public/ui-studio.js","public/brand-doodle.js"]
---

# Surface Brief: AXISNET Sprint & Release Management Dashboard

- **Scope:** `public/index.html`, `public/styles.css`, `public/app.js`, `public/ui-studio.js`, `public/brand-doodle.js` (Auth, Waiting Approval, Dashboard, Sprint Backlog, Deploy Items, Release Items, Account Mgmt, 10 Modals, 5 Popovers)
- **Mode:** operate
- **Audience:** PM / Scrum Lead (Jonathan Kurnia, desktop screen-share 10:30 WIB), Developers (FE/BE), QA, and Release PIC (`ao`)
- **Job:** Run the 10:30 WIB Daily Standup, inspect blockers above the fold, update inline Figma links & WIB `+ DS` standup notes, and hand over `Done` items cleanly into Deploy & Release tracking
- **Proof & Constraints:** All non-negotiable engineering invariants in `PRODUCT.md` (`125` `window.*` exports, `278` DOM IDs, zero-build ES modules in `public/`, Firebase Spark Plan + 12 Firestore collections, `firestore.rules` untouched) plus WCAG 2.1 AA contrast (>=4.5:1)

## Direction contract

- **THESIS:** Civic-transit wayfinding operational cockpit for AXISNET's 10:30 WIB standup, refusing generic frosted-glass SaaS theater and monochrome Linear clones.
- **OWN-WORLD:** Porcelain daylight `#F6F7F9` / Obsidian Night `#0F1420` surfaces, committed Deep AXIS Plum-Navy `#1E1338` (`#130D24` dark) top shell, WCAG AA calibrated AXIS Mulberry `#6D28D9` (`~7.1:1`) + transit-line status/discipline badges, Barlow headings + Figtree body + JetBrains Mono tabular numerals.
- **STORY:** Within 3 seconds of opening or screen-sharing, PM & squad see sprint progress on the Station-Stop Route Bar, inspect critical Hold/Blockers immediately above the fold, and update Sprint Backlog Figma/Standup Notes (`+ DS`) without horizontal squeezing.
- **FIRST VIEWPORT:** Compact 2-tier header (Deep Plum-Navy `#1E1338` brand bar + crisp Porcelain/Slate wayfinding nav & scope rail) -> 40px Sprint Station-Stop Route Bar (`Backlog → Dev & QA → Pentest / Deploy → Live`) -> KPI strip + above-the-fold Blockers Watchlist & Release Readiness.
- **FORM:** Transit Line (Impeccable's Pick, ordered candidate #1), `seed:8f521629c5250b37`.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
