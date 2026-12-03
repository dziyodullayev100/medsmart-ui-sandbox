// ============================================================
// results.js — AI Results Logic (2C Patient Result View)
// ============================================================

const esc = (str) => (typeof escapeHtml === 'function'
  ? escapeHtml(str)
  : String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;'));

const _esc = esc;

function _safeParseJSON(val) {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch (e) {
      console.error('[Results] Failed parsing JSON string:', e);
      return null;
    }
  }
  return val;
}

function _isValidLabel(val) {
  if (val == null) return false;
  const s = String(val).trim();
  if (!s) return false;
  return !['nan', 'null', 'undefined', 'none', 'n/a'].includes(s.toLowerCase());
}

function _parseFinitePercent(val) {
  if (val == null || typeof val === 'boolean') return null;
  const s = String(val).trim();
  if (!s || /\bnan\b/i.test(s)) return null;
  const num = typeof val === 'number' ? val : parseFloat(s.replace('%', ''));
  if (!Number.isFinite(num)) return null;
  const pct = (typeof val === 'number' && num > 0 && num <= 1) ? num * 100 : num;
  return Math.min(100, Math.max(0, pct));
}

function _formatSafeProbText(val) {
  const pct = _parseFinitePercent(val);
  if (pct == null) return null;
  const str = String(val ?? '').trim();
  if (typeof val === 'string' && /^\d+(\.\d+)?\s*%$/.test(str)) {
    return `${pct.toFixed(1)}%`;
  }
  return `${Math.round(pct)}%`;
}

function _translateSeason(seasonVal) {
  return {
    Winter: 'Qish',
    Spring: 'Bahor',
    Summer: 'Yoz',
    Autumn: 'Kuz',
  }[seasonVal] || (seasonVal || '');
}

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Auth check
  await auth.checkAuth();

  // 2. Load result from session
  let result;
  try {
    const raw = sessionStorage.getItem('aiResult') || sessionStorage.getItem('ai_result');
    if (!raw) { window.location.href = CONFIG.PAGES.DATA_INPUT; return; }
    result = JSON.parse(raw);
  } catch {
    window.location.href = CONFIG.PAGES.DATA_INPUT;
    return;
  }

  document.getElementById('results-empty')?.classList.add('hidden');
  document.getElementById('results-content')?.classList.remove('hidden');

  const sourceDate = result?.createdAt || result?.analysis_date || result?.resultData?.analysis_date;
  const d = sourceDate ? new Date(sourceDate) : new Date();
  const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const dateStr = `${String(validDate.getDate()).padStart(2, '0')}.${String(validDate.getMonth() + 1).padStart(2, '0')}.${validDate.getFullYear()} ${String(validDate.getHours()).padStart(2, '0')}:${String(validDate.getMinutes()).padStart(2, '0')}`;
  const dateEl = document.getElementById('analysis-date');
  if (dateEl) dateEl.textContent = dateStr;

  // 3. Overall risk score & level strictly from AI/Backend (never recalculated)
  const rawScore = result?.overallRiskScore ?? result?.overall_risk_score ?? result?.overall_risk ?? result?.resultData?.overall_risk ?? null;
  const scoreNum = rawScore != null && Number.isFinite(Number(rawScore))
    ? Math.min(100, Math.max(0, Math.round(Number(rawScore))))
    : null;
  const aiRiskLevel = result?.riskLevel ?? result?.risk_level ?? result?.overall_level ?? result?.resultData?.risk_level ?? result?.resultData?.overall_level ?? null;
  const normalizedLevel = _isValidLabel(aiRiskLevel) ? String(aiRiskLevel).trim().toLowerCase() : null;

  const rules = _safeParseJSON(result?.rules || result?.triageResult || result?.triage || result?.resultData?.rules);

  // Render HIGH / CRITICAL doctor warning BEFORE results
  _renderHighRiskWarning(normalizedLevel, rules);

  // Draw overall circle and hero using AI's own risk level without recalculation
  _drawCircle(scoreNum, normalizedLevel);

  const summaryEl = document.getElementById('analysis-summary');
  if (summaryEl) {
    if (_isValidLabel(result?.summary)) {
      summaryEl.textContent = result.summary;
    } else if (normalizedLevel === 'critical' || normalizedLevel === 'high') {
      summaryEl.textContent = "AI tahlil natijasida yuqori xavf darajasi aniqlandi. Shifokorga murojaat qiling.";
    } else if (normalizedLevel === 'medium') {
      summaryEl.textContent = "O'rtacha darajadagi xavf ko'rsatkichlari qayd etildi. Holatingizni kuzatib boring.";
    } else if (normalizedLevel === 'low') {
      summaryEl.textContent = "Umumiy xavf darajasi past baholandi.";
    } else {
      summaryEl.textContent = "Ma'lumot yetarli emas.";
    }
  }

  // 3.1 Risk components breakdown (without fabricating values)
  const comps = result?.components || result?.resultData?.components || {};
  const setCompText = (elId, val) => {
    const el = document.getElementById(elId);
    if (!el) return;
    const n = val != null ? Number(val) : NaN;
    el.textContent = Number.isFinite(n) ? String(Math.round(n * 10) / 10) : '—';
  };
  setCompText('comp-seasonal', comps.seasonal);
  setCompText('comp-progression', comps.progression);
  setCompText('comp-rules', comps.rules);

  // 4. Module 1 — Seasonal Top-3 + Shaxsiy takrorlanish placeholder
  const resultDataObj = _safeParseJSON(result?.resultData);
  const seasonal = _safeParseJSON(result?.seasonal || result?.seasonalResult || resultDataObj?.seasonal);
  const extraUnrecognized = result?.tanilmagan_matn || resultDataObj?.tanilmagan_matn || [];
  const extraOutOfModel = result?.modelda_yoq || resultDataObj?.modelda_yoq || [];
  _renderSeasonal(seasonal, extraUnrecognized, extraOutOfModel);

  // 5. Module 2 — Progression (Apriori)
  const prog = _safeParseJSON(result?.progression || result?.progressionResult || result?.resultData?.progression);
  _renderProgression(prog);

  // 6. Rules Evaluation ("Qoida asosidagi baho")
  _renderRules(rules);

  // 7. Action buttons
  document.getElementById('btn-save')?.addEventListener('click', () => {
    api.showToast('Natija allaqachon ma\'lumotlar bazasida saqlangan!', 'success');
  });
  document.getElementById('btn-pdf')?.addEventListener('click', () => {
    window.print();
  });

  // 8. Load doctor diagnoses & due follow-ups for this patient (3C + 4B)
  await _loadPatientDiagnoses();
  if (typeof window.initPatientFollowups === 'function') {
    await window.initPatientFollowups('patient-followups-wrap');
  }
});

/* ── Doctor Diagnoses Block for Patient (3C) ── */
async function _loadPatientDiagnoses() {
  const wrap = document.getElementById('patient-diagnoses-wrap');
  if (!wrap) return;
  try {
    const res = await api.patient.getMyDiagnoses();
    const rawDiagnoses = res?.data?.diagnoses || [];
    if (!rawDiagnoses || rawDiagnoses.length === 0) {
      wrap.innerHTML = '';
      return;
    }

    // Eng yangisi tepada (createdAt DESC, id DESC)
    const diagnoses = [...rawDiagnoses].sort((a, b) => {
      const tDiff = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      if (tDiff !== 0) return tDiff;
      return Number(b.id || 0) - Number(a.id || 0);
    });
    const supersededIds = new Set(diagnoses.filter(d => d.supersedesId).map(d => Number(d.supersedesId)));

    wrap.innerHTML = diagnoses.map((d) => {
      const isSuperseded = supersededIds.has(Number(d.id));
      const dateStr = d.createdAt ? new Date(d.createdAt).toLocaleDateString('uz-UZ') : '—';
      const followStr = d.followUpDate ? d.followUpDate.split('T')[0] : null;
      const docName = d.doctor?.name ? `Dr. ${esc(d.doctor.name)}` : 'Shifokor';

      const cardStyle = isSuperseded
        ? 'border: 1.5px solid #cbd5e1; background: #f8fafc; opacity: 0.6; border-radius: 14px; padding: 16px 20px; margin-bottom: 14px;'
        : 'border: 2px solid #0d9488; background: #f0fdfa; border-radius: 14px; padding: 20px; box-shadow: 0 4px 14px rgba(13, 148, 136, 0.12); margin-bottom: 16px;';

      return `
        <div class="card patient-diagnosis-card ${isSuperseded ? 'diagnosis-superseded' : 'diagnosis-active'}" style="${cardStyle}">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px; border-bottom:1px solid ${isSuperseded ? '#e2e8f0' : '#ccfbf1'}; padding-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:22px;">🩺</span>
              <div>
                <h3 style="margin:0; font-size:17px; color:${isSuperseded ? '#475569' : '#0f766e'}; font-weight:700;">
                  Shifokor Tashxisi
                  ${isSuperseded ? `<span class="badge-superseded" style="font-size:11px; background:#e2e8f0; color:#475569; padding:2px 8px; border-radius:8px; margin-left:6px; font-weight:600;">tuzatilgan</span>` : ''}
                </h3>
                <span style="font-size:12px; color:${isSuperseded ? '#64748b' : '#115e59'};">
                  ${isSuperseded ? 'Ushbu tashxis yangi tahrir bilan almashtirilgan' : 'Tasdiqlangan rasmiy klinik xulosa'}
                </span>
              </div>
            </div>
            <span style="font-size:12px; background:${isSuperseded ? '#e2e8f0' : '#ccfbf1'}; color:${isSuperseded ? '#475569' : '#0f766e'}; padding:3px 10px; border-radius:12px; font-weight:600;">
              ${esc(docName)} &bull; ${esc(dateStr)}
            </span>
          </div>

          <div style="font-size:14.5px; color:${isSuperseded ? '#475569' : '#134e4a'}; line-height:1.6; margin-bottom:12px; white-space:pre-wrap; background:white; padding:12px 14px; border-radius:8px; border:1px solid ${isSuperseded ? '#e2e8f0' : '#99f6e4'};">${esc(d.diagnosisText)}</div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:12.5px; color:${isSuperseded ? '#64748b' : '#0f766e'};">
            <div>
              ${d.diseaseCode ? `<span>Kasallik: <strong>${esc(d.diseaseCode)}</strong></span>` : ''}
              ${d.icd10Code ? `<span style="margin-left:8px; background:#e6fffa; padding:2px 6px; border-radius:4px; border:1px solid #99f6e4;">ICD-10: ${esc(d.icd10Code)}</span>` : ''}
            </div>
            ${followStr ? `<div>📅 Keyingi ko'rik: <strong>${esc(followStr)}</strong></div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.warn('[Results] Could not load patient diagnoses:', err);
  }
}

/* ── HIGH / CRITICAL Alert Before Results ── */
function _renderHighRiskWarning(normalizedLevel, rules) {
  const wrap = document.getElementById('high-risk-warning-wrap');
  if (!wrap) return;

  const rulesLevel = _isValidLabel(rules?.level || rules?.priority || rules?.triage_level)
    ? String(rules.level || rules.priority || rules.triage_level).trim().toLowerCase()
    : '';
  const isCritical = normalizedLevel === 'critical' || Boolean(rules?.seek_emergency || rules?.is_critical || rulesLevel === 'critical');
  const isHigh = !isCritical && (normalizedLevel === 'high' || rulesLevel === 'high');

  if (!isCritical && !isHigh) {
    wrap.innerHTML = '';
    return;
  }

  const levelBadge = esc((normalizedLevel || rulesLevel || (isCritical ? 'critical' : 'high')).toUpperCase());

  if (isCritical) {
    wrap.innerHTML = `
      <div id="high-risk-warning" style="margin-bottom:20px;border-radius:var(--radius-lg);background:linear-gradient(90deg, #b91c1c, #dc2626);color:#fff;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;box-shadow:0 6px 20px rgba(185,28,28,0.28);">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:24px;">🚨</span>
          <div>
            <div style="font-size:16px;font-weight:800;">DIQQAT (${levelBadge}): Zudlik bilan shifokorga murojaat qiling!</div>
            <div style="font-size:13px;opacity:0.95;">Kritik ko'rsatkichlar aniqlandi. Zarur bo'lsa darhol 103 tez yordam xizmatiga qo'ng'iroq qiling.</div>
          </div>
        </div>
        <a href="tel:103" class="btn" style="background:#fff;color:#b91c1c;font-weight:800;padding:10px 18px;border-radius:8px;text-decoration:none;">📞 103 — Tez Yordam</a>
      </div>`;
    return;
  }

  wrap.innerHTML = `
    <div id="high-risk-warning" style="margin-bottom:20px;border-radius:var(--radius-lg);background:#fef2f2;border:1.5px solid #fecaca;color:#991b1b;padding:16px 22px;display:flex;align-items:center;gap:12px;">
      <span style="font-size:22px;">⚠️</span>
      <div>
        <div style="font-size:15px;font-weight:800;">Yuqori xavf darajasi (${levelBadge}) — shifokorga murojaat qiling</div>
        <div style="font-size:13px;color:#7f1d1d;">Natijalarni klinitsist bilan muhokama qilish uchun o'z vaqtida shifokorga murojaat qiling.</div>
      </div>
    </div>`;
}

function _dedupValidLabels(rawList) {
  const seen = new Set();
  const list = [];
  (Array.isArray(rawList) ? rawList : []).forEach((item) => {
    const label = typeof item === 'object' && item !== null ? (item.disease || item.name) : item;
    if (!_isValidLabel(label)) return;
    const clean = String(label).trim();
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push(clean);
    }
  });
  return { list, seen };
}

function _renderConditionNoteBox(elId, labelPrefix, items, suffix = '') {
  const box = document.getElementById(elId);
  if (!box) return;
  if (items.length > 0) {
    box.style.display = 'block';
    box.innerHTML = `<strong>${esc(labelPrefix)}:</strong> ${items.map(esc).join(', ')}${suffix ? ' ' + esc(suffix) : ''}`;
  } else {
    box.style.display = 'none';
    box.innerHTML = '';
  }
}

/* ── Module 1: Seasonal Top-3 (Ordinal Only) + Existing Conditions + Personal Recurrence ── */
function _renderSeasonal(seasonal, extraUnrecognized = [], extraOutOfModel = []) {
  const rawExisting = seasonal?.mavjud_holat
    || seasonal?.existing_conditions
    || seasonal?.Patient_Forecast?.Mavjud_Holat
    || seasonal?.Patient_Forecast?.Existing_Conditions
    || [];
  const { list: existingList, seen: existingSeen } = _dedupValidLabels(rawExisting);
  _renderConditionNoteBox('existing-conditions-box', 'Sizda mavjud', existingList);

  const rawOutOfModel = (Array.isArray(seasonal?.modelda_yoq) && seasonal.modelda_yoq.length ? seasonal.modelda_yoq : null)
    || seasonal?.Patient_Forecast?.Modelda_Yoq
    || seasonal?.['Modelda Yoq']
    || extraOutOfModel
    || [];
  const { list: outList } = _dedupValidLabels(rawOutOfModel);
  _renderConditionNoteBox('out-of-model-conditions-box', 'Modelda hisobga olinmaydi', outList, '(shifokorga ayting)');

  const rawUnrec = (Array.isArray(seasonal?.tanilmagan_matn) && seasonal.tanilmagan_matn.length ? seasonal.tanilmagan_matn : null)
    || seasonal?.Patient_Forecast?.Tanilmagan_Matn
    || seasonal?.['Tanilmagan Matn']
    || extraUnrecognized
    || [];
  const { list: unrecList } = _dedupValidLabels(rawUnrec);
  _renderConditionNoteBox('unrecognized-conditions-box', 'Tanilmadi', unrecList, '(shifokorga ayting)');

  const rawRisks = seasonal?.Patient_Forecast?.Top_Risks || seasonal?.top_risks || [];
  const validTop3 = (Array.isArray(rawRisks) ? rawRisks : [])
    .filter((r) => {
      const name = r?.disease || r?.name || (Array.isArray(r) ? r[0] : null);
      if (!_isValidLabel(name)) return false;
      return !existingSeen.has(String(name).trim().toLowerCase());
    })
    .slice(0, 3);

  const factorLabels = {
    family_history: 'Oilaviy tarix',
    lifestyle_smoking: 'Chekish omili',
    bmi: 'BMI ko\'rsatkichi',
    chronic_conditions: 'Surunkali holatlar',
  };
  const usedFactors = Array.isArray(seasonal?.risk_factors)
    ? seasonal.risk_factors.map((f) => factorLabels[f] || f).filter(_isValidLabel)
    : [];
  const seasonLabel = _isValidLabel(seasonal?.season) ? _translateSeason(seasonal.season) : '';
  const fallbackParts = [
    seasonLabel ? `Fasl: ${seasonLabel}` : '',
    usedFactors.length ? `Omillar: ${usedFactors.join(', ')}` : '',
  ].filter(Boolean);
  const defaultBasis = fallbackParts.length ? fallbackParts.join('; ') : 'Mavsumiy model va bemor profili omillari';

  _drawBars('seasonal-bars', validTop3, defaultBasis);

  const recBox = document.getElementById('personal-recurrence-box');
  if (recBox) {
    const rec = seasonal?.personal_recurrence || null;
    const recStatus = rec?.status || 'insufficient_data';
    const recMsg = _isValidLabel(rec?.message) ? rec.message : "Ma'lumot yetarli emas";

    if (recStatus === 'ok') {
      const items = Array.isArray(rec?.items) ? rec.items : [];
      const chipsHtml = items.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
            ${items.map((it) => {
          const name = it?.disease_uz || it?.disease || '';
          const curYr = new Date().getFullYear();
          const yrs = Array.isArray(it?.years)
            ? it.years.map((y) => (Number(y) === curYr ? 'shu yil' : String(y))).join(', ')
            : '';
          return `<span class="recurrence-item-chip" style="font-size:12px;background:#fff;border:1px solid #99f6e4;color:#0f766e;padding:2px 8px;border-radius:10px;font-weight:600;">${esc(name)}${yrs ? `: ${esc(yrs)}` : ''}</span>`;
        }).join('')}
          </div>`
        : '';
      recBox.style.background = '#f0fdfa';
      recBox.style.border = '1.5px solid #5eead4';
      recBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-weight:700;color:#0f766e;">🔁 Shaxsiy takrorlanish</span>
          <span style="font-size:11.5px;font-weight:700;color:#0f766e;background:#ccfbf1;padding:2px 9px;border-radius:10px;">Mavsumiy naqsh</span>
        </div>
        <div id="personal-recurrence-message" style="font-size:13.5px;font-weight:600;color:#134e4a;margin-top:8px;">${esc(recMsg)}</div>
        ${chipsHtml}
      `;
    } else if (recStatus === 'no_pattern') {
      recBox.style.background = 'var(--bg-soft)';
      recBox.style.border = '1px dashed var(--border)';
      recBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-weight:700;color:var(--text-dark);">🔁 Shaxsiy takrorlanish</span>
          <span style="font-size:12px;font-weight:600;color:var(--text-muted);background:#fff;padding:3px 10px;border-radius:12px;border:1px solid var(--border);">${esc(recMsg)}</span>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">Epizodlar tarixi saqlangan, ammo joriy oy (±1 oy) oralig'ida kamida 2 xil yilda takrorlanish topilmadi.</div>
      `;
    } else {
      recBox.style.background = 'var(--bg-soft)';
      recBox.style.border = '1px dashed var(--border)';
      recBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-weight:700;color:var(--text-dark);">🔁 Shaxsiy takrorlanish</span>
          <span style="font-size:12px;font-weight:600;color:var(--text-muted);background:#fff;padding:3px 10px;border-radius:12px;border:1px solid var(--border);">${esc(recMsg)}</span>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">Takroriy mavsumiy tashxislar dinamikasi kamida bir nechta tahlil va shifokor tasdig'idan keyin shakllanadi.</div>
      `;
    }
  }

  let advice = seasonal?.season_advice || seasonal?.Patient_Forecast?.Season_Advice;
  if (!_isValidLabel(advice) && _isValidLabel(seasonal?.Patient_Forecast?.Season)) {
    advice = `Joriy fasl: ${_translateSeason(seasonal.Patient_Forecast.Season)}. Ehtiyot choralari muhim.`;
  }
  const adviceEl = document.getElementById('season-advice');
  if (adviceEl) {
    if (_isValidLabel(advice)) {
      adviceEl.style.display = 'block';
      adviceEl.innerHTML = `<strong>💡 Maslahat:</strong> ${esc(advice)}`;
    } else {
      adviceEl.style.display = 'none';
      adviceEl.innerHTML = '';
    }
  }
}

/* ── Module 2: Progression (Apriori) ── */
function _renderProgression(prog) {
  const analysis = prog?.Patient_Risk_Analysis || prog || {};
  const rawRisks = analysis?.risks || analysis?.progression_chain || [];
  const validRisks = (Array.isArray(rawRisks) ? rawRisks : []).filter((r) => {
    const name = r?.disease || r?.name;
    return _isValidLabel(name);
  });

  _drawProgression('disease-chain', validRisks);

  const alertsEl = document.getElementById('vital-alerts');
  const alertsWrap = document.getElementById('vital-alerts-wrap');
  const rawAlerts = analysis?.vital_alerts || prog?.vital_alerts || [];
  const validAlerts = (Array.isArray(rawAlerts) ? rawAlerts : []).filter(_isValidLabel);
  if (alertsEl && alertsWrap) {
    if (validAlerts.length > 0) {
      alertsWrap.style.display = 'block';
      alertsEl.innerHTML = validAlerts.map((a) => `
        <div style="background:#fffbeb;border:1px solid #fcd34d;padding:10px 14px;border-radius:6px;font-size:13px;color:#b45309;margin-bottom:8px;font-weight:500;">
          ⚠️ ${esc(a)}
        </div>
      `).join('');
    } else {
      alertsWrap.style.display = 'none';
      alertsEl.innerHTML = '';
    }
  }

  const recEl = document.getElementById('recommendations');
  const rawRecs = analysis?.recommendations || prog?.recommendations || [];
  const validRecs = (Array.isArray(rawRecs) ? rawRecs : []).filter(_isValidLabel);
  if (recEl) {
    recEl.innerHTML = validRecs.length
      ? `<ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:10px;">` +
      validRecs.map((r) => `
          <li style="display:flex;align-items:flex-start;gap:10px;font-size:13.5px;color:var(--text-dark);background:var(--bg-soft);padding:12px;border-radius:8px;border:1px solid var(--border);">
            <span style="font-size:16px;">✓</span> <span>${esc(r)}</span>
          </li>`).join('') + `</ul>`
      : '<p class="text-muted text-sm">Ma\'lumot yetarli emas</p>';
  }
}

/* ── Rules Layer Rendering Logic ── */
function _renderRules(rules) {
  const container = document.getElementById('rules-display');
  const bannerWrap = document.getElementById('emergency-banner-wrap');
  const badgeWrap = document.getElementById('rules-level-badge');
  if (bannerWrap) bannerWrap.innerHTML = ''; // Shown before results in #high-risk-warning-wrap
  if (!container) return;

  if (!rules) {
    if (badgeWrap) badgeWrap.innerHTML = '';
    container.innerHTML = '<p class="text-muted text-sm">Ma\'lumot yetarli emas.</p>';
    return;
  }

  const rawLevel = _isValidLabel(rules.level || rules.priority || rules.triage_level)
    ? String(rules.level || rules.priority || rules.triage_level).trim().toUpperCase()
    : 'ANIQLANMAGAN';
  const hasScore = rules.score != null && Number.isFinite(Number(rules.score));
  const scoreDisplay = hasScore ? `${Math.round(Number(rules.score))}` : '—';
  const flags = (Array.isArray(rules.flags) ? rules.flags : (Array.isArray(rules.symptoms_detected) ? rules.symptoms_detected : [])).filter(_isValidLabel);
  const recommendation = _isValidLabel(rules.recommendation || rules.action)
    ? (rules.recommendation || rules.action)
    : 'Sog\'lom turmush tarziga rioya qiling va rejali ko\'riklardan o\'ting.';

  let badgeColor = '#059669', badgeBg = '#ecfdf5', label = 'PAST';
  if (rawLevel === 'MEDIUM') { badgeColor = '#d97706'; badgeBg = '#fffbeb'; label = "O'RTACHA"; }
  else if (rawLevel === 'HIGH') { badgeColor = '#dc2626'; badgeBg = '#fef2f2'; label = "YUQORI"; }
  else if (rawLevel === 'CRITICAL') { badgeColor = '#991b1b'; badgeBg = '#fee2e2'; label = "KRITIK"; }
  else if (rawLevel !== 'LOW') { badgeColor = '#475569'; badgeBg = '#f1f5f9'; label = "ANIQLANMAGAN"; }

  if (badgeWrap) {
    badgeWrap.innerHTML = `<span style="background:${badgeBg}; color:${badgeColor}; border:1px solid ${badgeColor}40; padding:6px 14px; border-radius:20px; font-weight:700; font-size:13px;">Daraja: ${esc(label)} (${esc(rawLevel)})</span>`;
  }

  const flagsHtml = flags.length > 0
    ? `<div style="margin-top:16px;">
        <div style="font-size:12px; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px; letter-spacing:0.5px;">Aniqlangan klinik mezonlar va belgilar:</div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${flags.map((f) => `
            <div style="display:flex; align-items:center; gap:8px; font-size:13.5px; color:#991b1b; background:#fef2f2; border:1px solid #fee2e2; padding:8px 12px; border-radius:6px;">
              <span>⚠️</span> <span>${esc(f)}</span>
            </div>`).join('')}
        </div>
      </div>`
    : `<div style="margin-top:16px; padding:10px 14px; background:#f0fdf4; border:1px solid #dcfce7; border-radius:6px; font-size:13px; color:#166534;">
        ✅ Qoidalar bo'yicha hech qanday patologik chetlanishlar aniqlanmadi.
      </div>`;

  container.innerHTML = `
    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:16px; margin-bottom:16px;">
      <div style="background:var(--bg-soft); border:1px solid var(--border); border-radius:10px; padding:14px;">
        <div style="font-size:12px; color:var(--text-muted); font-weight:600;">QOIDA BALI</div>
        <div style="font-size:24px; font-weight:800; color:${badgeColor}; margin-top:4px;">${esc(scoreDisplay)}${hasScore ? '<span style="font-size:14px; font-weight:500; color:var(--text-muted);">/100</span>' : ''}</div>
      </div>
      <div style="background:var(--bg-soft); border:1px solid var(--border); border-radius:10px; padding:14px;">
        <div style="font-size:12px; color:var(--text-muted); font-weight:600;">BAHOLASH HOLATI</div>
        <div style="font-size:20px; font-weight:800; color:${badgeColor}; margin-top:4px;">${esc(label)}</div>
      </div>
    </div>
    <div style="background:#f8fafc; border:1px solid var(--border); border-radius:10px; padding:16px; margin-top:12px;">
      <div style="font-size:12px; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:6px; letter-spacing:0.5px;">💡 Klinik Tavsiya:</div>
      <div style="font-size:14.5px; line-height:1.6; color:var(--text-dark);">${esc(recommendation)}</div>
    </div>
    ${flagsHtml}
  `;
}

/* ── SVG Circle (uses AI riskLevel directly; never recalculates from score) ── */
function _drawCircle(score, aiRiskLevel) {
  const wrap = document.getElementById('circle-wrap');
  const heroBg = document.getElementById('result-hero-bg');
  const badge = document.getElementById('risk-level-badge');
  if (!wrap) return;

  const level = _isValidLabel(aiRiskLevel) ? String(aiRiskLevel).trim().toLowerCase() : 'unknown';

  let colorStr = '#475569';
  let gradientClass = 'low';
  let label = 'ANIQLANMAGAN';

  if (level === 'critical') {
    colorStr = '#991b1b'; gradientClass = 'critical'; label = 'KRITIK';
  } else if (level === 'high') {
    colorStr = '#dc2626'; gradientClass = 'high'; label = 'YUQORI';
  } else if (level === 'medium') {
    colorStr = '#d97706'; gradientClass = 'medium'; label = "O'RTACHA";
  } else if (level === 'low') {
    colorStr = '#059669'; gradientClass = 'low'; label = 'PAST';
  }

  if (heroBg) {
    heroBg.className = 'result-hero ' + gradientClass;
  }
  if (badge) {
    badge.textContent = level === 'unknown'
      ? "Holat darajasi: Ma'lumot yetarli emas"
      : `Holat darajasi: ${label} (${level.toUpperCase()})`;
  }

  const hasScore = score != null && Number.isFinite(score);
  const safeScore = hasScore ? Math.min(100, Math.max(0, Math.round(score))) : 0;
  const R = 64;
  const circumference = 2 * Math.PI * R;

  wrap.innerHTML = `
    <div style="position:relative; width:144px; height:144px;">
      <svg width="144" height="144" style="position:absolute; inset:0; transform:rotate(-90deg);">
        <circle cx="72" cy="72" r="${R}" fill="none" stroke="#f1f5f9" stroke-width="12" />
        <circle cx="72" cy="72" r="${R}" fill="none" stroke="${colorStr}" stroke-width="12"
                stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}" id="svg-circ"
                stroke-linecap="round" />
      </svg>
      <div class="risk-ring-text">
        <div class="risk-ring-score">${esc(hasScore ? safeScore : '—')}</div>
        <div class="risk-ring-label" style="color:${colorStr}">XAVF BALLI</div>
      </div>
    </div>
  `;

  setTimeout(() => {
    const circ = document.getElementById('svg-circ');
    if (circ && hasScore) {
      circ.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1)';
      circ.style.strokeDashoffset = circumference - (safeScore / 100) * circumference;
    }
  }, 100);
}

/* ── Module 1 Top-3 Relative Order (Kasallik, Nisbiy Tartib, Asos — foizsiz) ── */
function _drawBars(containerId, risks, defaultBasis) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!risks || !risks.length) {
    el.innerHTML = `
      <div id="seasonal-empty" style="text-align:center;padding:30px 10px;background:var(--bg-soft);border-radius:12px;border:1px dashed var(--border);">
        <div style="font-size:24px;margin-bottom:8px;">📊</div>
        <div style="font-size:14px;font-weight:700;">Ma'lumot yetarli emas</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Mavsumiy bashorat natijalari mavjud emas.</div>
      </div>`;
    return;
  }

  const rankColors = [
    ['#3b82f6', '#2563eb'],
    ['#14b8a6', '#0d9488'],
    ['#94a3b8', '#64748b'],
  ];

  const html = `<div class="disease-list">` + risks.slice(0, 3).map((r, idx) => {
    const name = r?.disease || r?.name || (Array.isArray(r) ? r[0] : 'Noma\'lum');
    const basis = _isValidLabel(r?.basis || r?.reason) ? (r.basis || r.reason) : defaultBasis;
    const [colorStart, colorEnd] = rankColors[idx] || rankColors[2];

    return `
      <div class="disease-item" style="align-items:flex-start;">
        <div class="disease-rank" style="background:linear-gradient(135deg, ${colorStart}, ${colorEnd})">${idx + 1}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div class="disease-name">${esc(name)}</div>
            <span class="disease-order-tag" style="font-size:11.5px;font-weight:700;color:${colorEnd};background:#fff;padding:2px 8px;border-radius:10px;border:1px solid var(--border);">#${idx + 1}</span>
          </div>
          <div class="disease-basis" style="font-size:12px;color:var(--text-muted);margin-top:6px;">
            <strong>Asos:</strong> ${esc(basis)}
          </div>
        </div>
      </div>
    `;
  }).join('') + `</div>
  <div id="seasonal-order-note" style="font-size:12px;color:var(--text-muted);margin-top:10px;line-height:1.45;">
    Taxminiy tartib; model sintetik ma'lumotda o'qitilgan, tashxis emas.
  </div>`;

  el.innerHTML = html;
}

/* ── Module 2 Progression Chain Vertical ── */
function _drawProgression(containerId, risks) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (!risks || !risks.length) {
    el.innerHTML = `
      <div id="progression-empty" style="text-align:center;padding:30px 10px;background:var(--bg-soft);border-radius:12px;border:1px dashed var(--border);">
        <div style="font-size:24px;margin-bottom:8px;">📊</div>
        <div style="font-size:14px;font-weight:700;">Ma'lumot yetarli emas</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Rivojlanish xavfini (Apriori) baholash uchun oldingi tashxislar tarixi yetarli emas.</div>
      </div>`;
    return;
  }

  const html = `<div class="progression-chain">` + risks.slice(0, 4).map((r, i, arr) => {
    const isSource = i === 0;
    const isTarget = i === arr.length - 1;

    let dotClass = '';
    let dotIcon = '↓';
    if (isSource) { dotClass = 'source'; dotIcon = '🦠'; }
    else if (isTarget) { dotClass = 'target'; dotIcon = '⚠️'; }

    const name = r.disease || r.name;
    const probText = _formatSafeProbText(r.probability ?? r.risk);
    const basedOn = Array.isArray(r.based_on) ? r.based_on.filter(_isValidLabel) : [];

    return `
      <div class="chain-item">
        <div class="chain-dot ${dotClass}">${dotIcon}</div>
        <div class="chain-body">
          <div class="${isSource ? 'chain-source' : 'chain-target'}">${esc(name)}</div>
          ${probText ? `<div class="chain-confidence">Ehtimollik: ${esc(probText)}</div>` : ''}
          ${basedOn.length ? `<div style="font-size:12px;color:var(--text-muted);margin-top:6px;">Asos: ${esc(basedOn.join(', '))}</div>` : ''}
        </div>
      </div>
    `;
  }).join('') + `</div>`;

  el.innerHTML = html;
}
