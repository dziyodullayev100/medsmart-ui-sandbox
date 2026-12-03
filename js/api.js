// ============================================================
// api.js — MedSmart Central API Manager
// ============================================================

const api = (() => {

  /* ── Spinner ──────────────────────────────────────────────── */
  let _spinnerCount = 0;
  const _showSpinner = () => {
    _spinnerCount++;
    let el = document.getElementById('global-spinner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'global-spinner';
      el.style.cssText = 'position:fixed;top:16px;right:16px;z-index:9999;background:var(--primary,#1a56db);color:#fff;padding:8px 16px;border-radius:8px;font-size:13px;display:flex;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(0,0,0,0.15)';
      el.innerHTML = '<span style="display:inline-block;width:14px;height:14px;border:2px solid #fff;border-top-color:transparent;border-radius:50%;animation:spin 0.7s linear infinite"></span> Yuklanmoqda...';
      if (!document.getElementById('spin-style')) {
        const s = document.createElement('style');
        s.id = 'spin-style';
        s.textContent = '@keyframes spin{to{transform:rotate(360deg)}}';
        document.head.appendChild(s);
      }
      document.body.appendChild(el);
    }
    el.style.display = 'flex';
  };

  const _hideSpinner = () => {
    _spinnerCount = Math.max(0, _spinnerCount - 1);
    if (_spinnerCount === 0) {
      const el = document.getElementById('global-spinner');
      if (el) el.style.display = 'none';
    }
  };

  /* ── Toast ────────────────────────────────────────────────── */
  const showToast = (message, type = 'error') => {
    const colors = { error: '#e02424', success: '#0e9f6e', warning: '#ff8800', info: '#1a56db' };
    const toast = document.createElement('div');
    toast.style.cssText = `position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:10000;background:${colors[type] || colors.error};color:#fff;padding:12px 24px;border-radius:10px;font-size:14px;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,0.20);max-width:400px;text-align:center;animation:fadeInUp 0.3s ease`;
    toast.textContent = message;
    if (!document.getElementById('toast-anim-style')) {
      const s = document.createElement('style');
      s.id = 'toast-anim-style';
      s.textContent = '@keyframes fadeInUp{from{opacity:0;transform:translateX(-50%) translateY(16px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}';
      document.head.appendChild(s);
    }
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  };

  /* ── Core request ─────────────────────────────────────────── */
  const request = async (method, endpoint, body = null, options = {}) => {
    const isFormData = body instanceof FormData;
    let url;
    if (/^https?:\/\//i.test(endpoint)) {
      url = endpoint;
    } else {
      const base = (options.baseUrl || CONFIG.BASE_URL).replace(/\/+$/, '');
      const path = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
      url = base + path;
    }

    // Get valid token
    let token = null;
    try {
      token = await auth.getValidToken();
    } catch { }

    const headers = {};
    if (!isFormData) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = 'Bearer ' + token;

    const fetchOpts = {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    };

    if (!options.silent) _showSpinner();
    try {
      let res = await fetch(url, fetchOpts);

      // 401 → try token refresh once
      if (res.status === 401) {
        const newToken = await auth.forceRefresh();
        if (newToken) {
          headers['Authorization'] = 'Bearer ' + newToken;
          res = await fetch(url, { ...fetchOpts, headers });
        } else {
          auth.logout();
          return null;
        }
      }

      let data;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        data = await res.json();
      } else {
        // Binary (template download)
        return { ok: res.ok, blob: await res.blob() };
      }

      if (!res.ok) {
        if (!options.silent) showToast(data?.message || 'Xatolik yuz berdi', 'error');
        if (options.returnError) {
          return {
            success: false,
            status: res.status,
            message: data?.message || 'Xatolik yuz berdi',
            error: data?.error || null,
          };
        }
        return null;
      }

      return data;

    } catch (err) {
      if (options.useMock) return _getMock(endpoint);
      if (!options.silent) showToast('Server bilan aloqa yo\'q. Backend ishlaydimi?', 'error');
      return null;
    } finally {
      if (!options.silent) _hideSpinner();
    }
  };

  /* ── Mock fallback data ───────────────────────────────────── */
  const _getMock = (endpoint) => {
    if (endpoint.includes('stats')) return { success: true, data: { totalAnalyses: 0, highRiskCount: 0, averageRiskScore: null, lastAnalysis: null, currentRiskLevel: 'LOW' } };
    if (endpoint.includes('history')) return { success: true, data: { data: [], pagination: { totalItems: 0, totalPages: 0, currentPage: 1, limit: 10 } } };
    return null;
  };

  /* ── AUTH ─────────────────────────────────────────────────── */
  const authApi = {
    login: (email, password) => request('POST', CONFIG.ENDPOINTS.LOGIN, { email, password }, { silent: true }),
    register: (data) => request('POST', CONFIG.ENDPOINTS.REGISTER, data, { silent: true }),
    logout: () => request('POST', CONFIG.ENDPOINTS.LOGOUT, { refreshToken: localStorage.getItem('refreshToken') }, { silent: true }),
    me: () => request('GET', CONFIG.ENDPOINTS.ME),
    refreshToken: () => request('POST', CONFIG.ENDPOINTS.REFRESH_TOKEN, { refreshToken: localStorage.getItem('refreshToken') }, { silent: true }),
    changePassword: (currentPassword, newPassword) => request('POST', CONFIG.ENDPOINTS.CHANGE_PASSWORD, { currentPassword, newPassword }),
  };

  /* ── DATA ─────────────────────────────────────────────────── */
  const data = {
    save: (payload) => request('POST', CONFIG.ENDPOINTS.DATA, payload),
    list: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return request('GET', CONFIG.ENDPOINTS.DATA + (q ? '?' + q : ''));
    },
    get: (id) => request('GET', CONFIG.ENDPOINTS.DATA + '/' + id),
    delete: (id) => request('DELETE', CONFIG.ENDPOINTS.DATA + '/' + id),
  };

  /* ── AI ───────────────────────────────────────────────────── */
  const ai = {
    analyze: (userDataId) => request('POST', CONFIG.ENDPOINTS.ANALYZE, { userDataId }),
    health: () => request('GET', CONFIG.ENDPOINTS.AI_HEALTH, null, { silent: true }),
    stats: () => request('GET', CONFIG.ENDPOINTS.AI_STATS, null, { silent: true }),
  };

  /* ── HISTORY ──────────────────────────────────────────────── */
  const history = {
    list: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return request('GET', CONFIG.ENDPOINTS.HISTORY + (q ? '?' + q : ''));
    },
    stats: () => request('GET', CONFIG.ENDPOINTS.HISTORY_STATS),
    get: (id) => request('GET', CONFIG.ENDPOINTS.HISTORY + '/' + id),
    delete: (id) => request('DELETE', CONFIG.ENDPOINTS.HISTORY + '/' + id),
    system: {
      stats: () => request('GET', CONFIG.ENDPOINTS.ADMIN_STATS),
      users: () => request('GET', CONFIG.ENDPOINTS.ADMIN_USERS),
      recentAnalyses: () => request('GET', CONFIG.ENDPOINTS.ADMIN_RECENT),
    },
    doctor: {
      stats: (opts = {}) => request('GET', CONFIG.ENDPOINTS.DOCTOR_STATS || '/api/doctor/stats', null, { returnError: true, ...opts }),
      patients: (opts = {}) => request('GET', CONFIG.ENDPOINTS.DOCTOR_PATIENTS || '/api/doctor/patients', null, { returnError: true, ...opts }),
      patientDetail: (id, opts = {}) => request('GET', `/api/doctor/patient/${encodeURIComponent(id)}`, null, { returnError: true, ...opts }),
      saveNote: (payload, opts = {}) => request('POST', `/api/doctor/note`, payload, { returnError: true, ...opts }),
      diagnoses: (patientId, opts = {}) => request('GET', `/api/doctor/patients/${encodeURIComponent(patientId)}/diagnoses`, null, { returnError: true, ...opts }),
      getDiagnoses: (patientId, opts = {}) => request('GET', `/api/doctor/patients/${encodeURIComponent(patientId)}/diagnoses`, null, { returnError: true, ...opts }),
      createDiagnosis: (patientId, payload, opts = {}) => request('POST', `/api/doctor/patients/${encodeURIComponent(patientId)}/diagnoses`, payload, { returnError: true, ...opts }),
      revealAiResult: (patientId, id, payload = {}, opts = {}) => request('POST', `/api/doctor/patients/${encodeURIComponent(patientId)}/ai-results/${encodeURIComponent(id)}/reveal`, payload, { returnError: true, ...opts }),
      getAiResult: (patientId, id, opts = {}) => request('GET', `/api/doctor/patients/${encodeURIComponent(patientId)}/ai-results/${encodeURIComponent(id)}`, null, { returnError: true, ...opts }),
      getAlerts: (opts = {}) => request('GET', '/api/doctor/alerts', null, { returnError: true, ...opts }),
      ackAlert: (followupId, payload = {}, opts = {}) => request('POST', `/api/doctor/alerts/${encodeURIComponent(followupId)}/ack`, payload, { returnError: true, ...opts }),
      getPatientFollowups: (patientId, opts = {}) => request('GET', `/api/doctor/patients/${encodeURIComponent(patientId)}/followups`, null, { returnError: true, ...opts }),
    }
  };

  /* ── PATIENT ──────────────────────────────────────────────── */
  const patient = {
    getMyDiagnoses: (opts = {}) => request('GET', '/api/patients/me/diagnoses', null, { returnError: true, ...opts }),
    getFollowups: (opts = {}) => request('GET', '/api/patients/me/followups', null, { returnError: true, ...opts }),
    answerFollowup: (id, payload, opts = {}) => request('POST', `/api/patients/me/followups/${encodeURIComponent(id)}/answer`, payload, { returnError: true, ...opts }),
    getConsents: (opts = {}) => request('GET', '/api/patients/me/consents', null, { returnError: true, ...opts }),
    grantConsent: (payload, opts = {}) => request('POST', '/api/patients/me/consents', payload, { returnError: true, ...opts }),
    revokeConsent: (opts = {}) => request('POST', '/api/patients/me/consents/revoke', {}, { returnError: true, ...opts }),
    getEpisodes: (opts = {}) => request('GET', '/api/patients/me/episodes', null, { returnError: true, ...opts }),
    addEpisode: (payload, opts = {}) => request('POST', '/api/patients/me/episodes', payload, { returnError: true, ...opts }),
    deleteEpisode: (id, opts = {}) => request('DELETE', `/api/patients/me/episodes/${encodeURIComponent(id)}`, null, { returnError: true, ...opts }),
  };

  /* ── UPLOAD ───────────────────────────────────────────────── */
  const upload = {
    file: (formData) => request('POST', CONFIG.ENDPOINTS.UPLOAD_FILE, formData),
    process: (fileId, mapping) => request('POST', CONFIG.ENDPOINTS.UPLOAD_PROCESS + '/' + fileId, mapping),
    template: async (format) => {
      const res = await request('GET', CONFIG.ENDPOINTS.TEMPLATE + '/' + format, null, { silent: true });
      if (res?.blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(res.blob);
        a.download = `medsmart_template.${format}`;
        a.click();
      }
    },
  };

  /* ── USER ─────────────────────────────────────────────────── */
  const user = {
    getProfile: () => request('GET', '/api/users/profile'),
    updateProfile: (data) => request('PUT', '/api/users/profile', data),
    getFeatures: (opts = {}) => request('GET', '/api/me/features', null, { returnError: true, ...opts }),
  };

  return {
    auth: authApi, data, ai, history, upload, user, patient,
    doctor: history.doctor,
    request, showToast,
    // Legacy API shim (for old code that used window.API)
    healthCheck: () => fetch(CONFIG.BASE_URL + '/health').then(r => r.json()).catch(() => ({ _offline: true })),
    saveData: (p) => data.save(p),
    analyzeData: (p) => ai.analyze(p?.userDataId),
    getHistory: (p) => history.list(p),
    getHistoryStats: () => history.stats(),
    uploadFile: (fd) => upload.file(fd),
    processFile: (id, m) => upload.process(id, m),
    setButtonLoading: (btn, loading) => {
      if (!btn) return;
      if (loading) { btn.dataset.orig = btn.innerHTML; btn.innerHTML = '<span style="display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:spin 0.7s linear infinite"></span> Kuting...'; btn.disabled = true; }
      else { btn.innerHTML = btn.dataset.orig || 'Tasdiqlash'; btn.disabled = false; }
    },
  };
})();

window.api = api;
window.API = api; // legacy shim
