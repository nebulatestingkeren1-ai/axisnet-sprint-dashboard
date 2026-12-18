// =========================================================================
// AXISNET SPRINT DASHBOARD — DEFAULT ROSTER & SEED DATA
// =========================================================================

export const DEFAULT_DEV_ROSTER = {
  androDev: { label: 'Android Developers', choices: ['Ilham', 'Taufik', 'Rofy'] },
  iosDev: { label: 'iOS Developers', choices: ['Marcel', 'Endang'] },
  beDev: { label: 'Backend (BE) Developers', choices: ['Hari', 'Riyad', 'Kiki', 'Adiv', 'Fahmi'] },
  qaDev: { label: 'QA Engineers', choices: ['Faiz', 'Syifa', 'Dewi', 'Robby', 'Aurell'] }
};

export const DEFAULT_UI_DESIGNER_OPTIONS = ['Bimbim', 'Insaan', 'N/A'];

export const INITIAL_SPRINTS = [
  { id: 'Sprint 119', name: 'Sprint 119', startDate: '2026-12-07', endDate: '2026-12-18', isActive: true },
  { id: 'Sprint 118', name: 'Sprint 118', startDate: '2026-11-23', endDate: '2026-12-04', isActive: false },
  { id: 'Sprint 117', name: 'Sprint 117', startDate: '2026-11-09', endDate: '2026-11-20', isActive: false },
  { id: 'Sprint 116', name: 'Sprint 116', startDate: '2026-10-26', endDate: '2026-11-06', isActive: false },
  { id: 'Sprint 115', name: 'Sprint 115', startDate: '2026-10-12', endDate: '2026-10-23', isActive: false },
  { id: 'Sprint 114', name: 'Sprint 114', startDate: '2026-09-28', endDate: '2026-10-09', isActive: false }
];

export const INITIAL_RELEASE_VERSIONS = [
  { id: 'v.11.4', version: 'v.11.4', targetMonth: 'January 2027', releaseDate: '2027-01-25', isNextRelease: true },
  { id: 'v.11.3', version: 'v.11.3', targetMonth: 'December 2026', releaseDate: '2026-12-15', isNextRelease: false },
  { id: 'v.11.2', version: 'v.11.2', targetMonth: 'November 2026', releaseDate: '2026-11-20', isNextRelease: false },
  { id: 'v.11.1', version: 'v.11.1', targetMonth: 'October 2026', releaseDate: '2026-10-20', isNextRelease: false }
];

export const INITIAL_BACKLOG = [
  {
    id: 'b1', order: 1,
    name: '[BE] Implementation alifetime CLM to benefit seru and contextual information',
    sprint: 'Sprint 116', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-52692', figma: false, category: 'Bugfix',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari', 'Adiv'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Dewi', 'Syifa'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: 'nunggu new clm nya naik'
  },
  {
    id: 'b2', order: 2,
    name: 'Revamp Lifestyle Page - Restructuring Category',
    sprint: 'Sprint 118', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54271', figma: true, category: 'New Feature',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'Hold', notes: 'Waiting email konfirmasi dari mas eka'
  },
  {
    id: 'b3', order: 3,
    name: 'IOU Data Loan - Phase 2',
    sprint: 'Sprint 118', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-52540', figma: true, category: 'New Feature',
    androPts: 8, androDev: ['Taufik'], androStatus: 'Done',
    iosPts: 8, iosDev: ['Endang'], iosStatus: 'Done',
    bePts: 8, beDev: ['Riyad', 'Kiki'], beStatus: 'Done',
    qaPts: 5, qaDev: ['Dewi', 'Robby'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b4', order: 4,
    name: '[BE] Implementation new goutils (Security Update HMAC Handshake Time Zone to UTC 0 to Services Axisnet, unmask request body, fixing firebase monitoring, improvement performance goutil)',
    sprint: 'Sprint 118', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-52691', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Fahmi'], beStatus: 'In Progress',
    qaPts: 0, qaDev: [], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: 'Phase 2 PIC Fahmi\n- new-access (Done)\n- digital-voucher (Done)\n- flashwar (Done)\n- user (in progress)'
  },
  {
    id: 'b5', order: 5,
    name: '[BE] Fixing SonarQube (Phase 1)',
    sprint: 'Sprint 114', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-51611', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari', 'Riyad', 'Kiki', 'Adiv'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Dewi'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: 'TLS phase 1:\n1. pl-iou -> bss done\n2. balance -> done\n3. new-quota -> done\n4. profile -> done'
  },
  {
    id: 'b6', order: 6,
    name: '[BE] Fixing SonarQube (Phase 2)',
    sprint: 'Sprint 114', release: 'v.11.3', uiDesigner: 'N/A', jiraKey: 'NSA-51611', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari', 'Riyad', 'Kiki'], beStatus: 'In Progress',
    qaPts: 0, qaDev: ['Dewi'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: 'Phase 2:\n1. Flash War (done)\n2. user (done)\n3. New Access (In Progress)\n4. Digital Voucher (done)'
  },
  {
    id: 'b7', order: 7,
    name: 'Support DXP TNPS',
    sprint: 'Sprint 118', release: '', uiDesigner: 'N/A', jiraKey: '', figma: false, category: 'Tech Debt',
    androPts: 0, androDev: ['Ilham'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Marcel'], iosStatus: 'In Progress',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b8', order: 8,
    name: 'Improvement Chips in Hanya Untukmu Homepage (iOS)',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54676', figma: false, category: 'New Feature',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: ['Endang'], iosStatus: 'To Do',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: [], qaStatus: 'N/A',
    overallStatus: 'To Do', notes: 'Regression Release'
  },
  {
    id: 'b9', order: 9,
    name: 'Add Surprize Widget & Contextual Info',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54672', figma: false, category: 'New Feature',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Adiv'], beStatus: 'In Progress',
    qaPts: 0, qaDev: ['Robby'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: 'Waiting design dari bim - 29/30 Oct'
  },
  {
    id: 'b10', order: 10,
    name: 'Improvement Capability Redirection Widget (Gemini Widget Enhancement)',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Insaan', jiraKey: 'NSA-54702', figma: false, category: 'Improvement',
    androPts: 0, androDev: ['Taufik'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Endang'], iosStatus: 'Selftest',
    bePts: 0, beDev: ['Adiv'], beStatus: 'In Progress',
    qaPts: 0, qaDev: ['Faiz', 'Aurell'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b11', order: 11,
    name: 'Update SDK & Logic Mini Games',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54708', figma: false, category: 'Improvement',
    androPts: 0, androDev: ['Rofy'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Marcel'], iosStatus: 'In Progress',
    bePts: 0, beDev: [], beStatus: 'N/A',
    qaPts: 0, qaDev: ['Syifa'], qaStatus: 'Waiting',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b12', order: 12,
    name: 'Suka Suka Add On Improvement',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'Bimbim', jiraKey: 'NSA-54705', figma: true, category: 'New Feature',
    androPts: 0, androDev: ['Ilham'], androStatus: 'In Progress',
    iosPts: 0, iosDev: ['Marcel'], iosStatus: 'To Do',
    bePts: 0, beDev: ['Hari'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Dewi'], qaStatus: 'Waiting',
    overallStatus: 'To Do', notes: ''
  },
  {
    id: 'b13', order: 13,
    name: '[BE] Catur Dayung BSS',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54709', figma: false, category: 'Uncategorized',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Riyad'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Faiz', 'Syifa', 'Dewi', 'Robby', 'Aurell'], qaStatus: 'To Do',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b14', order: 14,
    name: 'Improvement Transfer Kuota',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54712', figma: false, category: 'Uncategorized',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Riyad'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Aurell'], qaStatus: 'In Progress',
    overallStatus: 'In Progress', notes: ''
  },
  {
    id: 'b15', order: 15,
    name: 'Optimize Api Inqury for Gifting mccm',
    sprint: 'Sprint 119', release: 'v.11.2', uiDesigner: 'N/A', jiraKey: 'NSA-54714', figma: false, category: 'Uncategorized',
    androPts: 0, androDev: [], androStatus: 'N/A',
    iosPts: 0, iosDev: [], iosStatus: 'N/A',
    bePts: 0, beDev: ['Hari'], beStatus: 'Done',
    qaPts: 0, qaDev: ['Faiz'], qaStatus: 'To Do',
    overallStatus: 'In Progress', notes: ''
  }
];

export const INITIAL_FINISHED = [
  { id: 'f1', order: 1, name: 'Disney+ Multiple Purchase Error Message', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-53872', deploymentStatus: 'Waiting', deploymentDate: '2026-11-05', pentestStatus: 'Done' },
  { id: 'f2', order: 2, name: 'Security Update HMAC Handshake Time Zone to UTC 0', sprint: 'Sprint 114', release: 'v.11.2', jiraKey: 'NSA-51314', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Done' },
  { id: 'f3', order: 3, name: 'Integration iwhalecloud DXP SDK', sprint: 'Sprint 112', release: 'v.11.2', jiraKey: 'NSA-49808', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f4', order: 4, name: 'Migrasi Loyalty CLM', sprint: 'Sprint 114', release: 'v.11.2', jiraKey: 'NSA-51707', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f5', order: 5, name: '[BE] IOU Pulsa - New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52340', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f6', order: 6, name: '[BE] Campaign - New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52341', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f7', order: 7, name: '[BE] BYOP - New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52339', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f8', order: 8, name: 'Inbox Notification – New CLM', sprint: 'Sprint 116', release: 'v.11.2', jiraKey: 'NSA-52342', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f9', order: 9, name: '[BE] IOU Data - New CLM - Phase 1', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-53885', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f10', order: 10, name: 'PDS Cloud Storage Free Plan', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-53871', deploymentStatus: 'Waiting', deploymentDate: '2026-11-17', pentestStatus: 'Waiting' },
  { id: 'f11', order: 11, name: 'Implement trigger for update version', sprint: 'Sprint 118', release: 'v.11.2', jiraKey: 'NSA-54294', deploymentStatus: 'Done', deploymentDate: '2026-10-27', pentestStatus: 'Done' },
  { id: 'f12', order: 12, name: 'Add Configurable ON/OFF SDK Init', sprint: 'Sprint 117', release: 'v.11.1', jiraKey: 'NSA-54090', deploymentStatus: 'Regression Release', deploymentDate: '2026-10-29', pentestStatus: 'No Need' },
  { id: 'f13', order: 13, name: '[BE] Implementation new goutils (HMAC UTC 0 & performance)', sprint: 'Sprint 118', release: 'v.11.2', jiraKey: 'NSA-52691', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Waiting' },
  { id: 'f14', order: 14, name: '[AXISNET] Deep Link Enhancement', sprint: 'Sprint 117', release: 'v.11.2', jiraKey: 'NSA-52562', deploymentStatus: 'Regression Release', deploymentDate: '2026-11-17', pentestStatus: 'No Need' },
  { id: 'f15', order: 15, name: 'Alifetime Landing Page (Profile)', sprint: 'Sprint 115', release: 'v.11.2', jiraKey: 'NSA-51015', deploymentStatus: 'Waiting', deploymentDate: '', pentestStatus: 'Waiting' }
];
