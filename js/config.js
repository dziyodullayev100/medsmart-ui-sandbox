// ============================================================
// config.js — MedSmart AI Engine Frontend Config
// ============================================================

const CONFIG = {
  // Auto-detect environment
  IS_PRODUCTION: window.location.hostname !== 'localhost'
               && window.location.hostname !== '127.0.0.1'
               && window.location.protocol !== 'file:',
  
  // Backend URLs (production uses relative same-origin paths: /api/... via Caddy proxy)
  BACKEND_URL_PROD: '',
  BACKEND_URL_DEV: 'http://localhost:3000',
  
  get BASE_URL() {
    if (this.IS_PRODUCTION) {
      return this.BACKEND_URL_PROD;
    }
    const devStaticPorts = ['5500', '5501', '5173', '8000'];
    if (
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
      && window.location.origin
      && !devStaticPorts.includes(window.location.port)
    ) {
      return window.location.origin;
    }
    return this.BACKEND_URL_DEV;
  },

  get BACKEND_URL() {
    return this.BASE_URL;
  },

  get AI_ENGINE_URL() {
    return this.BASE_URL;
  },

  API_PREFIX:  '/api',

  // Smart fallback
  MOCK_MODE:     false,
  MOCK_DELAY_MS: 1200,

  ENDPOINTS: {
    REGISTER:        '/api/auth/register',
    LOGIN:           '/api/auth/login',
    LOGOUT:          '/api/auth/logout',
    REFRESH_TOKEN:   '/api/auth/refresh-token',
    ME:              '/api/auth/me',
    CHANGE_PASSWORD: '/api/auth/change-password',
    PROFILE:         '/api/users/profile',
    DELETE_ACCOUNT:  '/api/users/account',
    DATA:            '/api/data',
    ANALYZE:         '/api/ai/analyze',
    SEASONAL:        '/api/ai/seasonal',
    PROGRESSION:     '/api/ai/progression',
    AI_HEALTH:       '/api/ai/health',
    AI_STATS:        '/api/ai/stats',
    UPLOAD_FILE:     '/api/upload/file',
    UPLOAD_PROCESS:  '/api/upload/process',
    TEMPLATE:        '/api/upload/template',
    HISTORY:         '/api/history',
    HISTORY_STATS:   '/api/history/stats',
    DOCTOR_STATS:    '/api/doctor/stats',
    DOCTOR_PATIENTS: '/api/doctor/patients',
    HEALTH:          '/health',
  },

  PAGES: {
    INDEX:      'index.html',
    LOGIN:      'login.html',
    REGISTER:   'register.html',
    DASHBOARD:       'dashboard.html',
    ADMIN_DASHBOARD: 'admin-dashboard.html',
    DATA_INPUT:      'data-input.html',
    FILE_UPLOAD:     'file-upload.html',
    RESULTS:         'ai-results.html',
    HISTORY:         'history.html',
  },

  // ── Session helpers ─────────────────────────────────────────
  getUser() {
    try { return JSON.parse(sessionStorage.getItem('user') || 'null'); }
    catch { return null; }
  },
  isLoggedIn() {
    return !!localStorage.getItem('refreshToken');
  },
  redirectToLogin() {
    window.location.href = this.PAGES.LOGIN;
  },

  // ── URL builder ─────────────────────────────────────────────
  getUrl(endpointKey) {
    return this.BASE_URL + (this.ENDPOINTS[endpointKey] || '');
  },

  // ── Smart backend detection ──────────────────────────────────
  async getBaseUrl() {
    try {
      const base = this.BASE_URL;
      const res = await fetch(`${base}/health`,
        { signal: AbortSignal.timeout(2000) });
      if (res.ok) return base;
    } catch {}
    return 'MOCK';
  },

  // ── Season helpers ───────────────────────────────────────────
  detectSeason() {
    const m = new Date().getMonth() + 1;
    if ([12,1,2].includes(m))  return 'Winter';
    if ([3,4,5].includes(m))   return 'Spring';
    if ([6,7,8].includes(m))   return 'Summer';
    return 'Autumn';
  },
  monthToSeason(month) {
    const m = +month;
    if ([12,1,2].includes(m))  return 'Winter';
    if ([3,4,5].includes(m))   return 'Spring';
    if ([6,7,8].includes(m))   return 'Summer';
    return 'Autumn';
  },

  // ── Disease / Symptom lists ──────────────────────────────────
  DISEASES: [
    { uz: 'Qandli diabet',         en: 'Diabetes'         },
    { uz: 'Arterial gipertenziya',  en: 'Hypertension'     },
    { uz: 'Bronxial astma',         en: 'Bronchial Asthma' },
    { uz: 'Allergiya',              en: 'Allergy'          },
    { uz: 'Gripp',                  en: 'Influenza'        },
    { uz: 'Yurak kasalligi',        en: 'Heart Disease'    },
    { uz: 'Insult',                 en: 'Stroke'           },
    { uz: 'Semizlik',               en: 'Obesity'          },
  ],

  SYMPTOMS: [
    { uz: 'Bosh og\'rig\'i',        en: 'Headache',            emergency: false },
    { uz: 'Isitma',                 en: 'Fever',               emergency: false },
    { uz: 'Yo\'tal',                en: 'Cough',               emergency: false },
    { uz: 'Nafas qisishi',         en: 'Shortness of breath', emergency: true  },
    { uz: 'Ko\'ngil aynish',        en: 'Nausea',              emergency: false },
    { uz: 'Holsizlik',              en: 'Fatigue',             emergency: false },
    { uz: 'Ko\'krak og\'rig\'i',    en: 'Chest pain',          emergency: true  },
    { uz: 'Bosh aylanishi',         en: 'Dizziness',           emergency: false },
    { uz: 'Yurak tez urishi',       en: 'Heart palpitations',  emergency: true  },
    { uz: 'Hushini yo\'qotdi',      en: 'Unconscious',         emergency: true  },
    { uz: 'Qorin og\'rig\'i',       en: 'Abdominal pain',      emergency: false },
    { uz: 'Orqa og\'rig\'i',        en: 'Back pain',           emergency: false },
    { uz: 'Burun oqishi',           en: 'Runny nose',          emergency: false },
    { uz: 'Tomoq og\'rig\'i',       en: 'Sore throat',         emergency: false },
  ],  
};

Object.freeze(CONFIG.ENDPOINTS);
Object.freeze(CONFIG.PAGES);
window.CONFIG = CONFIG;

// ── Universal HTML Sanitizer (XSS Prevention) ────────────────
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
if (typeof window !== 'undefined') {
  window.escapeHtml = escapeHtml;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports.escapeHtml = escapeHtml;
}

