/* ============================================================
   validation.js — MedSmart AI Engine Form Validation
   ============================================================ */

const Validation = (() => {

  /* ── Helpers ───────────────────────────────────────────────── */
  const showError = (inputId, message) => {
    const input = document.getElementById(inputId);
    const errEl = document.getElementById(inputId + '-error');
    if (input) input.classList.add('error');
    if (errEl) { errEl.textContent = '⚠ ' + message; errEl.classList.add('visible'); }
  };

  const clearError = (inputId) => {
    const input = document.getElementById(inputId);
    const errEl = document.getElementById(inputId + '-error');
    if (input) input.classList.remove('error');
    if (errEl) { errEl.textContent = ''; errEl.classList.remove('visible'); }
  };

  const showSuccess = (inputId) => {
    const input = document.getElementById(inputId);
    if (input) { input.classList.remove('error'); input.classList.add('success'); }
  };

  const clearAll = (inputId) => {
    clearError(inputId);
    const input = document.getElementById(inputId);
    if (input) input.classList.remove('success');
  };

  /* ── Validators ────────────────────────────────────────────── */
  const validateRequired = (value, fieldId, label = 'Bu maydon') => {
    if (!value || String(value).trim() === '') {
      showError(fieldId, `${label} to'ldirilishi shart`);
      return false;
    }
    clearError(fieldId);
    return true;
  };

  const validateAge = (value, fieldId = 'age') => {
    const num = parseInt(value, 10);
    if (isNaN(num) || String(value).trim() === '') {
      showError(fieldId, 'Yoshni kiriting (faqat son)');
      return false;
    }
    if (num < 1 || num > 120) {
      showError(fieldId, 'Yosh 1 dan 120 gacha bo\'lishi kerak');
      return false;
    }
    clearError(fieldId);
    showSuccess(fieldId);
    return true;
  };

  const validateEmail = (value, fieldId = 'email') => {
    if (!value || value.trim() === '') {
      showError(fieldId, 'Email manzilini kiriting');
      return false;
    }
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(value.trim())) {
      showError(fieldId, 'To\'g\'ri email manzil kiriting (masalan: ism@gmail.com)');
      return false;
    }
    clearError(fieldId);
    showSuccess(fieldId);
    return true;
  };

  const validatePassword = (value, fieldId = 'password') => {
    if (!value || value.length === 0) {
      showError(fieldId, 'Parol kiriting');
      return false;
    }
    if (value.length < 8) {
      showError(fieldId, 'Parol kamida 8 ta belgidan iborat bo\'lishi kerak');
      return false;
    }
    if (!/[0-9]/.test(value)) {
      showError(fieldId, 'Parolda kamida 1 ta raqam bo\'lishi shart');
      return false;
    }
    if (!/[A-Z]/.test(value)) {
      showError(fieldId, 'Parolda kamida 1 ta katta harf bo\'lishi shart');
      return false;
    }
    clearError(fieldId);
    showSuccess(fieldId);
    return true;
  };

  const validatePasswordSimple = (value, fieldId = 'password') => {
    if (!value || value.length < 6) {
      showError(fieldId, 'Parol kamida 6 ta belgidan iborat bo\'lishi kerak');
      return false;
    }
    clearError(fieldId);
    return true;
  };

  const validateConfirmPassword = (pw, confirmPw, fieldId = 'confirm-password') => {
    if (!confirmPw || confirmPw.trim() === '') {
      showError(fieldId, 'Parolni takrorlang');
      return false;
    }
    if (pw !== confirmPw) {
      showError(fieldId, 'Parollar mos kelmaydi');
      return false;
    }
    clearError(fieldId);
    showSuccess(fieldId);
    return true;
  };

  const validateMinLength = (value, min, fieldId, label = 'Bu maydon') => {
    if (!value || value.trim().length < min) {
      showError(fieldId, `${label} kamida ${min} ta belgi bo'lishi kerak`);
      return false;
    }
    clearError(fieldId);
    showSuccess(fieldId);
    return true;
  };

  const validateName = (value, fieldId = 'fullname') => {
    const val = value.trim();
    if (!val) { showError(fieldId, 'Ism-familiyangizni kiriting'); return false; }
    if (val.length < 3) { showError(fieldId, 'Kamida 3 ta belgi bo\'lishi kerak'); return false; }
    if (!/^[a-zA-Z\s']+$/.test(val)) { showError(fieldId, 'Faqat harflardan foydalaning'); return false; }
    clearError(fieldId);
    showSuccess(fieldId);
    return true;
  };

  const validateSelect = (value, fieldId, label = 'Qiymat') => {
    if (!value || value === '' || value === 'none') {
      showError(fieldId, `${label}ni tanlang`);
      return false;
    }
    clearError(fieldId);
    return true;
  };

  const validateCheckbox = (checked, fieldId, label = 'Roziligi') => {
    if (!checked) {
      showError(fieldId, `${label} belgilanishi shart`);
      return false;
    }
    clearError(fieldId);
    return true;
  };

  /* ── Password Strength ─────────────────────────────────────── */
  /* ── Password Strength ─────────────────────────────────────── */
  const getPasswordStrength = (password) => {
    if (!password) return { level: 0, label: '', color: '' };
    let score = 0;
    if (password.length >= 8)  score++;
    if (password.length >= 12) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    if (score <= 1) return { level: 1, label: 'Kuchsiz 🔴',    color: 'level-1', feedback: 'Kamida 8 belgi va raqam qo\'shing' };
    if (score === 2) return { level: 2, label: 'O\'rtacha 🟠', color: 'level-2', feedback: 'Katta harf va belgi qo\'shing' };
    if (score === 3) return { level: 3, label: 'Kuchli 🟡',     color: 'level-3', feedback: 'Juda yaxshi!' };
    return              { level: 4, label: 'Juda kuchli 🟢',    color: 'level-4', feedback: 'Mukammal xavfsizlik!' };
  };

  const updateStrengthMeter = (password, wrapperId = 'pw-strength') => {
    const wrap = document.getElementById(wrapperId);
    if (!wrap) return;
    const { level, label, color } = getPasswordStrength(password);
    const bars = wrap.querySelectorAll('.pw-strength-bar');
    const labelEl = wrap.querySelector('.pw-strength-label');

    bars.forEach((bar, i) => {
      bar.className = 'pw-strength-bar';
      if (i < level) bar.classList.add('active', color);
    });
    if (labelEl) { labelEl.textContent = label; labelEl.className = 'pw-strength-label ' + color; }
  };

  /* ── Real-time event binding ───────────────────────────────── */
  const bindRealtime = (inputId, validator) => {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.addEventListener('input',  () => validator(el.value));
    el.addEventListener('blur',   () => validator(el.value));
  };

  /* ── Form-level validation ─────────────────────────────────── */
  const validateForm = (fields) => {
    // fields = [{fn: validateFunc, args: [...]}]
    return fields.every(({ fn, args }) => fn(...args));
  };

  /* ── Number inputs: block non-numeric ──────────────────────── */
  const bindNumericOnly = (inputId) => {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.addEventListener('keypress', (e) => {
      if (!/[0-9.]/.test(e.key) && !['Backspace','Tab','ArrowLeft','ArrowRight','Delete'].includes(e.key)) {
        e.preventDefault();
      }
    });
  };

  /* ── Public API ────────────────────────────────────────────── */
  return {
    showError, clearError, showSuccess, clearAll,
    validateRequired, validateAge, validateEmail,
    validatePassword, validatePasswordSimple,
    validateConfirmPassword, validateMinLength, validateName,
    validateSelect, validateCheckbox,
    getPasswordStrength, updateStrengthMeter,
    bindRealtime, validateForm, bindNumericOnly,
  };
})();
