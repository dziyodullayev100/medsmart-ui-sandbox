// ============================================================
// followup-widget.js — Patient Follow-Up Question Banner (4B)
// ============================================================
'use strict';

(function () {
  const esc = (str) => (typeof escapeHtml === 'function'
    ? escapeHtml(str)
    : String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;'));

  const OUTCOME_OPTIONS = [
    { value: 'improved',  label: "Yaxshilandi",    icon: '😊', bg: '#dcfce7', border: '#16a34a', color: '#166534' },
    { value: 'moderate',  label: "O'rtacha",       icon: '😐', bg: '#fef3c7', border: '#d97706', color: '#92400e' },
    { value: 'no_effect', label: "Ta'sir qilmadi", icon: '😶', bg: '#f1f5f9', border: '#64748b', color: '#334155' },
    { value: 'worsened',  label: "Yomonlashdi",    icon: '😟', bg: '#fee2e2', border: '#dc2626', color: '#991b1b' },
  ];

  async function initPatientFollowups(containerId = 'patient-followups-wrap') {
    const wrap = document.getElementById(containerId);
    if (!wrap || !window.api?.patient?.getFollowups) return;

    try {
      const res = await api.patient.getFollowups({ silent: true });
      const followups = res?.data?.followups || [];
      if (!followups.length) {
        wrap.innerHTML = '';
        return;
      }

      const pendingDue = followups.filter((f) => f.status === 'pending' && f.due === true);
      const pendingFuture = followups.filter((f) => f.status === 'pending' && f.due !== true);

      if (pendingDue.length === 0 && pendingFuture.length === 0) {
        wrap.innerHTML = '';
        return;
      }

      let html = '';

      if (pendingDue.length > 0) {
        const f = pendingDue[0];
        const dueStr = String(f.dueDate || '').slice(0, 10);
        const disease = f.diagnosis?.diseaseCode ? ` (${esc(f.diagnosis.diseaseCode)})` : '';
        const docName = f.doctor?.name ? `Dr. ${esc(f.doctor.name)}` : 'Shifokor';

        html += `
          <section id="followup-due-banner" class="card" role="region" aria-labelledby="followup-banner-title"
            style="border: 2px solid #0284c7; background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border-radius: 14px; padding: 20px; margin-bottom: 20px; box-shadow: 0 4px 16px rgba(2, 132, 199, 0.12);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
              <div>
                <h3 id="followup-banner-title" style="margin:0; font-size:18px; color:#0c4a6e; font-weight:800;">
                  📋 Kuzatuv savoli
                </h3>
                <p style="margin:4px 0 0 0; font-size:13.5px; color:#0369a1;">
                  ${esc(docName)}${disease} tashxisi bo'yicha ahvolingiz qanday o'zgardi? (Muddat: <strong>${esc(dueStr)}</strong>)
                </p>
              </div>
              <span style="font-size:11.5px; background:#0284c7; color:#fff; padding:4px 10px; border-radius:12px; font-weight:700;">Javob kutilmoqda</span>
            </div>

            <div id="followup-form-alert" role="alert" aria-live="assertive" style="display:none; margin-bottom:12px; padding:10px 14px; border-radius:8px; font-size:13.5px; font-weight:600;"></div>

            <form id="followup-answer-form" data-followup-id="${esc(String(f.id))}" novalidate>
              <div role="group" aria-label="Ahvolingizni tanlang"
                style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 14px;">
                ${OUTCOME_OPTIONS.map((opt) => `
                  <button type="button" class="followup-outcome-btn" data-outcome="${esc(opt.value)}" aria-pressed="false"
                    style="padding: 14px 10px; border-radius: 12px; border: 2px solid #cbd5e1; background: #ffffff; color: #1e293b; font-size: 14px; font-weight: 700; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px; transition: all 0.15s;">
                    <span style="font-size: 22px;" aria-hidden="true">${opt.icon}</span>
                    <span>${esc(opt.label)}</span>
                  </button>
                `).join('')}
              </div>

              <div style="margin-bottom: 12px;">
                <label for="followup-note-input" style="display:block; font-size:13px; font-weight:600; color:#0c4a6e; margin-bottom:6px;">
                  Qo'shimcha izoh (ixtiyoriy, 300 belgigacha)
                </label>
                <textarea id="followup-note-input" rows="2" maxlength="300"
                  placeholder="Masalan: Haroratim tushdi yoki aksincha, nafas qisishi kuchaydi..."
                  style="width:100%; box-sizing:border-box; padding:10px 12px; border:1.5px solid #bae6fd; border-radius:8px; font-size:14px; background:#fff; color:#0f172a;"></textarea>
                <div style="text-align:right; font-size:11.5px; color:#0369a1; margin-top:4px;">
                  <span id="followup-note-count">0</span> / 300
                </div>
              </div>

              <div style="display:flex; justify-content:flex-end;">
                <button type="submit" id="btn-submit-followup" class="btn btn-primary" disabled
                  style="padding:10px 22px; font-weight:700; min-height:42px;">
                  Javobni yuborish
                </button>
              </div>
            </form>
          </section>
        `;
      }

      if (pendingFuture.length > 0) {
        const nextF = pendingFuture[0];
        const nextDueStr = String(nextF.dueDate || '').slice(0, 10);
        html += `
          <div id="followup-future-info" style="margin-bottom: 16px; padding: 12px 16px; border-radius: 12px; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; font-size: 13.5px; display:flex; align-items:center; gap:8px;">
            <span aria-hidden="true">📅</span>
            <span>Kuzatuv sanasi: <strong>${esc(nextDueStr)}</strong></span>
          </div>
        `;
      }

      wrap.innerHTML = html;

      // Bind form events if due form rendered
      const form = document.getElementById('followup-answer-form');
      if (!form) return;

      let selectedOutcome = null;
      let isSubmitting = false;

      const btns = Array.from(form.querySelectorAll('.followup-outcome-btn'));
      const submitBtn = document.getElementById('btn-submit-followup');
      const noteInput = document.getElementById('followup-note-input');
      const noteCount = document.getElementById('followup-note-count');
      const alertBox = document.getElementById('followup-form-alert');

      const showFormAlert = (msg, isError) => {
        if (!alertBox) return;
        alertBox.textContent = msg;
        alertBox.style.display = 'block';
        alertBox.style.background = isError ? '#fee2e2' : '#dcfce7';
        alertBox.style.color = isError ? '#991b1b' : '#166534';
        alertBox.style.border = isError ? '1px solid #f87171' : '1px solid #86efac';
      };

      btns.forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedOutcome = btn.getAttribute('data-outcome');
          const optSpec = OUTCOME_OPTIONS.find((o) => o.value === selectedOutcome);
          btns.forEach((b) => {
            const active = b === btn;
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
            b.style.borderColor = active && optSpec ? optSpec.border : '#cbd5e1';
            b.style.background = active && optSpec ? optSpec.bg : '#ffffff';
            b.style.color = active && optSpec ? optSpec.color : '#1e293b';
          });
          if (submitBtn) submitBtn.disabled = false;
        });
      });

      if (noteInput && noteCount) {
        noteInput.addEventListener('input', () => {
          noteCount.textContent = String(noteInput.value.length);
        });
      }

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        if (!selectedOutcome) {
          showFormAlert('Iltimos, avval 4 ta variantdan birini tanlang.', true);
          return;
        }

        const noteVal = (noteInput?.value || '').trim();
        if (noteVal.length > 300) {
          showFormAlert('Izoh 300 ta belgidan oshmasligi kerak.', true);
          return;
        }

        isSubmitting = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Yuborilmoqda...';
        }

        const followupId = form.getAttribute('data-followup-id');
        try {
          const ansRes = await api.patient.answerFollowup(followupId, {
            outcome: selectedOutcome,
            note: noteVal || null,
          }, { silent: true });

          if (!ansRes || !ansRes.success) {
            throw new Error(ansRes?.message || 'Javobni yuborib bo\'lmadi');
          }

          const banner = document.getElementById('followup-due-banner');
          if (banner) {
            if (selectedOutcome === 'worsened') {
              banner.style.borderColor = '#dc2626';
              banner.style.background = '#fef2f2';
              banner.innerHTML = `
                <div id="followup-thankyou-msg" role="status" style="color:#991b1b;">
                  <h3 style="margin:0 0 8px 0; font-size:17px;">🚨 Muhim ogohlantirish</h3>
                  <p style="margin:0; font-size:14.5px; font-weight:700; line-height:1.55;">
                    Javobingiz shifokoringizga yuborildi. Ahvolingiz og'irlashsa kutmang — darhol shifokorga yoki tez yordamga (103) murojaat qiling.
                  </p>
                </div>
              `;
            } else {
              banner.style.borderColor = '#16a34a';
              banner.style.background = '#f0fdf4';
              banner.innerHTML = `
                <div id="followup-thankyou-msg" role="status" style="color:#166534;">
                  <h3 style="margin:0 0 6px 0; font-size:17px;">✅ Javobingiz uchun rahmat!</h3>
                  <p style="margin:0; font-size:14px;">Kuzatuv javobingiz muvaffaqiyatli saqlandi.</p>
                </div>
              `;
            }
          }
        } catch (err) {
          showFormAlert(err?.message || 'Javobni saqlashda xatolik yuz berdi', true);
          isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Javobni yuborish';
          }
        }
      });
    } catch (err) {
      console.warn('[FollowupWidget] Failed to load followups:', err);
    }
  }

  window.initPatientFollowups = initPatientFollowups;
})();
