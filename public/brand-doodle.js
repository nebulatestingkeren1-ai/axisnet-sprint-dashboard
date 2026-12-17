// =========================================================================
// AXISNET BRAND DOODLE ENGINE (Google Doodle-Style Seasonal Motion Logo)
// =========================================================================
// Zero-dependency ES module that resolves active Indonesian/international
// holidays in Asia/Jakarta (WIB) and renders bespoke animated SVG logos
// with an interactive story/theme-switcher popover.

const STORAGE_MODE_KEY = 'axisnet_brand_doodle_mode';
const STORAGE_NOTE_KEY = 'axisnet_brand_doodle_custom_note';
const STORAGE_MOTION_KEY = 'axisnet_brand_doodle_reduced_motion';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function getJakartaDateParts(date = new Date()) {
  const safeDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.formatToParts(safeDate);
    const map = {};
    for (const part of parts) {
      if (part.type !== 'literal') map[part.type] = part.value;
    }
    if (map.year && map.month && map.day) {
      const year = Number(map.year);
      const month = Number(map.month);
      const day = Number(map.day);
      return {
        year,
        month,
        day,
        monthStr: map.month,
        dayStr: map.day,
        mmdd: `${map.month}-${map.day}`,
        iso: `${map.year}-${map.month}-${map.day}`
      };
    }
  } catch (e) {
    // Fallback to UTC+7 offset calculation
  }

  const wib = new Date(safeDate.getTime() + 7 * 60 * 60 * 1000);
  const year = wib.getUTCFullYear();
  const month = wib.getUTCMonth() + 1;
  const day = wib.getUTCDate();
  const monthStr = String(month).padStart(2, '0');
  const dayStr = String(day).padStart(2, '0');
  return {
    year,
    month,
    day,
    monthStr,
    dayStr,
    mmdd: `${monthStr}-${dayStr}`,
    iso: `${year}-${monthStr}-${dayStr}`
  };
}

// Priority determines winner on overlapping windows (e.g. Nyepi/Imlek > Ramadan)
export const HOLIDAY_SCHEDULE = [
  {
    id: 'new_year',
    priority: 4,
    type: 'fixed_wrap',
    startMmDd: '12-31',
    endMmDd: '01-03',
    windowLabel: '31 Des – 3 Jan',
    getGreeting: ({ year, month }) =>
      month === 12
        ? `Menjelang Tahun Baru ${year + 1} — semangat baru untuk sprint berikutnya!`
        : `Selamat Tahun Baru ${year}! Mari capai target sprint terbaik tahun ini.`
  },
  {
    id: 'imlek',
    priority: 3,
    type: 'movable',
    ranges: {
      2025: ['01-28', '01-30'],
      2026: ['02-16', '02-18'],
      2027: ['02-05', '02-07'],
      2028: ['01-25', '01-27'],
      2029: ['02-12', '02-14'],
      2030: ['02-02', '02-04']
    },
    getGreeting: () => 'Gong Xi Fa Cai! Semoga tahun baru membawa keberuntungan & kelancaran rilis.'
  },
  {
    id: 'valentine',
    priority: 2,
    type: 'fixed',
    startMmDd: '02-13',
    endMmDd: '02-15',
    windowLabel: '13 – 15 Feb',
    getGreeting: () => 'Happy Valentine’s Day! Apresiasi penuh untuk kolaborasi tim AXISNET.'
  },
  {
    id: 'ramadan',
    priority: 1,
    type: 'movable',
    ranges: {
      2025: ['03-01', '03-29'],
      2026: ['02-19', '03-19'],
      2027: ['02-08', '03-08'],
      2028: ['01-28', '02-25'],
      2029: ['01-16', '02-13'],
      2030: ['01-05', '02-03']
    },
    getGreeting: () => 'Marhaban ya Ramadan! Semoga ibadah lancar & tetap produktif di setiap sprint.'
  },
  {
    id: 'nyepi',
    priority: 3,
    type: 'movable',
    ranges: {
      2025: ['03-28', '03-30'],
      2026: ['03-18', '03-20'],
      2027: ['03-07', '03-09'],
      2028: ['03-25', '03-27'],
      2029: ['03-14', '03-16'],
      2030: ['03-03', '03-05']
    },
    getGreeting: () => 'Rahajeng Rahina Nyepi! Kedamaian, hening, dan kejernihan pikiran untuk tim.'
  },
  {
    id: 'idul_fitri',
    priority: 4,
    type: 'movable',
    ranges: {
      2025: ['03-30', '04-03'],
      2026: ['03-20', '03-24'],
      2027: ['03-09', '03-13'],
      2028: ['02-26', '03-01'],
      2029: ['02-14', '02-18'],
      2030: ['02-04', '02-08']
    },
    getGreeting: () => 'Selamat Hari Raya Idul Fitri — Mohon Maaf Lahir & Batin!'
  },
  {
    id: 'kartini',
    priority: 3,
    type: 'fixed',
    startMmDd: '04-21',
    endMmDd: '04-21',
    windowLabel: '21 Apr',
    getGreeting: () => 'Selamat Hari Kartini! Habis gelap terbitlah terang dalam berinovasi.'
  },
  {
    id: 'waisak',
    priority: 3,
    type: 'movable',
    ranges: {
      2025: ['05-11', '05-13'],
      2026: ['05-30', '06-01'],
      2027: ['05-19', '05-21'],
      2028: ['05-08', '05-10'],
      2029: ['05-26', '05-28'],
      2030: ['05-16', '05-18']
    },
    getGreeting: () => 'Selamat Hari Raya Waisak! Semoga kedamaian & kebijaksanaan menyertai kita.'
  },
  {
    id: 'idul_adha',
    priority: 3,
    type: 'movable',
    ranges: {
      2025: ['06-05', '06-07'],
      2026: ['05-26', '05-28'],
      2027: ['05-15', '05-17'],
      2028: ['05-04', '05-06'],
      2029: ['04-23', '04-25'],
      2030: ['04-12', '04-14']
    },
    getGreeting: () => 'Selamat Hari Raya Idul Adha! Semangat keikhlasan & kebersamaan tim.'
  },
  {
    id: 'independence',
    priority: 4,
    type: 'fixed',
    startMmDd: '08-14',
    endMmDd: '08-19',
    windowLabel: '14 – 19 Agu',
    getGreeting: ({ year }) => `Dirgahayu Republik Indonesia ke-${Math.max(1, year - 1945)}! Merdeka berkarya!`
  },
  {
    id: 'batik',
    priority: 3,
    type: 'fixed',
    startMmDd: '10-02',
    endMmDd: '10-02',
    windowLabel: '2 Okt',
    getGreeting: () => 'Selamat Hari Batik Nasional! Bangga merajut karya digital warisan Nusantara.'
  },
  {
    id: 'halloween',
    priority: 3,
    type: 'fixed',
    startMmDd: '10-30',
    endMmDd: '11-01',
    windowLabel: '30 Okt – 1 Nov',
    getGreeting: () => 'Happy Halloween! Semoga tidak ada bug seram muncul di production.'
  },
  {
    id: 'christmas',
    priority: 4,
    type: 'fixed',
    startMmDd: '12-15',
    endMmDd: '12-26',
    windowLabel: '15 – 26 Des',
    getGreeting: ({ day }) =>
      day >= 24
        ? 'Selamat Hari Natal & Libur Akhir Tahun! Semoga damai dan sukacita menyertai.'
        : 'Menyambut Natal & Holiday Season — tetap solid menjelang penutupan sprint akhir tahun!'
  }
];

export const BRAND_DOODLE_THEMES = [
  {
    id: 'default',
    name: 'AXISNET Sprint Motion',
    shortName: 'Sprint Motion',
    dateHint: 'Default Harian',
    badgeGlyph: '✦',
    accentBg: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 55%, #1e1b4b 100%)',
    pillClass: 'bg-axis-50 text-axis-700 border-axis-200 dark:bg-axis-950/60 dark:text-axis-300 dark:border-axis-800/70',
    shadowColor: 'rgba(124, 58, 237, 0.30)',
    defaultGreeting: 'Mode harian aktif — logo AXISNET bergerak halus mengikuti ritme sprint tim.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-default`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#8b5cf6"/>
            <stop offset="55%" stop-color="#6d28d9"/>
            <stop offset="100%" stop-color="#3b0764"/>
          </linearGradient>
          <radialGradient id="${p}-glow" cx="50%" cy="35%" r="60%">
            <stop offset="0%" stop-color="#c4b5fd" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#3b0764" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <rect width="48" height="48" rx="12" fill="url(#${p}-glow)"/>
        <path class="doodle-sheen" d="M-6 36 L36 -6 L46 -6 L4 36 Z" fill="#ffffff" opacity="0.14"/>
        <g class="doodle-layer-3">
          <path d="M24 27.5 L35.5 32.5 L24 37.5 L12.5 32.5 Z" fill="#c4b5fd" opacity="0.48"/>
        </g>
        <g class="doodle-layer-2">
          <path d="M24 20.5 L35.5 25.5 L24 30.5 L12.5 25.5 Z" fill="#ede9fe" opacity="0.78"/>
        </g>
        <g class="doodle-layer-1">
          <path d="M24 12.5 L35.5 17.8 L24 23 L12.5 17.8 Z" fill="#ffffff"/>
          <circle cx="24" cy="17.8" r="1.6" fill="#7c3aed"/>
        </g>
        <g class="doodle-orbit-dot">
          <circle cx="37" cy="13" r="2.1" fill="#38bdf8"/>
          <circle cx="37" cy="13" r="0.9" fill="#ffffff"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'new_year',
    name: 'Tahun Baru',
    shortName: 'Tahun Baru',
    dateHint: '31 Des – 3 Jan',
    badgeGlyph: '🎆',
    accentBg: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #7e22ce 100%)',
    pillClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
    shadowColor: 'rgba(99, 102, 241, 0.35)',
    defaultGreeting: 'Selamat Tahun Baru! Semangat baru meluncurkan rilis terbaik bersama tim.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-new_year`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1e1b4b"/>
            <stop offset="55%" stop-color="#3730a3"/>
            <stop offset="100%" stop-color="#6b21a8"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <path d="M8 40 Q24 34 40 40" stroke="#fbbf24" stroke-opacity="0.35" stroke-width="1.5" stroke-linecap="round"/>
        <circle class="doodle-twinkle" cx="10" cy="11" r="1.1" fill="#fde68a"/>
        <circle class="doodle-twinkle-delay" cx="38" cy="10" r="1.2" fill="#e0e7ff"/>
        <circle class="doodle-twinkle" cx="11" cy="34" r="1" fill="#f9a8d4"/>
        <g class="doodle-burst-1">
          <circle cx="19" cy="20" r="2.2" fill="#fde047"/>
          <path d="M19 10 V14 M19 26 V30 M9 20 H13 M25 20 H29 M12 13 L15 16 M23 24 L26 27 M26 13 L23 16 M15 24 L12 27" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
        </g>
        <g class="doodle-burst-2">
          <circle cx="33" cy="28" r="1.8" fill="#38bdf8"/>
          <path d="M33 20 V23.5 M33 32.5 V36 M25 28 H28.5 M37.5 28 H41 M27.5 22.5 L30 25 M36 31 L38.5 33.5 M38.5 22.5 L36 25 M30 31 L27.5 33.5" stroke="#67e8f9" stroke-width="1.7" stroke-linecap="round"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'imlek',
    name: 'Tahun Baru Imlek',
    shortName: 'Imlek',
    dateHint: 'Kalender Lunar',
    badgeGlyph: '🏮',
    accentBg: 'linear-gradient(135deg, #dc2626 0%, #991b1b 60%, #450a0a 100%)',
    pillClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    shadowColor: 'rgba(220, 38, 38, 0.35)',
    defaultGreeting: 'Gong Xi Fa Cai! Semoga tahun baru penuh keberuntungan, kesehatan, dan kelancaran.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-imlek`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#dc2626"/>
            <stop offset="65%" stop-color="#991b1b"/>
            <stop offset="100%" stop-color="#450a0a"/>
          </linearGradient>
          <radialGradient id="${p}-lamp" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="45%" stop-color="#f97316"/>
            <stop offset="100%" stop-color="#dc2626"/>
          </radialGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-float-up" cx="11" cy="31" r="1.3" fill="#fde047" opacity="0.85"/>
        <circle class="doodle-twinkle" cx="37" cy="14" r="1.4" fill="#fde68a"/>
        <g class="doodle-pendulum">
          <line x1="24" y1="5" x2="24" y2="10" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
          <rect x="19" y="9.5" width="10" height="3" rx="1.2" fill="#fbbf24"/>
          <ellipse cx="24" cy="21" rx="10.5" ry="9" fill="url(#${p}-lamp)" stroke="#fbbf24" stroke-width="1.3"/>
          <path d="M24 12 C19 15 19 27 24 30 M24 12 C29 15 29 27 24 30" stroke="#fde047" stroke-opacity="0.7" stroke-width="1.1"/>
          <rect x="19.5" y="29.5" width="9" height="2.8" rx="1.2" fill="#fbbf24"/>
          <line x1="24" y1="32.3" x2="24" y2="41" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
          <line x1="21.5" y1="32.3" x2="20.5" y2="39" stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round"/>
          <line x1="26.5" y1="32.3" x2="27.5" y2="39" stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'valentine',
    name: "Valentine's Day",
    shortName: 'Valentine',
    dateHint: '13 – 15 Feb',
    badgeGlyph: '💖',
    accentBg: 'linear-gradient(135deg, #f43f5e 0%, #db2777 60%, #831843 100%)',
    pillClass: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800/70',
    shadowColor: 'rgba(236, 72, 153, 0.35)',
    defaultGreeting: "Happy Valentine's Day! Apresiasi hangat untuk kerja keras & kolaborasi tim.",
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-valentine`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fb7185"/>
            <stop offset="55%" stop-color="#e11d48"/>
            <stop offset="100%" stop-color="#881337"/>
          </linearGradient>
          <linearGradient id="${p}-heart" x1="14" y1="13" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fff1f2"/>
            <stop offset="100%" stop-color="#fbcfe8"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-twinkle" cx="11" cy="13" r="1.3" fill="#ffe4e6"/>
        <path class="doodle-float-up" d="M36.5 23 C36.5 21.8 38 21.3 38.7 22.3 C39.4 21.3 40.9 21.8 40.9 23 C40.9 24.4 38.7 25.8 38.7 25.8 C38.7 25.8 36.5 24.4 36.5 23 Z" fill="#fecdd3"/>
        <g class="doodle-heartbeat">
          <path d="M24 36.5 C24 36.5 11.5 28.5 11.5 19.6 C11.5 15.6 14.6 12.6 18.4 12.6 C20.8 12.6 22.9 13.8 24 15.7 C25.1 13.8 27.2 12.6 29.6 12.6 C33.4 12.6 36.5 15.6 36.5 19.6 C36.5 28.5 24 36.5 24 36.5 Z" fill="url(#${p}-heart)"/>
          <path d="M15.8 17.5 C16.3 15.9 17.7 15 19.3 15" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'ramadan',
    name: 'Bulan Ramadan',
    shortName: 'Ramadan',
    dateHint: 'Kalender Hijriah',
    badgeGlyph: '🌙',
    accentBg: 'linear-gradient(135deg, #065f46 0%, #047857 55%, #0f172a 100%)',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    shadowColor: 'rgba(16, 185, 129, 0.32)',
    defaultGreeting: 'Marhaban ya Ramadan! Semangat berbagi kebaikan dan menjaga ritme sprint terbaik.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-ramadan`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#065f46"/>
            <stop offset="60%" stop-color="#047857"/>
            <stop offset="100%" stop-color="#064e3b"/>
          </linearGradient>
          <linearGradient id="${p}-gold" x1="10" y1="10" x2="32" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-twinkle" cx="12" cy="11" r="1.2" fill="#fde68a"/>
        <circle class="doodle-twinkle-delay" cx="25" cy="12" r="1" fill="#a7f3d0"/>
        <g class="doodle-sway-gentle">
          <path d="M22.5 14.5 C16.4 15.2 12 20.5 12.7 26.7 C13.4 32.8 18.8 37.2 24.9 36.5 C27.2 36.2 29.2 35.2 30.8 33.7 C27.5 34.1 24.1 32.4 22.3 29.3 C19.8 25 21 19.3 25.1 16.4 C24.3 15.4 23.4 14.8 22.5 14.5 Z" fill="url(#${p}-gold)"/>
        </g>
        <g>
          <line x1="34.5" y1="5" x2="34.5" y2="14" stroke="#fcd34d" stroke-width="1.5"/>
          <path d="M31 15 L34.5 12.5 L38 15 L37 25 H32 Z" fill="#0f766e" stroke="#fbbf24" stroke-width="1.3" stroke-linejoin="round"/>
          <rect class="doodle-candle-flicker" x="33" y="16.5" width="3" height="6.5" rx="1.2" fill="#fef08a"/>
          <path d="M31.5 25 L34.5 27.5 L37.5 25" stroke="#fbbf24" stroke-width="1.3" stroke-linejoin="round"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'nyepi',
    name: 'Hari Raya Nyepi',
    shortName: 'Nyepi',
    dateHint: 'Tahun Baru Saka',
    badgeGlyph: '🪷',
    accentBg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #0f172a 100%)',
    pillClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
    shadowColor: 'rgba(79, 70, 229, 0.35)',
    defaultGreeting: 'Rahajeng Rahina Nyepi! Hening sejenak untuk refleksi & ketenangan hati.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-nyepi`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1e1b4b"/>
            <stop offset="60%" stop-color="#312e81"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-twinkle" cx="11" cy="11" r="1.1" fill="#e0e7ff"/>
        <circle class="doodle-twinkle-delay" cx="37" cy="12" r="1.2" fill="#fde68a"/>
        <circle class="doodle-halo-pulse" cx="24" cy="17" r="7.5" fill="#fde68a" opacity="0.22"/>
        <circle cx="24" cy="17" r="4.2" fill="#fef3c7"/>
        <path d="M11 38 L15 26 L18 26 L18 22 L21 22 L21 38 Z" fill="#a5b4fc" opacity="0.92"/>
        <path d="M37 38 L33 26 L30 26 L30 22 L27 22 L27 38 Z" fill="#a5b4fc" opacity="0.92"/>
        <rect x="8" y="38" width="32" height="3" rx="1.5" fill="#818cf8"/>
      </svg>`;
    }
  },
  {
    id: 'idul_fitri',
    name: 'Idul Fitri / Lebaran',
    shortName: 'Idul Fitri',
    dateHint: '1 – 5 Syawal',
    badgeGlyph: '✨',
    accentBg: 'linear-gradient(135deg, #10b981 0%, #059669 55%, #064e3b 100%)',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    shadowColor: 'rgba(5, 150, 105, 0.35)',
    defaultGreeting: 'Selamat Hari Raya Idul Fitri — Mohon Maaf Lahir & Batin untuk seluruh tim!',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-idul_fitri`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#10b981"/>
            <stop offset="55%" stop-color="#059669"/>
            <stop offset="100%" stop-color="#064e3b"/>
          </linearGradient>
          <linearGradient id="${p}-ketupat" x1="14" y1="12" x2="34" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="50%" stop-color="#a3e635"/>
            <stop offset="100%" stop-color="#65a30d"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <path class="doodle-star-pulse" d="M11 12 L12.2 14.8 L15 16 L12.2 17.2 L11 20 L9.8 17.2 L7 16 L9.8 14.8 Z" fill="#fde047"/>
        <circle class="doodle-twinkle-delay" cx="37" cy="13" r="1.4" fill="#fef08a"/>
        <g class="doodle-pendulum">
          <line x1="24" y1="6" x2="24" y2="12" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M24 12 L34.5 22.5 L24 33 L13.5 22.5 Z" fill="url(#${p}-ketupat)" stroke="#ecfccb" stroke-width="1.2" stroke-linejoin="round"/>
          <path d="M18.8 17.2 L29.2 27.8 M29.2 17.2 L18.8 27.8" stroke="#14532d" stroke-opacity="0.45" stroke-width="1.4"/>
          <path d="M22 33 L19 41 M26 33 L29 41" stroke="#bef264" stroke-width="2" stroke-linecap="round"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'kartini',
    name: 'Hari Kartini',
    shortName: 'Hari Kartini',
    dateHint: '21 April',
    badgeGlyph: '🌸',
    accentBg: 'linear-gradient(135deg, #db2777 0%, #be185d 55%, #92400e 100%)',
    pillClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-950/60 dark:text-fuchsia-300 dark:border-fuchsia-800/70',
    shadowColor: 'rgba(219, 39, 119, 0.35)',
    defaultGreeting: 'Selamat Hari Kartini! Habis gelap terbitlah terang bagi setiap karya inovatif.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-kartini`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ec4899"/>
            <stop offset="60%" stop-color="#be185d"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <g class="doodle-spin-slow" opacity="0.35">
          <path d="M24 6 V11 M24 37 V42 M6 24 H11 M37 24 H42 M11.3 11.3 L14.8 14.8 M33.2 33.2 L36.7 36.7 M36.7 11.3 L33.2 14.8 M14.8 33.2 L11.3 36.7" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
        </g>
        <g class="doodle-bloom">
          <ellipse cx="24" cy="15.5" rx="3.4" ry="5.5" fill="#fff1f2"/>
          <ellipse cx="24" cy="32.5" rx="3.4" ry="5.5" fill="#fff1f2"/>
          <ellipse cx="15.5" cy="24" rx="5.5" ry="3.4" fill="#ffe4e6"/>
          <ellipse cx="32.5" cy="24" rx="5.5" ry="3.4" fill="#ffe4e6"/>
          <ellipse cx="18" cy="18" rx="3.2" ry="5" transform="rotate(-45 18 18)" fill="#fce7f3"/>
          <ellipse cx="30" cy="30" rx="3.2" ry="5" transform="rotate(-45 30 30)" fill="#fce7f3"/>
          <ellipse cx="30" cy="18" rx="3.2" ry="5" transform="rotate(45 30 18)" fill="#fce7f3"/>
          <ellipse cx="18" cy="30" rx="3.2" ry="5" transform="rotate(45 18 30)" fill="#fce7f3"/>
          <circle cx="24" cy="24" r="4" fill="#fbbf24"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'waisak',
    name: 'Hari Raya Waisak',
    shortName: 'Waisak',
    dateHint: 'Purnama Waisak',
    badgeGlyph: '🏮',
    accentBg: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 55%, #d97706 100%)',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    shadowColor: 'rgba(217, 119, 6, 0.35)',
    defaultGreeting: 'Selamat Hari Raya Waisak! Semoga kedamaian & kebahagiaan senantiasa menyertai.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-waisak`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#3b0764"/>
            <stop offset="55%" stop-color="#6d28d9"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-twinkle" cx="10" cy="12" r="1.1" fill="#fef08a"/>
        <circle class="doodle-twinkle-delay" cx="38" cy="11" r="1.1" fill="#fde68a"/>
        <g class="doodle-lantern-rise">
          <path d="M19 14 H29 L27.5 24 H20.5 Z" fill="#fb923c" stroke="#fef08a" stroke-width="1"/>
          <ellipse cx="24" cy="24" rx="3.4" ry="1.2" fill="#fef08a"/>
        </g>
        <g class="doodle-lantern-rise-delay">
          <path d="M31.5 11 H38 L37 18 H32.5 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="0.9"/>
          <ellipse cx="34.7" cy="18" rx="2.2" ry="0.9" fill="#fef08a"/>
        </g>
        <path d="M13 36 C16 32.5 20.5 32.5 24 35.5 C27.5 32.5 32 32.5 35 36 C31 38.5 17 38.5 13 36 Z" fill="#f9a8d4" opacity="0.9"/>
        <path d="M19 35.5 C21 30.5 27 30.5 29 35.5" fill="#fce7f3"/>
      </svg>`;
    }
  },
  {
    id: 'idul_adha',
    name: 'Idul Adha',
    shortName: 'Idul Adha',
    dateHint: '10 Dzulhijjah',
    badgeGlyph: '🕌',
    accentBg: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 55%, #0f172a 100%)',
    pillClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
    shadowColor: 'rgba(37, 99, 235, 0.35)',
    defaultGreeting: 'Selamat Hari Raya Idul Adha! Semangat ketulusan, syukur, dan kebersamaan tim.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-idul_adha`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1d4ed8"/>
            <stop offset="60%" stop-color="#1e3a8a"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-twinkle" cx="12" cy="11" r="1.2" fill="#fde68a"/>
        <circle class="doodle-twinkle-delay" cx="37" cy="12" r="1.1" fill="#bfdbfe"/>
        <circle class="doodle-halo-pulse" cx="24" cy="24" r="11" fill="#fbbf24" opacity="0.18"/>
        <line x1="24" y1="10" x2="24" y2="15" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="24" cy="10" r="1.4" fill="#fde047"/>
        <path d="M16 25 C16 18.5 20 15 24 15 C28 15 32 18.5 32 25 Z" fill="#f8fafc"/>
        <rect x="14" y="25" width="20" height="11" rx="1.5" fill="#e2e8f0"/>
        <path d="M21.5 36 V31 C21.5 29.6 22.6 28.5 24 28.5 C25.4 28.5 26.5 29.6 26.5 31 V36 Z" fill="#1e3a8a"/>
        <rect x="10.5" y="19" width="2.8" height="17" rx="1" fill="#cbd5e1"/>
        <rect x="34.7" y="19" width="2.8" height="17" rx="1" fill="#cbd5e1"/>
      </svg>`;
    }
  },
  {
    id: 'independence',
    name: 'HUT Kemerdekaan RI',
    shortName: '17 Agustus RI',
    dateHint: '14 – 19 Agu',
    badgeGlyph: '🇮🇩',
    accentBg: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 48%, #1e293b 100%)',
    pillClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    shadowColor: 'rgba(220, 38, 38, 0.35)',
    defaultGreeting: 'Dirgahayu Republik Indonesia! Merdeka berinovasi & rilis berkualitas!',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-independence`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="55%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#450a0a"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <path class="doodle-star-pulse" d="M36 10 L37 12.2 L39.2 13.2 L37 14.2 L36 16.4 L35 14.2 L32.8 13.2 L35 12.2 Z" fill="#fde047"/>
        <circle class="doodle-twinkle-delay" cx="38" cy="34" r="1.2" fill="#fca5a5"/>
        <line x1="13" y1="10" x2="13" y2="39" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="13" cy="10" r="2" fill="#fbbf24"/>
        <g class="doodle-flag-1">
          <rect x="14.5" y="13" width="7" height="7" fill="#ef4444"/>
          <rect x="14.5" y="20" width="7" height="7" fill="#ffffff"/>
        </g>
        <g class="doodle-flag-2">
          <rect x="21.2" y="13" width="7.2" height="7" fill="#dc2626"/>
          <rect x="21.2" y="20" width="7.2" height="7" fill="#f1f5f9"/>
        </g>
        <g class="doodle-flag-3">
          <rect x="28.1" y="13" width="7.4" height="7" rx="1" fill="#b91c1c"/>
          <rect x="28.1" y="20" width="7.4" height="7" rx="1" fill="#e2e8f0"/>
        </g>
      </svg>`;
    }
  },
  {
    id: 'batik',
    name: 'Hari Batik Nasional',
    shortName: 'Hari Batik',
    dateHint: '2 Oktober',
    badgeGlyph: '🪷',
    accentBg: 'linear-gradient(135deg, #92400e 0%, #78350f 55%, #291205 100%)',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    shadowColor: 'rgba(180, 83, 9, 0.35)',
    defaultGreeting: 'Selamat Hari Batik Nasional! Bangga merajut karya digital warisan Nusantara.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-batik`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#92400e"/>
            <stop offset="60%" stop-color="#451a03"/>
            <stop offset="100%" stop-color="#271203"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle cx="9" cy="9" r="1.2" fill="#fcd34d" opacity="0.6"/>
        <circle cx="39" cy="9" r="1.2" fill="#fcd34d" opacity="0.6"/>
        <circle cx="9" cy="39" r="1.2" fill="#fcd34d" opacity="0.6"/>
        <circle cx="39" cy="39" r="1.2" fill="#fcd34d" opacity="0.6"/>
        <g class="doodle-spin-slow">
          <ellipse cx="24" cy="15" rx="4.2" ry="6.5" fill="#fbbf24" fill-opacity="0.28" stroke="#fde68a" stroke-width="1.4"/>
          <ellipse cx="24" cy="33" rx="4.2" ry="6.5" fill="#fbbf24" fill-opacity="0.28" stroke="#fde68a" stroke-width="1.4"/>
          <ellipse cx="15" cy="24" rx="6.5" ry="4.2" fill="#fbbf24" fill-opacity="0.28" stroke="#fde68a" stroke-width="1.4"/>
          <ellipse cx="33" cy="24" rx="6.5" ry="4.2" fill="#fbbf24" fill-opacity="0.28" stroke="#fde68a" stroke-width="1.4"/>
          <circle cx="24" cy="14" r="1.2" fill="#fef3c7"/>
          <circle cx="24" cy="34" r="1.2" fill="#fef3c7"/>
          <circle cx="14" cy="24" r="1.2" fill="#fef3c7"/>
          <circle cx="34" cy="24" r="1.2" fill="#fef3c7"/>
        </g>
        <path class="doodle-bloom" d="M24 19.5 L28.5 24 L24 28.5 L19.5 24 Z" fill="#fde047"/>
      </svg>`;
    }
  },
  {
    id: 'halloween',
    name: 'Halloween',
    shortName: 'Halloween',
    dateHint: '30 Okt – 1 Nov',
    badgeGlyph: '🎃',
    accentBg: 'linear-gradient(135deg, #4c1d95 0%, #3b0764 55%, #ea580c 100%)',
    pillClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70',
    shadowColor: 'rgba(234, 88, 12, 0.35)',
    defaultGreeting: 'Happy Halloween! Semoga sprint bebas dari bug misterius.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-halloween`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#3b0764"/>
            <stop offset="65%" stop-color="#4c1d95"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle cx="35" cy="14" r="5" fill="#fde68a" opacity="0.28"/>
        <path class="doodle-bat-fly" d="M28 12 Q31 9.5 34 12 Q37 9.5 40 12 Q37.5 14 34 13.3 Q30.5 14 28 12 Z" fill="#0f172a"/>
        <g class="doodle-float">
          <path d="M24 16 C24 14 25.5 13 27 13" stroke="#84cc16" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="24" cy="27" rx="11.5" ry="9" fill="#f97316"/>
          <ellipse cx="24" cy="27" rx="6.5" ry="9" fill="#fb923c"/>
          <g class="doodle-candle-flicker">
            <polygon points="18.5,25 21.5,25 20,22.2" fill="#fef08a"/>
            <polygon points="26.5,25 29.5,25 28,22.2" fill="#fef08a"/>
            <path d="M18.5 29 Q24 33 29.5 29 L28 31.5 Q24 33.8 20 31.5 Z" fill="#fef08a"/>
          </g>
        </g>
      </svg>`;
    }
  },
  {
    id: 'christmas',
    name: 'Natal & Holiday Season',
    shortName: 'Natal & Holiday',
    dateHint: '15 – 26 Des',
    badgeGlyph: '🎄',
    accentBg: 'linear-gradient(135deg, #065f46 0%, #0f766e 55%, #b91c1c 100%)',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    shadowColor: 'rgba(16, 185, 129, 0.35)',
    defaultGreeting: 'Selamat Menyambut Natal & Holiday Season! Tetap solid di akhir tahun.',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-christmas`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#064e3b"/>
            <stop offset="60%" stop-color="#0f766e"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
          <linearGradient id="${p}-tree" x1="24" y1="12" x2="24" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#4ade80"/>
            <stop offset="100%" stop-color="#15803d"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <circle class="doodle-snow-fall" cx="11" cy="14" r="1.2" fill="#ffffff" opacity="0.85"/>
        <circle class="doodle-snow-fall-delay" cx="37" cy="18" r="1.1" fill="#e0f2fe" opacity="0.8"/>
        <circle class="doodle-snow-fall-slow" cx="15" cy="27" r="1" fill="#ffffff" opacity="0.7"/>
        <rect x="21.5" y="34.5" width="5" height="5.5" rx="1" fill="#92400e"/>
        <path d="M24 13 L35 34.5 H13 Z" fill="url(#${p}-tree)"/>
        <path d="M24 12 L32.5 26 H15.5 Z" fill="#4ade80" opacity="0.9"/>
        <path d="M24 11 L29.5 19.5 H18.5 Z" fill="#86efac"/>
        <path class="doodle-star-pulse" d="M24 6.2 L25.3 9.1 L28.4 9.5 L26.1 11.6 L26.7 14.7 L24 13.2 L21.3 14.7 L21.9 11.6 L19.6 9.5 L22.7 9.1 Z" fill="#fde047"/>
        <circle class="doodle-twinkle" cx="21" cy="23.5" r="1.6" fill="#f43f5e"/>
        <circle class="doodle-twinkle-delay" cx="27" cy="24.5" r="1.6" fill="#fde047"/>
        <circle class="doodle-twinkle-delay" cx="19" cy="30.5" r="1.7" fill="#38bdf8"/>
        <circle class="doodle-twinkle" cx="28.5" cy="30.5" r="1.7" fill="#f43f5e"/>
      </svg>`;
    }
  },
  {
    id: 'celebration',
    name: 'Perayaan Spesial / Milestone',
    shortName: 'Perayaan Spesial',
    dateHint: 'Custom Milestone',
    badgeGlyph: '🚀',
    accentBg: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #db2777 100%)',
    pillClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-950/60 dark:text-fuchsia-300 dark:border-fuchsia-800/70',
    shadowColor: 'rgba(192, 38, 211, 0.35)',
    defaultGreeting: 'Selamat atas pencapaian & rilis sprint tim AXISNET!',
    renderSvg: (slotKey) => {
      const p = `doodle-${slotKey}-celebration`;
      return `<svg viewBox="0 0 48 48" class="w-full h-full block" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${p}-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#4f46e5"/>
            <stop offset="55%" stop-color="#7c3aed"/>
            <stop offset="100%" stop-color="#db2777"/>
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#${p}-bg)"/>
        <g class="doodle-burst-1">
          <circle cx="11" cy="13" r="1.4" fill="#fde047"/>
          <circle cx="37" cy="14" r="1.5" fill="#67e8f9"/>
          <circle cx="36" cy="35" r="1.3" fill="#f9a8d4"/>
        </g>
        <g class="doodle-rocket-hover">
          <path d="M24 10 C29 14.5 30.5 22 29.5 28.5 H18.5 C17.5 22 19 14.5 24 10 Z" fill="#ffffff"/>
          <circle cx="24" cy="20" r="3" fill="#38bdf8" stroke="#4f46e5" stroke-width="1.2"/>
          <path d="M18.5 24.5 L14 29.5 L19 28.5 Z" fill="#f43f5e"/>
          <path d="M29.5 24.5 L34 29.5 L29 28.5 Z" fill="#f43f5e"/>
          <path class="doodle-candle-flicker" d="M21.2 29 L24 38.5 L26.8 29 Z" fill="#fde047"/>
        </g>
      </svg>`;
    }
  }
];

const THEME_BY_ID = new Map(BRAND_DOODLE_THEMES.map((t) => [t.id, t]));
const HOLIDAY_BY_ID = new Map(HOLIDAY_SCHEDULE.map((h) => [h.id, h]));

export function getBrandDoodleTheme(themeId) {
  return THEME_BY_ID.get(themeId) || BRAND_DOODLE_THEMES[0];
}

function getHolidayWindowIsoRanges(rule, year) {
  if (rule.type === 'fixed_wrap') {
    return [
      [`${year - 1}-${rule.startMmDd}`, `${year}-${rule.endMmDd}`],
      [`${year}-${rule.startMmDd}`, `${year + 1}-${rule.endMmDd}`]
    ];
  }
  if (rule.type === 'fixed') {
    return [[`${year}-${rule.startMmDd}`, `${year}-${rule.endMmDd}`]];
  }
  if (rule.type === 'movable' && rule.ranges) {
    const pair = rule.ranges[year] || rule.ranges[String(year)];
    if (Array.isArray(pair) && pair.length === 2) {
      return [[`${year}-${pair[0]}`, `${year}-${pair[1]}`]];
    }
  }
  return [];
}

function formatMovableWindowLabel(rule, year) {
  if (rule.windowLabel) return rule.windowLabel;
  const pair = rule.ranges?.[year] || rule.ranges?.[String(year)];
  if (!pair) return getBrandDoodleTheme(rule.id).dateHint;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const [sm, sd] = pair[0].split('-').map(Number);
  const [em, ed] = pair[1].split('-').map(Number);
  if (sm === em) return `${sd} – ${ed} ${monthNames[sm - 1]}`;
  return `${sd} ${monthNames[sm - 1]} – ${ed} ${monthNames[em - 1]}`;
}

export function resolveHolidayTheme(date = new Date()) {
  const jakartaDate = getJakartaDateParts(date);
  let matchedRule = null;

  for (const rule of HOLIDAY_SCHEDULE) {
    const ranges = getHolidayWindowIsoRanges(rule, jakartaDate.year);
    const inRange = ranges.some(([startIso, endIso]) => jakartaDate.iso >= startIso && jakartaDate.iso <= endIso);
    if (!inRange) continue;
    if (!matchedRule || rule.priority > matchedRule.priority) {
      matchedRule = rule;
    }
  }

  if (!matchedRule) {
    const fallbackTheme = getBrandDoodleTheme('default');
    return {
      theme: fallbackTheme,
      greeting: fallbackTheme.defaultGreeting,
      shortLabel: fallbackTheme.shortName,
      windowLabel: fallbackTheme.dateHint,
      isHoliday: false,
      jakartaDate
    };
  }

  const theme = getBrandDoodleTheme(matchedRule.id);
  const greeting = matchedRule.getGreeting ? matchedRule.getGreeting(jakartaDate) : theme.defaultGreeting;
  return {
    theme,
    greeting,
    shortLabel: theme.shortName,
    windowLabel: formatMovableWindowLabel(matchedRule, jakartaDate.year),
    isHoliday: true,
    jakartaDate
  };
}

export function renderDoodleSvg(themeId, slotKey = 'default') {
  return getBrandDoodleTheme(themeId).renderSvg(slotKey);
}

function readStorage(key, fallback = '') {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const val = localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch (e) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, String(value));
  } catch (e) {}
}

function getQueryDoodleOverride() {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return '';
    const params = new URLSearchParams(window.location.search);
    const val = (params.get('doodle') || '').trim();
    return THEME_BY_ID.has(val) ? val : '';
  } catch (e) {
    return '';
  }
}

function isReducedMotionEnabled() {
  const saved = readStorage(STORAGE_MOTION_KEY, '');
  if (saved === '1') return true;
  if (saved === '0') return false;
  try {
    return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    return false;
  }
}

const syncConfig = {
  canEdit: null,
  onChange: null
};

function canModifyBrandDoodle() {
  if (typeof syncConfig.canEdit === 'function') {
    try { return Boolean(syncConfig.canEdit()); } catch (e) { return false; }
  }
  return true;
}

export function configureBrandDoodleSync(options = {}) {
  if ('canEdit' in options) {
    syncConfig.canEdit = typeof options.canEdit === 'function' ? options.canEdit : null;
  }
  if ('onChange' in options) {
    syncConfig.onChange = typeof options.onChange === 'function' ? options.onChange : null;
  }
}

export function getBrandDoodleSnapshot() {
  const savedMode = readStorage(STORAGE_MODE_KEY, 'auto');
  return {
    doodleMode: savedMode !== 'auto' && THEME_BY_ID.has(savedMode) ? savedMode : 'auto',
    doodleCustomNote: readStorage(STORAGE_NOTE_KEY, '').slice(0, 80),
    doodleReducedMotion: isReducedMotionEnabled()
  };
}

export function applyGlobalBrandDoodleConfig(config) {
  if (!config || typeof config !== 'object') return applyBrandDoodle({ animateSwap: false });
  if (typeof config.doodleMode === 'string' && (config.doodleMode === 'auto' || THEME_BY_ID.has(config.doodleMode))) {
    writeStorage(STORAGE_MODE_KEY, config.doodleMode);
  }
  if (typeof config.doodleCustomNote === 'string') {
    writeStorage(STORAGE_NOTE_KEY, config.doodleCustomNote.slice(0, 80));
  }
  if (typeof config.doodleReducedMotion === 'boolean') {
    writeStorage(STORAGE_MOTION_KEY, config.doodleReducedMotion ? '1' : '0');
  }
  return applyBrandDoodle({ animateSwap: false });
}

function getCustomCelebrationNote() {
  return readStorage(STORAGE_NOTE_KEY, '').trim().slice(0, 80);
}

function getActiveDoodleState() {
  const autoResolved = resolveHolidayTheme(new Date());
  const savedMode = readStorage(STORAGE_MODE_KEY, 'auto');
  const queryOverride = getQueryDoodleOverride();
  const hasSavedOverride = savedMode !== 'auto' && THEME_BY_ID.has(savedMode);

  let modeType = 'auto';
  let theme = autoResolved.theme;
  let greeting = autoResolved.greeting;
  let windowLabel = autoResolved.windowLabel;

  if (hasSavedOverride) {
    modeType = 'manual';
    theme = getBrandDoodleTheme(savedMode);
    const holidayRule = HOLIDAY_BY_ID.get(theme.id);
    if (theme.id === autoResolved.theme.id) {
      greeting = autoResolved.greeting;
      windowLabel = autoResolved.windowLabel;
    } else if (holidayRule?.getGreeting) {
      greeting = holidayRule.getGreeting(autoResolved.jakartaDate);
      windowLabel = formatMovableWindowLabel(holidayRule, autoResolved.jakartaDate.year);
    } else {
      greeting = theme.defaultGreeting;
      windowLabel = theme.dateHint;
    }
  } else if (queryOverride) {
    modeType = 'url';
    theme = getBrandDoodleTheme(queryOverride);
    const holidayRule = HOLIDAY_BY_ID.get(theme.id);
    greeting = holidayRule?.getGreeting ? holidayRule.getGreeting(autoResolved.jakartaDate) : theme.defaultGreeting;
    windowLabel = holidayRule ? formatMovableWindowLabel(holidayRule, autoResolved.jakartaDate.year) : theme.dateHint;
  }

  if (theme.id === 'celebration') {
    const customNote = getCustomCelebrationNote();
    if (customNote) greeting = customNote;
  }

  return {
    modeType,
    savedMode: hasSavedOverride ? savedMode : 'auto',
    theme,
    greeting,
    windowLabel,
    autoResolved,
    reducedMotion: isReducedMotionEnabled()
  };
}

function applySwapPop(el) {
  if (!el?.classList) return;
  el.classList.remove('doodle-swap-pop');
  try {
    void el.offsetWidth;
  } catch (e) {}
  el.classList.add('doodle-swap-pop');
}

function updateMotionAttribute(reduced) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  if (reduced) {
    document.documentElement.setAttribute('data-doodle-motion', 'reduced');
  } else {
    document.documentElement.removeAttribute('data-doodle-motion');
  }
}

export function applyBrandDoodle(options = {}) {
  if (typeof document === 'undefined') return null;

  const state = getActiveDoodleState();
  const { theme, greeting, windowLabel, autoResolved, reducedMotion, modeType } = state;
  const animateSwap = Boolean(options.animateSwap);
  const isSpecial = theme.id !== 'default';

  updateMotionAttribute(reducedMotion);

  const canvasMap = [
    ['loadingBrandLogoCanvas', 'loading'],
    ['authBrandLogoCanvas', 'auth'],
    ['headerBrandLogoCanvas', 'header'],
    ['doodlePopoverPreview', 'preview']
  ];
  for (const [id, slot] of canvasMap) {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = renderDoodleSvg(theme.id, slot);
      if (animateSwap) applySwapPop(el);
    }
  }

  const labelText = `${theme.name} — ${greeting}`;
  for (const btnId of ['headerBrandLogoBtn', 'authBrandLogoBtn']) {
    const btn = document.getElementById(btnId);
    if (!btn) continue;
    btn.title = labelText;
    btn.setAttribute('aria-label', labelText);
    btn.style.boxShadow = `0 8px 18px -6px ${theme.shadowColor}`;
  }

  for (const dotId of ['headerBrandLogoDot', 'authBrandLogoDot']) {
    const dot = document.getElementById(dotId);
    if (dot) dot.classList.toggle('hidden', !isSpecial);
  }

  const headerCaption = document.getElementById('headerHolidayCaption');
  if (headerCaption) {
    headerCaption.classList.toggle('hidden', !isSpecial);
    if (isSpecial) {
      headerCaption.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap truncate max-w-[260px] ${theme.pillClass}`;
      headerCaption.innerHTML = `<span>${escapeHtml(theme.badgeGlyph)}</span><span>${escapeHtml(theme.shortName)}</span>`;
      headerCaption.title = greeting;
    }
  }

  const authCaption = document.getElementById('authHolidayCaption');
  if (authCaption) {
    authCaption.classList.toggle('hidden', !isSpecial);
    if (isSpecial) {
      authCaption.innerHTML = `<span class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-white border border-white/20"><span>${escapeHtml(theme.badgeGlyph)}</span><span>${escapeHtml(theme.shortName)}</span></span>`;
      authCaption.title = greeting;
    }
  }

  const heroEl = document.getElementById('doodlePopoverHero');
  if (heroEl) heroEl.style.background = theme.accentBg;

  const badgeEl = document.getElementById('doodlePopoverModeBadge');
  if (badgeEl) {
    if (modeType === 'auto') {
      badgeEl.textContent = autoResolved.isHoliday ? 'Auto • Hari Besar WIB' : 'Auto • Harian WIB';
    } else if (modeType === 'url') {
      badgeEl.textContent = 'Preview URL';
    } else {
      badgeEl.textContent = 'Mode Manual';
    }
  }

  const titleEl = document.getElementById('doodlePopoverTitle');
  if (titleEl) titleEl.textContent = `${theme.badgeGlyph} ${theme.name}`;

  const greetingEl = document.getElementById('doodlePopoverGreeting');
  if (greetingEl) greetingEl.textContent = greeting;

  const dateEl = document.getElementById('doodlePopoverDateInfo');
  if (dateEl) {
    dateEl.textContent = `Kalender WIB: ${autoResolved.jakartaDate.iso} • ${windowLabel}`;
  }

  const customRow = document.getElementById('doodleCustomRow');
  if (customRow) customRow.classList.toggle('hidden', theme.id !== 'celebration');

  const customInp = document.getElementById('doodleCustomNoteInput');
  if (customInp && customInp.value !== getCustomCelebrationNote()) {
    customInp.value = getCustomCelebrationNote();
  }

  const gridEl = document.getElementById('doodleThemeGrid');
  if (gridEl) {
    const prevScroll = gridEl.scrollTop || 0;
    gridEl.innerHTML = BRAND_DOODLE_THEMES.map((item) => {
      const isActive = item.id === theme.id;
      const isAutoToday = autoResolved.theme.id === item.id;
      const activeCls = isActive
        ? 'border-axis-500 bg-axis-50/90 dark:bg-axis-950/50 text-axis-800 dark:text-axis-200 ring-1 ring-axis-500/40'
        : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200';
      return `<button type="button" data-doodle-id="${escapeHtml(item.id)}" onclick="event.stopPropagation(); selectBrandDoodleTheme('${escapeHtml(item.id)}')" class="flex items-center gap-2 p-1.5 rounded-xl border text-left transition cursor-pointer ${activeCls}">
        <span class="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-sm shadow-sm text-white" style="background:${item.accentBg}">${escapeHtml(item.badgeGlyph)}</span>
        <span class="min-w-0 flex-1">
          <span class="block text-[11px] font-bold truncate">${escapeHtml(item.shortName)}</span>
          <span class="block text-[9px] text-slate-400 dark:text-slate-400 truncate">${isAutoToday ? '● Aktif Hari Ini' : escapeHtml(item.dateHint)}</span>
        </span>
      </button>`;
    }).join('');
    gridEl.scrollTop = prevScroll;
  }

  const resetBtn = document.getElementById('doodleResetAutoBtn');
  if (resetBtn) {
    resetBtn.disabled = modeType === 'auto';
    resetBtn.classList.toggle('opacity-50', modeType === 'auto');
    resetBtn.textContent = modeType === 'auto' ? 'Auto Aktif ✓' : 'Auto (Kalender WIB)';
  }

  const motionBtn = document.getElementById('doodleMotionToggleBtn');
  if (motionBtn) {
    motionBtn.textContent = reducedMotion ? 'Motion: Off' : 'Motion: On';
    motionBtn.setAttribute('aria-pressed', reducedMotion ? 'true' : 'false');
  }

  return state;
}

function positionBrandDoodlePopover(triggerEl, source = 'profile') {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const pop = document.getElementById('brandDoodlePopover');
  if (!pop) return;

  let anchoredToProfile = source === 'profile';
  let rect = triggerEl?.getBoundingClientRect ? triggerEl.getBoundingClientRect() : null;
  if (!rect || (rect.width === 0 && rect.height === 0)) {
    const profileBtn = document.getElementById('profileBtn');
    const profileRect = profileBtn?.getBoundingClientRect ? profileBtn.getBoundingClientRect() : null;
    if (profileRect && (profileRect.width > 0 || profileRect.height > 0)) {
      rect = profileRect;
      anchoredToProfile = true;
    } else {
      rect = {
        left: 16,
        right: window.innerWidth - 16,
        bottom: 56
      };
    }
  }

  const popWidth = Math.min(340, Math.max(260, window.innerWidth - 24));
  const preferredLeft = anchoredToProfile ? (rect.right - popWidth) : rect.left;
  const left = Math.max(12, Math.min(preferredLeft, window.innerWidth - popWidth - 12));

  pop.style.width = `${popWidth}px`;
  pop.style.left = `${left}px`;
  pop.style.top = `${Math.round(rect.bottom + 10)}px`;

  // Clamp bottom if viewport is short
  const popHeight = pop.offsetHeight || 420;
  if (rect.bottom + 10 + popHeight > window.innerHeight - 12) {
    const adjustedTop = Math.max(12, window.innerHeight - popHeight - 12);
    pop.style.top = `${adjustedTop}px`;
  }
}

export function closeBrandDoodlePopover() {
  if (typeof document === 'undefined') return;
  const pop = document.getElementById('brandDoodlePopover');
  if (pop) pop.classList.add('hidden');
  for (const id of ['brandDoodleProfileBtn', 'headerBrandLogoBtn', 'authBrandLogoBtn']) {
    const btn = document.getElementById(id);
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
}

function toggleBrandDoodlePopover(event, source = 'profile') {
  if (event?.stopPropagation) event.stopPropagation();
  if (typeof document === 'undefined') return;
  if (!canModifyBrandDoodle()) {
    closeBrandDoodlePopover();
    return;
  }

  const pop = document.getElementById('brandDoodlePopover');
  if (!pop) return;

  window.closeUiStudioPopover?.();
  const lp = document.getElementById('liveVisitorsPopover');
  if (lp) lp.classList.add('hidden');
  const pp = document.getElementById('profilePopover');
  if (pp) pp.classList.add('hidden');

  const isCurrentlyHidden = pop.classList.contains('hidden');
  if (!isCurrentlyHidden) {
    closeBrandDoodlePopover();
    return;
  }

  applyBrandDoodle({ animateSwap: false });
  pop.classList.remove('hidden', 'doodle-popover-enter');
  try {
    void pop.offsetWidth;
  } catch (e) {}
  pop.classList.add('doodle-popover-enter');

  const fallbackBtnId = source === 'profile'
    ? 'brandDoodleProfileBtn'
    : (source === 'auth' ? 'authBrandLogoBtn' : 'headerBrandLogoBtn');
  const triggerEl = event?.currentTarget || document.getElementById(fallbackBtnId);
  positionBrandDoodlePopover(triggerEl, source);
  if (triggerEl) {
    triggerEl.setAttribute('aria-expanded', 'true');
  }
}

function selectBrandDoodleTheme(themeId) {
  if (!canModifyBrandDoodle() || !THEME_BY_ID.has(themeId)) return;
  writeStorage(STORAGE_MODE_KEY, themeId);
  applyBrandDoodle({ animateSwap: true });
  syncConfig.onChange?.(getBrandDoodleSnapshot(), { debounced: false });
  if (themeId === 'celebration' && typeof document !== 'undefined') {
    const inp = document.getElementById('doodleCustomNoteInput');
    if (inp) setTimeout(() => inp.focus(), 40);
  }
}

function resetBrandDoodleAuto() {
  if (!canModifyBrandDoodle()) return;
  writeStorage(STORAGE_MODE_KEY, 'auto');
  applyBrandDoodle({ animateSwap: true });
  syncConfig.onChange?.(getBrandDoodleSnapshot(), { debounced: false });
}

function saveBrandDoodleCustomNote(value) {
  if (!canModifyBrandDoodle()) return;
  const clean = String(value ?? '').slice(0, 80);
  writeStorage(STORAGE_NOTE_KEY, clean);
  const currentMode = readStorage(STORAGE_MODE_KEY, 'auto');
  if (currentMode === 'celebration') {
    applyBrandDoodle({ animateSwap: false });
  }
  syncConfig.onChange?.(getBrandDoodleSnapshot(), { debounced: true });
}

function toggleBrandDoodleMotion() {
  if (!canModifyBrandDoodle()) return;
  const next = !isReducedMotionEnabled();
  writeStorage(STORAGE_MOTION_KEY, next ? '1' : '0');
  applyBrandDoodle({ animateSwap: false });
  syncConfig.onChange?.(getBrandDoodleSnapshot(), { debounced: false });
}

if (typeof window !== 'undefined') {
  window.toggleBrandDoodlePopover = toggleBrandDoodlePopover;
  window.closeBrandDoodlePopover = closeBrandDoodlePopover;
  window.selectBrandDoodleTheme = selectBrandDoodleTheme;
  window.resetBrandDoodleAuto = resetBrandDoodleAuto;
  window.saveBrandDoodleCustomNote = saveBrandDoodleCustomNote;
  window.toggleBrandDoodleMotion = toggleBrandDoodleMotion;
  window.applyBrandDoodle = applyBrandDoodle;
  window.configureBrandDoodleSync = configureBrandDoodleSync;
  window.applyGlobalBrandDoodleConfig = applyGlobalBrandDoodleConfig;
  window.getBrandDoodleSnapshot = getBrandDoodleSnapshot;
}

if (typeof document !== 'undefined') {
  const initDoodle = () => {
    applyBrandDoodle({ animateSwap: false });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDoodle);
  } else {
    initDoodle();
  }

  document.addEventListener('click', (e) => {
    const pop = document.getElementById('brandDoodlePopover');
    if (!pop || pop.classList.contains('hidden')) return;
    const profileBtn = document.getElementById('brandDoodleProfileBtn');
    const headerBtn = document.getElementById('headerBrandLogoBtn');
    const authBtn = document.getElementById('authBrandLogoBtn');
    const headerCap = document.getElementById('headerHolidayCaption');
    const authCap = document.getElementById('authHolidayCaption');
    const t = e.target;
    if (
      pop.contains(t)
      || profileBtn?.contains(t)
      || headerBtn?.contains(t)
      || authBtn?.contains(t)
      || headerCap?.contains(t)
      || authCap?.contains(t)
    ) {
      return;
    }
    closeBrandDoodlePopover();
  });

  // Refresh automatically every 15 minutes so midnight WIB date rollover switches themes seamlessly
  if (typeof setInterval === 'function') {
    const refreshTimer = setInterval(() => {
      const mode = readStorage(STORAGE_MODE_KEY, 'auto');
      if (mode === 'auto') applyBrandDoodle({ animateSwap: false });
    }, 15 * 60 * 1000);
    if (typeof refreshTimer?.unref === 'function') refreshTimer.unref();
  }
}
