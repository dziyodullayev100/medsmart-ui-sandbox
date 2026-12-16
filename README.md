# MedSmart AI Engine 🏥🤖

> **Standalone medical AI engine** — extracted from MedSmart AI system.
> Works **WITHOUT internet**. Works **WITHOUT VPN**. 100% offline.

---

## Nima bu? | What is this?

**O'zbekcha:**
MedSmart AI tibbiy boshqaruv tizimidan ajratib olingan mustaqil AI dvigatel.
4 ta AI modul birlashtirilgan — ularni istalgan loyihada ishlatish mumkin.

**English:**
A standalone AI engine extracted from the MedSmart AI medical management system.
4 AI modules combined — ready to be used in any project independently.

```
MedSmart AI = To'liq avtomobil 🚗  (o'zgarmagan qoladi)
MedSmart_AI_Engine = Faqat dvigatel 🔧  (alohida rivojlantiriladi)
```

---

## 4 ta AI Modul | 4 AI Modules

| # | Modul | Algorithm | Aniqlik | Offline |
|---|-------|-----------|---------|---------|
| 1 | **Seasonal Prediction** (Mavsumiy bashorat) | **GradientBoostingClassifier** | **94.23%** 🎯 | ✅ |
| 2 | **Disease Progression** (Kasallik zanjiri) | Apriori Association Rules | 82+ rules | ✅ |
| 3 | **Medical Chatbot** (Tibbiy chatbot) | Rule-based NLP | UZ + EN | ✅ |
| 4 | **Triage System** (Saralash tizimi) | Logic threshold | HIGH/MED/LOW | ✅ |

---

## O'rnatish | Installation

```bash
# 1. Clone or copy the engine folder
cd MedSmart_AI_Engine

# 2. Create virtual environment (recommended)
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Linux/Mac

# 3. Install dependencies
pip install -r requirements.txt
```

---

## Modellarni o'rgatish | Train Models

> ⚠️ **Birinchi marta ishlatishdan oldin bu qadamni bajarishingiz shart!**
> **You MUST run this before starting the engine for the first time!**

```bash
# Default (5-fold CV)
python training/train_all.py

# CV foldlarini o'zgartirish
python training/train_all.py --cv 4        # 4-fold
python training/train_all.py --cv 5        # 5-fold (default)

# Model tekshiruvi bilan
python training/train_all.py --cv 5 --verify
```

**Natija | Output:**
```
  ╔══════════════════════════════════════════╗
  ║  MedSmart AI Engine — Training Complete  ║
  ╠══════════════════════════════════════════╣
  ║  Seasonal:    [OK] Accuracy: 94.2%       ║
  ║  Progression: [OK] 82 rules found        ║
  ║  Models dir:  models/                    ║
  ║  Training:    15000 rows                 ║
  ╚══════════════════════════════════════════╝
```

**Model parametrlari:**
- **Algorithm**: `GradientBoostingClassifier` (`n_estimators=300, max_depth=5`)
- **Accuracy**: **94.23%** | **F1-Score**: 94.18%
- **CV** (5-fold StratifiedKFold): mean=94.23% ± 0.19%
- **Features**: 8 ta (`age`, `month`, `season`, `prev_disease`, `chronic`, `age_group`, `is_elderly`, `chronic_count`)
- **Diseases**: 11 class (`Allergy`, `Asthma`, `Bronchitis`, `Diabetes`, `Gastritis`, `Heart Disease`, `Hypertension`, `Influenza`, `Obesity`, `Pneumonia`, `Stroke`)

---

## Ishga tushirish | Start Engine

```bash
python run.py
```

```bash
# Custom port
python run.py --port 8002

# Force retrain before start
python run.py --retrain
```

**→ http://localhost:8001/docs** ✅  (Swagger UI)

> Port **8001** — MedSmart AI (original) is on port **8000**. No conflict.

---

## API Endpointlar | API Endpoints

| Method | Path | Tavsif |
|--------|------|--------|
| `GET`  | `/health` | Engine holati |
| `GET`  | `/ai/metrics` | Model ko'rsatkichlari |
| `POST` | `/ai/seasonal-prediction` | Mavsumiy kasallik bashorati |
| `POST` | `/ai/disease-progression` | Kasallik progressi tahlili |
| `POST` | `/ai/chat` | Tibbiy chatbot (UZ+EN) |
| `POST` | `/ai/triage` | Tibbiy saralash (HIGH/MED/LOW) |
| `POST` | `/ai/full-analysis` | ⭐ Barcha 4 modul birlashgan |
| `POST` | `/ai/translate-symptoms` | O'zbekcha → English tarjima |

---

## API Misollari | API Examples

### 1. Health Check
```bash
curl http://localhost:8001/health
```
```json
{
  "status": "healthy",
  "service": "MedSmart AI Engine",
  "version": "1.0.0",
  "port": 8001
}
```

---

### 2. Mavsumiy Bashorat | Seasonal Prediction
```bash
curl -X POST http://localhost:8001/ai/seasonal-prediction \
  -H "Content-Type: application/json" \
  -d '{
    "patient_id": 1,
    "age": 45,
    "month": 3,
    "season": "Spring",
    "previous_diseases": ["Hypertension"],
    "chronic_conditions": ["Diabetes"]
  }'
```
```json
{
  "Patient Forecast": {
    "Top Risks": [
      {"disease": "Allergy",  "risk": 93.0},
      {"disease": "Asthma",   "risk": 7.0}
    ],
    "Season Advice": "Allergiya triggerlarini kuzating, changdon miqdori yuqori."
  },
  "confidence": 87
}
```

---

### 3. Kasallik Progressi | Disease Progression
```bash
curl -X POST http://localhost:8001/ai/disease-progression \
  -H "Content-Type: application/json" \
  -d '{
    "patient_id": 1,
    "history": [
      {"disease": "Hypertension", "severity": "moderate"},
      {"disease": "Diabetes",     "severity": "mild"}
    ],
    "vitals": {"bloodPressure": "150/95", "heartRate": 88}
  }'
```
```json
{
  "Patient Risk Analysis": {
    "Future Risks": [
      {"disease": "Heart Disease", "probability": "72.0%", "confidence": 0.72},
      {"disease": "Stroke",        "probability": "58.0%", "confidence": 0.58}
    ],
    "Overall Risk Level": "High",
    "Risk Score": 45
  }
}
```

---

### 4. Tibbiy Chatbot | Medical Chat
```bash
curl -X POST http://localhost:8001/ai/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "bosh og'\''riyapti va isitma bor",
    "session_id": "user123"
  }'
```
```json
{
  "reply": "Xabaringizda quyidagi simptomlar aniqlandim: **headache, fever**...",
  "metadata": {
    "intent": "symptom_check",
    "symptoms_detected": ["headache", "fever"],
    "emergency": false,
    "language": "uz"
  }
}
```

---

### 5. Triage
```bash
curl -X POST http://localhost:8001/ai/triage \
  -H "Content-Type: application/json" \
  -d '{
    "symptoms": ["chest pain", "shortness of breath"],
    "age": 71,
    "severity": "severe",
    "duration_days": 1
  }'
```
```json
{
  "triage_level": "HIGH",
  "recommendation": "...seek emergency care immediately or call 103...",
  "seek_emergency": true,
  "estimated_wait": "Immediate"
}
```

---

### 6. ⭐ Full Analysis (Barcha 4 modul)
```bash
curl -X POST http://localhost:8001/ai/full-analysis \
  -H "Content-Type: application/json" \
  -d '{
    "age": 45,
    "month": 3,
    "season": "Spring",
    "previous_diseases": ["Hypertension"],
    "chronic_conditions": ["Diabetes"],
    "disease_history": [{"disease": "Hypertension", "severity": "moderate"}],
    "vitals": {"bloodPressure": "150/95", "heartRate": 88},
    "message": "bosh og'\''riyapti",
    "session_id": "abc123",
    "symptoms_for_triage": ["headache", "dizziness"],
    "severity": "moderate",
    "duration_days": 3
  }'
```
```json
{
  "patient_age": 45,
  "analysis_date": "2026-04-10T08:00:00Z",
  "seasonal":     { "top_risks": [...], "season_advice": "..." },
  "progression":  { "risks": [...], "risk_level": "High" },
  "chat":         { "reply": "...", "metadata": {...} },
  "triage":       { "priority": "MEDIUM", "seek_emergency": false },
  "overall_risk_score": 65,
  "summary": "Patient (age 45) has High progression risk. Top seasonal risk: Allergy. Triage: MEDIUM."
}
```

---

## Testlar | Run Tests

```bash
# All tests
python -m pytest tests/ -v

# Individual
python -m pytest tests/test_triage.py -v
python -m pytest tests/test_chat.py -v
python -m pytest tests/test_seasonal.py -v
python -m pytest tests/test_progression.py -v
```

---

## MedSmart AI ga ulash | Connect to MedSmart AI

### Node.js (backend/controllers/aiController.js)

```javascript
const { MedSmartAIConnector } = require('../../MedSmart_AI_Engine/integrations/medsmart_connector');

const ai = new MedSmartAIConnector('http://localhost:8001');

// Seasonal prediction
const result = await ai.predictSeasonal({
  patient_id: req.body.patientId,
  age: 45, month: 3, season: 'Spring',
  previous_diseases: ['Hypertension'],
  chronic_conditions: ['Diabetes'],
});

// Full analysis
const full = await ai.fullAnalysis(patientData);
```

**Offline fallback built-in** — if engine is down, returns safe fallback response (no crash).

---

## Boshqa loyihaga ulash | Use in Other Python Project

```python
from integrations.python_client import MedSmartAIClient

client = MedSmartAIClient('http://localhost:8001')

# Health check
if client.health_check():

    # Seasonal prediction
    result = client.predict_seasonal(
        age=45, month=3, season='Spring',
        diseases=['Hypertension'], chronic=['Diabetes']
    )

    # Full analysis
    full = client.full_analysis({
        'age': 45, 'month': 3, 'season': 'Spring',
        'symptoms_for_triage': ['headache'],
        'message': 'bosh og\'riyapti',
    })
```

**Demo run:**
```bash
python integrations/python_client.py
```

---

## Papka tuzilmasi | Folder Structure

```
MedSmart_AI_Engine/
├── run.py                    ← Start: python run.py (port 8001)
├── requirements.txt
├── setup.py
├── .env.example
├── README.md
│
├── core/                     ← 4 AI class modullari
│   ├── seasonal.py           ← SeasonalPredictor
│   ├── progression.py        ← DiseaseProgressionAnalyzer
│   ├── chatbot.py            ← MedicalChatbot
│   └── triage.py             ← TriageSystem
│
├── api/                      ← FastAPI server
│   ├── main.py               ← 7 endpoints
│   └── schemas/              ← Pydantic models
│
├── models/                   ← .pkl fayllar (train keyin paydo bo'ladi)
│   ├── seasonal_model.pkl
│   ├── progression_rules.pkl
│   └── encoders/
│
├── training/                 ← O'qitish skriptlari
│   ├── train_all.py          ← python training/train_all.py
│   ├── seasonal_train.py
│   └── progression_train.py
│
├── data/                     ← CSV ma'lumotlar
│   └── historical_data.csv
│
├── utils/                    ← Yordamchi modullar
│   ├── medical_chat.py       ← NLP dvigatel (offline)
│   └── metrics.py
│
├── integrations/             ← Boshqa loyihalarga ulanish
│   ├── medsmart_connector.js ← Node.js
│   └── python_client.py      ← Python
│
└── tests/                    ← Unit testlar
    ├── test_seasonal.py
    ├── test_progression.py
    ├── test_chat.py
    └── test_triage.py
```

---

## Tezkor Boshlash | Quick Start (3 commands)

```bash
cd MedSmart_AI_Engine
pip install -r requirements.txt
python training/train_all.py
python run.py
```
→ **http://localhost:8001/docs** ✅

---

## Kelajak Rejalar | Future Plans

- [ ] Real klinik dataset qo'shish (Ko'proq bemor ma'lumotlari)
- [x] ~~Model aniqligini 90%+ ga oshirish~~ ✅ **Bajarildi! 94.23% (GradientBoosting)**
- [x] ~~Dinamik kross-validatsiya (--cv N)~~ ✅ **Bajarildi!**
- [ ] Chatbot yaxshilash (ko'proq simptomlar — 100+)
- [ ] Yangi kasalliklar qo'shish (COVID-19, Monkeypox, ...)
- [ ] REST API → gRPC ko'chirish (tezlik uchun)
- [ ] Docker image yaratish
- [ ] Continuous learning (yangi ma'lumotlar bilan avtomatik qayta o'qitish)
- [ ] PyPI ga chiqarish: `pip install medsmart-ai-engine`

---

## Muhim Eslatmalar | Important Notes

> ⚠️ **Original MedSmart AI** (`Med_Smart0/ai_service/`) — **O'ZGARMAYDI**
> This engine is a **separate copy** — the original project stays untouched.

| | MedSmart AI (original) | MedSmart AI Engine (new) |
|-|------------------------|--------------------------|
| **Port** | 8000 | 8001 |
| **Purpose** | Full medical system | Standalone AI engine |
| **Modified?** | ❌ Never | ✅ Active development |

---

## Litsenziya | License

MIT License © 2026 MedSmart AI Team
