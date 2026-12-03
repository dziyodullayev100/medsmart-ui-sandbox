// ============================================================
// upload.js — File Upload Page Logic
// ============================================================

const Upload = (() => {
  let _fileId = null;
  let _columns = [];
  let _allowExcel = false;

  const _applyExcelPolicy = (allowExcel) => {
    _allowExcel = Boolean(allowExcel);
    const input = document.getElementById('file-input');
    const hint = document.getElementById('upload-formats-hint');
    const sub = document.getElementById('upload-subtitle');
    const dlExcel = document.getElementById('dl-excel');
    const excelDesc = document.getElementById('excel-format-desc');

    if (_allowExcel) {
      input?.setAttribute('accept', '.csv,.xlsx,.xls,.json');
      if (hint) hint.innerHTML = "Qo'llab-quvvatlanadi: <strong>CSV, Excel (.xlsx), JSON</strong><br>Maksimal hajm: <strong>10 MB</strong>";
      if (sub) sub.textContent = "CSV, Excel yoki JSON fayl yuklang va AI avtomatik tahlil qiladi";
      dlExcel?.classList.remove('hidden');
      if (excelDesc) excelDesc.textContent = "Excel faylidagi ustunlar CSV bilan bir xil bo'lishi kerak. Birinchi qator ustun nomlari, qolgan qatorlar ma'lumotlar bo'lishi shart.";
    } else {
      input?.setAttribute('accept', '.csv,.json');
      if (hint) hint.innerHTML = "Qo'llab-quvvatlanadi: <strong>CSV, JSON</strong><br>Maksimal hajm: <strong>10 MB</strong>";
      if (sub) sub.textContent = "CSV yoki JSON fayl yuklang va AI avtomatik tahlil qiladi";
      dlExcel?.classList.add('hidden');
      if (excelDesc) excelDesc.textContent = "Excel (.xls/.xlsx) yuklash va shablon yuklab olish xavfsizlik sababli production muhitida vaqtincha o'chirilgan; iltimos, CSV yoki JSON formatidan foydalaning.";
    }
  };

  /* ── Init ── */
  const init = () => {
    const input = document.getElementById('file-input');
    const zone = document.getElementById('dropzone');

    _applyExcelPolicy(false);
    if (window.api?.user?.getFeatures) {
      api.user.getFeatures({ silent: true }).then((res) => {
        if (res?.success && typeof res.data?.uploadAllowExcel === 'boolean') {
          _applyExcelPolicy(res.data.uploadAllowExcel);
        }
      }).catch(() => {});
    }

    zone?.addEventListener('click', (e) => {
      if (e.target?.closest('button')) return;
      input?.click();
    });

    zone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
    zone?.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone?.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) _handleFile(file);
    });

    input?.addEventListener('change', (e) => {
      if (e.target.files[0]) _handleFile(e.target.files[0]);
    });

    // Template download buttons
    document.getElementById('dl-csv')?.addEventListener('click', () => api.upload.template('csv'));
    document.getElementById('dl-excel')?.addEventListener('click', () => {
      if (!_allowExcel) {
        api.showToast('Excel (.xls/.xlsx) shablon yuklab olish vaqtincha o\'chirilgan', 'error');
        return;
      }
      api.upload.template('xlsx');
    });
    document.getElementById('dl-json')?.addEventListener('click', () => api.upload.template('json'));

    // Process button
    document.getElementById('upload-btn')?.addEventListener('click', _processFile);
  };

  /* ── File handler ── */
  const _handleFile = async (file) => {
    const ext = file.name.split('.').pop().toLowerCase();
    const allowed = _allowExcel ? ['csv', 'xlsx', 'xls', 'json'] : ['csv', 'json'];

    if ((ext === 'xlsx' || ext === 'xls') && !_allowExcel) {
      api.showToast('Excel (.xls/.xlsx) yuklash production muhitida vaqtincha o\'chirilgan; faqat CSV va JSON qabul qilinadi', 'error');
      return;
    }
    if (!allowed.includes(ext)) {
      api.showToast(_allowExcel ? 'Faqat CSV, Excel va JSON fayllar qabul qilinadi' : 'Faqat CSV va JSON fayllar qabul qilinadi', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      api.showToast('Fayl hajmi 10MB dan oshmasligi kerak', 'error');
      return;
    }

    _setInfo(`📄 ${file.name} — ${_fmtSize(file.size)}`, 'info');

    const fd = new FormData();
    fd.append('file', file);

    const res = await api.upload.file(fd);
    if (!res?.success) {
      _setInfo('❌ Fayl yuklanmadi. Qayta urinib ko\'ring.', 'error');
      return;
    }

    _fileId = res.data.fileId;
    _columns = res.data.columns || [];

    _setInfo(`✅ ${file.name} muvaffaqiyatli yuklandi!`, 'success');
    _renderPreview(res.data.preview || [], _columns);
    _renderMapping(_columns);

    // Show upload-btn
    const btn = document.getElementById('upload-btn');
    if (btn) btn.classList.remove('hidden');
  };

  /* ── Preview table ── */
  const _renderPreview = (rows, headers) => {
    const container = document.getElementById('file-preview');
    const wrap = document.getElementById('preview-wrap');
    if (!container || !wrap) return;

    if (!headers?.length) {
      container.innerHTML = '<p class="text-muted">Ko\'rinish mavjud emas</p>';
      wrap.classList.remove('hidden');
      return;
    }

    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s) => String(s ?? '');

    let html = '<div class="table-wrap"><table><thead><tr>';
    headers.forEach(h => html += `<th>${esc(h)}</th>`);
    html += '</tr></thead><tbody>';
    rows.slice(0, 5).forEach(row => {
      html += '<tr>';
      headers.forEach(h => html += `<td>${esc(row[h] ?? '—')}</td>`);
      html += '</tr>';
    });
    html += `</tbody></table></div>`;
    if (rows.length > 5) html += `<p class="text-muted text-sm mt-8">Faqat birinchi 5 qator ko'rsatilmoqda</p>`;

    container.innerHTML = html;
    wrap.classList.remove('hidden');
  };

  /* ── Column mapping ── */
  const _renderMapping = (headers) => {
    const wrap = document.getElementById('column-map-wrap');
    if (!wrap) return;

    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s) => String(s ?? '');

    const fields = [
      { key: 'age', label: '🔢 Yosh (age)', required: true },
      { key: 'season', label: '🍂 Fasl (season)', required: true },
      { key: 'previousDiseases', label: '🦠 Oldingi kasalliklar', required: false },
      { key: 'chronicConditions', label: '💊 Surunkali kasalliklar', required: false },
      { key: 'currentSymptoms', label: '🤒 Simptomlar (symptoms)', required: false },
      { key: 'severityLevel', label: '⚠️ Og\'irlik (severity)', required: false },
      { key: 'gender', label: '👤 Jins (gender)', required: false },
    ];

    let html = '<div class="grid-2 gap-16">';
    fields.forEach(f => {
      const autoMatch = headers.find(h => h.toLowerCase().startsWith(f.key.slice(0, 4).toLowerCase())) || '';
      html += `
        <div class="form-group">
          <label class="form-label">${f.label} ${f.required ? '<span class="req">*</span>' : ''}</label>
          <select class="form-select" data-field="${f.key}">
            <option value="">— Ustun tanlang —</option>
            ${headers.map(h => `<option value="${esc(h)}"${h === autoMatch ? ' selected' : ''}>${esc(h)}</option>`).join('')}
          </select>
        </div>`;
    });
    html += '</div>';

    const body = wrap.querySelector('.card-body') || wrap;
    body.innerHTML = html;
    wrap.classList.remove('hidden');
  };

  /* ── Validate mapping ── */
  const _getMapping = () => {
    const mapping = {};
    document.querySelectorAll('[data-field]').forEach(sel => {
      if (sel.value) mapping[sel.dataset.field] = sel.value;
    });
    return mapping;
  };

  /* ── Process ── */
  const _processFile = async () => {
    if (!_fileId) { api.showToast('Avval fayl yuklang!', 'error'); return; }

    const mapping = _getMapping();
    if (!mapping.age && !mapping.season) {
      api.showToast('Kamida age yoki season ustunini tanlang!', 'error');
      return;
    }

    const res = await api.upload.process(_fileId, { columnMapping: mapping });
    if (!res?.success) return;

    const r = res.data || {};
    const resEl = document.getElementById('upload-result');
    if (resEl) {
      resEl.classList.remove('hidden');
      const processedCount = Number(r.processed) || 0;
      const skippedCount = Number(r.skipped) || 0;
      resEl.innerHTML = `
        <div class="alert alert-success">
          ✅ <strong>${processedCount} ta qator</strong> muvaffaqiyatli tahlil qilindi!
          ${skippedCount ? `<br>⚠️ ${skippedCount} ta qator o'tkazib yuborildi (format xatosi)` : ''}
        </div>
        <a href="history.html" class="btn btn-primary mt-16">📋 Natijalarni ko'rish →</a>`;
      document.getElementById('upload-btn')?.setAttribute('disabled', 'true');
    }
  };

  /* ── Helpers ── */
  const _setInfo = (text, type) => {
    const el = document.getElementById('file-info');
    if (!el) return;
    const colors = { info: '#eff6ff', success: '#ecfdf5', error: '#fef2f2' };
    const textColors = { info: '#1a56db', success: '#0e9f6e', error: '#e02424' };
    el.style.background = colors[type] || '#eff6ff';
    el.style.color = textColors[type] || '#1a56db';
    el.style.padding = '12px 16px';
    el.style.borderRadius = '8px';
    el.style.marginBottom = '16px';
    el.textContent = text;
    el.classList.remove('hidden');
  };

  const _fmtSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return {
    init,
    uploadToApi: _processFile,
    downloadCsvTemplate: () => api.upload.template('csv'),
    downloadJsonTemplate: () => api.upload.template('json'),
  };
})();
