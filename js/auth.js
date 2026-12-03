// ============================================================
// auth.js — MedSmart Frontend Auth Manager
// ============================================================

const auth = (() => {
  let _accessToken = null;
  let _tokenExpiry = null;

  /* ── JWT helpers ──────────────────────────────────────────── */
  const _parseExpiry = (token) => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000; // ms
    } catch { return null; }
  };

  const _isExpiringSoon = (expiry) => {
    if (!expiry) return true;
    return expiry - Date.now() < 60000; // < 60 s
  };

  /* ── Token storage ────────────────────────────────────────── */
  const _saveTokens = (accessToken, refreshToken, user) => {
    _accessToken = accessToken;
    _tokenExpiry = _parseExpiry(accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
    if (user)         sessionStorage.setItem('user', JSON.stringify(user));
  };

  /* ── forceRefresh ─────────────────────────────────────────── */
  const forceRefresh = async () => {
    const rt = localStorage.getItem('refreshToken');
    if (!rt) return null;
    try {
      const res = await fetch(CONFIG.BASE_URL + CONFIG.ENDPOINTS.REFRESH_TOKEN, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ refreshToken: rt }),
        signal:  AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const token = json?.data?.accessToken;
      if (token) {
        _accessToken = token;
        _tokenExpiry = _parseExpiry(token);
        return token;
      }
    } catch {}
    return null;
  };

  /* ── getValidToken ────────────────────────────────────────── */
  const getValidToken = async () => {
    if (_accessToken && !_isExpiringSoon(_tokenExpiry)) return _accessToken;
    return await forceRefresh();
  };

  /* ── Login ────────────────────────────────────────────────── */
  const login = async (email, password) => {
    const res = await fetch(CONFIG.BASE_URL + CONFIG.ENDPOINTS.LOGIN, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'Login xatosi');
    _saveTokens(json.data.accessToken, json.data.refreshToken, json.data.user);
    return json.data.user;
  };

  /* ── Register ─────────────────────────────────────────────── */
  const register = async (userData) => {
    const res = await fetch(CONFIG.BASE_URL + CONFIG.ENDPOINTS.REGISTER, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(userData),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Ro'yxatdan o'tish xatosi");
    _saveTokens(json.data.accessToken, json.data.refreshToken, json.data.user);
    return json.data.user;
  };

  /* ── Logout ───────────────────────────────────────────────── */
  const logout = async () => {
    const rt = localStorage.getItem('refreshToken');
    if (rt && _accessToken) {
      try {
        await fetch(CONFIG.BASE_URL + CONFIG.ENDPOINTS.LOGOUT, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + _accessToken },
          body:    JSON.stringify({ refreshToken: rt }),
          signal:  AbortSignal.timeout(3000),
        });
      } catch {}
    }
    _accessToken = null;
    _tokenExpiry = null;
    localStorage.removeItem('refreshToken');
    sessionStorage.clear();
    window.location.href = CONFIG.PAGES.LOGIN;
  };

  /* ── checkAuth ────────────────────────────────────────────── */
  const checkAuth = async (opts = {}) => {
    if (!localStorage.getItem('refreshToken')) {
      window.location.href = CONFIG.PAGES.LOGIN;
      return false;
    }
    // Get fresh token silently
    const token = await forceRefresh();
    if (!token) {
      localStorage.removeItem('refreshToken');
      window.location.href = CONFIG.PAGES.LOGIN;
      return false;
    }
    
    const user = getUser();
    if (user) {
      // 1. Role Guard Logic
      if (opts.requiredRole) {
        if (user.role !== opts.requiredRole) {
          console.warn(`[Auth] Access denied: Required ${opts.requiredRole}, found ${user.role}`);
          const dest = user.role === 'admin' ? 'admin-dashboard.html' : 
                       (user.role === 'doctor' ? 'doctor-dashboard.html' : 'dashboard.html');
          window.location.href = dest;
          return false;
        }
      } else {
        // Auto-steering: Redirect based on role to correct dashboard
        const path = window.location.pathname;
        if (user.role === 'admin' && path.includes('dashboard.html') && !path.includes('admin')) {
           window.location.href = 'admin-dashboard.html';
           return false;
        }
        if (user.role === 'doctor' && path.includes('dashboard.html') && !path.includes('doctor')) {
           window.location.href = 'doctor-dashboard.html';
           return false;
        }
        if (user.role === 'patient' && (path.includes('admin') || path.includes('doctor'))) {
           window.location.href = 'dashboard.html';
           return false;
        }
      }

      // 2. Populate Sidebar & UI
      _applyRoleUI(user);
    }

    // Attach logout handler
    document.querySelectorAll('.js-logout').forEach(el => {
      el.addEventListener('click', (e) => { e.preventDefault(); logout(); });
    });
    return true;
  };

  const _applyRoleUI = (user) => {
    document.querySelectorAll('.js-user-name')  .forEach(el => el.textContent = user.name  || 'Foydalanuvchi');
    document.querySelectorAll('.js-user-avatar') .forEach(el => el.textContent = (user.name || 'F')[0].toUpperCase());
    document.querySelectorAll('.js-user-role')   .forEach(el => {
      const roleMap = { admin: 'Administrator', doctor: 'Shifokor', patient: 'Bemor' };
      el.textContent = roleMap[user.role] || user.role || 'Bemor';
    });

    _injectSidebar(user);
  };

  const _injectSidebar = (user) => {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar || sidebar.dataset.injected) return;
    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s) => String(s ?? '');

    if (user.role === 'admin') {
      sidebar.innerHTML = `
        <div class="sidebar-logo">
          <div class="logo-badge" style="background: linear-gradient(135deg, #1e293b, #334155); color:#fff;">🛡️</div>
          <div>
            <div style="color:#fff; font-weight:800; font-size:18px; letter-spacing: -0.5px;">MedSmart<span style="color:var(--primary);"> ADMIN</span></div>
            <div style="color:rgba(255,255,255,0.4); font-size:11px; font-weight:500;">Control Center v2.0</div>
          </div>
        </div>
        <div class="sidebar-user">
          <div class="avatar js-user-avatar" style="background:var(--primary); color:#fff;">${esc((user.name||'A')[0].toUpperCase())}</div>
          <div style="min-width:0; flex:1;">
            <div style="font-size:13px; font-weight:700; color:#fff;" class="js-user-name truncate">${esc(user.name||'Admin')}</div>
            <div style="display:flex; align-items:center; gap:6px;"><div class="user-status"></div><span style="font-size:11px; color:rgba(255,255,255,0.45);">Administrator</span></div>
          </div>
        </div>
        <nav class="sidebar-nav">
          <div class="sidebar-section-label">TIZIM</div>
          <a href="admin-dashboard.html" class="${window.location.pathname.includes('admin-dashboard')?'active':''}"><i data-lucide="shield-check"></i> Dashboard</a>
          <a href="admin-users.html" class="${window.location.pathname.includes('admin-users')?'active':''}"><i data-lucide="users"></i> Foydalanuvchilar</a>
          <div class="sidebar-section-label">SOZLAMALAR</div>
          <a href="history.html" class="${window.location.pathname.includes('history')?'active':''}"><i data-lucide="history"></i> Tarix</a>
          <a href="settings.html" class="${window.location.pathname.includes('settings')?'active':''}"><i data-lucide="settings"></i> Profil</a>
        </nav>
        <div class="sidebar-footer"><a href="login.html" class="js-logout"><i data-lucide="log-out"></i> Chiqish</a></div>
      `;
    } else if (user.role === 'doctor') {
      sidebar.innerHTML = `
        <div class="sidebar-logo">
          <div class="logo-badge" style="background: linear-gradient(135deg, #0d9488, #2dd4bf); color:#fff;">🩺</div>
          <div>
            <div style="color:#fff; font-weight:800; font-size:18px; letter-spacing: -0.5px;">MedSmart<span style="color:#2dd4bf;"> DOCTOR</span></div>
            <div style="color:rgba(255,255,255,0.4); font-size:11px; font-weight:500;">Clinical Dashboard</div>
          </div>
        </div>
        <div class="sidebar-user">
          <div class="avatar js-user-avatar" style="background:#0d9488; color:#fff;">${esc((user.name||'D')[0].toUpperCase())}</div>
          <div style="min-width:0; flex:1;">
            <div style="font-size:13px; font-weight:700; color:#fff;" class="js-user-name truncate">${esc(user.name||'Doctor')}</div>
            <div style="display:flex; align-items:center; gap:6px;"><div class="user-status"></div><span style="font-size:11px; color:rgba(255,255,255,0.45);">Shifokor</span></div>
          </div>
        </div>
        <nav class="sidebar-nav">
          <div class="sidebar-section-label">KLINIK</div>
          <a href="doctor-dashboard.html" class="${window.location.pathname.includes('doctor-dashboard')?'active':''}"><i data-lucide="layout-dashboard"></i> Dashboard <span id="nav-alerts-badge" style="margin-left:auto;background:#dc2626;color:#fff;font-size:11px;font-weight:700;padding:1px 7px;border-radius:10px;display:none;">0</span></a>
          <a href="doctor-patients.html" class="${window.location.pathname.includes('doctor-patients')?'active':''}"><i data-lucide="users"></i> Bemorlar</a>
          <div class="sidebar-section-label">SOZLAMALAR</div>
          <a href="settings.html" class="${window.location.pathname.includes('settings')?'active':''}"><i data-lucide="settings"></i> Profil</a>
        </nav>
        <div class="sidebar-footer"><a href="login.html" class="js-logout"><i data-lucide="log-out"></i> Chiqish</a></div>
      `;
    }
    // For patients, we let the HTML be as is, but could also inject if needed.
    
    sidebar.dataset.injected = 'true';
    if (window.lucide) window.lucide.createIcons();
    
    // Re-attach logout
    sidebar.querySelectorAll('.js-logout').forEach(el => {
      el.addEventListener('click', (e) => { e.preventDefault(); logout(); });
    });
  };

  /* ── Helpers ──────────────────────────────────────────────── */
  const getUser    = () => { try { return JSON.parse(sessionStorage.getItem('user') || 'null'); } catch { return null; } };
  const isLoggedIn = () => !!localStorage.getItem('refreshToken');
  const getAccessToken  = () => _accessToken;
  const setAccessToken  = (t) => { _accessToken = t; _tokenExpiry = _parseExpiry(t); };

  return {
    login, register, logout, checkAuth,
    forceRefresh, getValidToken,
    getUser, isLoggedIn,
    getAccessToken, setAccessToken,
  };
})();

window.auth = auth;

// Legacy shim
window.Auth = {
  init: (opts = {}) => {
    if (opts.requireLogin || opts.redirectLogged === undefined) {
      auth.checkAuth();
    }
  },
};
