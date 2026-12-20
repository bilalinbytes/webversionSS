export type ResearchDataType =
  | "string"
  | "int"
  | "float"
  | "date"
  | "percent"
  | "binary"
  | "categorical";

export interface ResearchColumnSpec {
  /** Stable snake_case identifier for SPSS / R / Python / Data Dictionary */
  key: string;
  /** Human-readable Excel column header */
  header: string;
  /** Row 3 grouped banner label (merged dynamically across consecutive columns with same group) */
  group: string;
  dataType: ResearchDataType;
  unit?: string;
  validRange?: string;
  source: "Identity / Baseline" | "Patient Mobile App" | "Schema (when recorded)" | "Doctor Dashboard" | "Derived (Formula)" | "Derived (Summary)";
  definition: string;
  width: number;
  align: "left" | "center" | "right";
  wrapText?: boolean;
  /** Omitted when deidentified === true */
  pii?: boolean;
  /** Optional formula number format override */
  numFmt?: string;
  /** Only included when includeItemLevelScores === true */
  itemLevel?: boolean;
}

export interface ResearchSheetSchema {
  sheetName: string;
  title: string;
  subtitle: string;
  tabColor: string;
  freezeCols: number;
  columns: ResearchColumnSpec[];
}

// ── 1. Patients_Master (1 row per patient) ──────────────────────────────────
export const PATIENTS_MASTER_COLUMNS: ResearchColumnSpec[] = [
  // Identity
  { key: "study_id", header: "Study ID", group: "Identity & Demographics", dataType: "string", source: "Derived (Summary)", definition: "Sequential anonymized study identifier within this export (e.g., SS-001).", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Identity & Demographics", dataType: "string", source: "Identity / Baseline", definition: "Short patient identifier derived from UUID (P-XXXXXXXX).", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Identity & Demographics", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 22, align: "left", pii: true },
  { key: "mobile", header: "Mobile No.", group: "Identity & Demographics", dataType: "string", source: "Identity / Baseline", definition: "Primary contact phone number (omitted in de-identified mode).", width: 16, align: "center", pii: true },
  { key: "age_yrs", header: "Age (yrs)", group: "Identity & Demographics", dataType: "int", unit: "years", validRange: "0–120", source: "Identity / Baseline", definition: "Age calculated from date of birth.", width: 10, align: "center" },
  { key: "sex", header: "Sex", group: "Identity & Demographics", dataType: "categorical", validRange: "M / F / Other", source: "Identity / Baseline", definition: "Normalized biological sex.", width: 8, align: "center" },
  { key: "enrollment_date", header: "Enrollment Date", group: "Identity & Demographics", dataType: "date", validRange: "YYYY-MM-DD", source: "Identity / Baseline", definition: "Date patient was registered on Saans Sync.", width: 16, align: "center" },

  // Diagnosis & History
  { key: "diagnosis_group", header: "Diagnosis Group", group: "Diagnosis & Clinical History", dataType: "categorical", validRange: "Asthma / COPD / ILD / Bronchiectasis / Post ICU / Other", source: "Identity / Baseline", definition: "Primary clinical track / dashboard assignment.", width: 18, align: "center" },
  { key: "primary_diagnosis", header: "Primary Diagnosis", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Recorded primary respiratory diagnosis.", width: 26, align: "left", wrapText: true },
  { key: "disease_subtype", header: "Disease Subtype", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Detailed subtype, histology, or cause when available.", width: 24, align: "left", wrapText: true },
  { key: "comorbidities", header: "Co-morbidities", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Reported comorbid conditions.", width: 24, align: "left", wrapText: true },
  { key: "occupation", header: "Occupation", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Patient occupation.", width: 18, align: "left" },
  { key: "significant_exposure", header: "Significant Exposure", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Occupational or environmental respiratory exposure.", width: 22, align: "left", wrapText: true },
  { key: "smoking_status", header: "Smoking Status", group: "Diagnosis & Clinical History", dataType: "categorical", source: "Identity / Baseline", definition: "Recorded smoking status.", width: 14, align: "center" },
  { key: "smoking_index", header: "Smoking Index", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Smoking index / pack-year exposure if recorded.", width: 14, align: "center" },
  { key: "alcohol_status", header: "Alcohol Status", group: "Diagnosis & Clinical History", dataType: "categorical", source: "Identity / Baseline", definition: "Recorded alcohol use status.", width: 14, align: "center" },
  { key: "past_history", header: "Past Medical History", group: "Diagnosis & Clinical History", dataType: "string", source: "Identity / Baseline", definition: "Relevant past medical history (e.g., TB, surgery).", width: 26, align: "left", wrapText: true },

  // Baseline Physiology & Support
  { key: "baseline_spo2_pct", header: "Baseline SpO2 (%)", group: "Baseline Physiology & PFT", dataType: "float", unit: "%", validRange: "50–100", source: "Identity / Baseline", definition: "Baseline resting oxygen saturation.", width: 15, align: "right", numFmt: "0.0" },
  { key: "baseline_hr_bpm", header: "Baseline HR (bpm)", group: "Baseline Physiology & PFT", dataType: "int", unit: "bpm", validRange: "30–220", source: "Identity / Baseline", definition: "Baseline resting heart rate.", width: 15, align: "right" },
  { key: "baseline_6mwd_m", header: "Baseline 6MWD (m)", group: "Baseline Physiology & PFT", dataType: "int", unit: "m", validRange: "0–1000", source: "Identity / Baseline", definition: "Six-minute walk distance from baseline/latest PFT.", width: 16, align: "right" },
  { key: "baseline_fev1_l", header: "Latest FEV1 (L)", group: "Baseline Physiology & PFT", dataType: "float", unit: "L", source: "Doctor Dashboard", definition: "Most recent recorded FEV1.", width: 14, align: "right", numFmt: "0.00" },
  { key: "baseline_fvc_l", header: "Latest FVC (L)", group: "Baseline Physiology & PFT", dataType: "float", unit: "L", source: "Doctor Dashboard", definition: "Most recent recorded FVC.", width: 14, align: "right", numFmt: "0.00" },
  { key: "baseline_fev1_fvc_pct", header: "Latest FEV1/FVC (%)", group: "Baseline Physiology & PFT", dataType: "float", unit: "%", source: "Doctor Dashboard", definition: "Most recent FEV1/FVC ratio.", width: 16, align: "right", numFmt: "0.0" },
  { key: "baseline_dlco_pct", header: "Latest DLCO (%)", group: "Baseline Physiology & PFT", dataType: "float", unit: "% pred", source: "Doctor Dashboard", definition: "Most recent DLCO percent predicted.", width: 15, align: "right", numFmt: "0.0" },
  { key: "respiratory_support", header: "Respiratory Support", group: "Baseline Physiology & PFT", dataType: "string", source: "Doctor Dashboard", definition: "Active home oxygen / BiPAP / ventilator / tracheostomy support.", width: 24, align: "left", wrapText: true },

  // Engagement Summary
  { key: "period_start", header: "Period Start", group: "Longitudinal Engagement", dataType: "date", validRange: "YYYY-MM-DD", source: "Derived (Summary)", definition: "Start of reporting period for this patient.", width: 14, align: "center" },
  { key: "period_end", header: "Period End", group: "Longitudinal Engagement", dataType: "date", validRange: "YYYY-MM-DD", source: "Derived (Summary)", definition: "End of reporting period for this patient.", width: 14, align: "center" },
  { key: "days_in_period", header: "Days in Period", group: "Longitudinal Engagement", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Total calendar days in reporting window.", width: 14, align: "right" },
  { key: "days_logged", header: "Days Logged", group: "Longitudinal Engagement", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Distinct days with at least one patient log.", width: 13, align: "right" },
  { key: "logging_adherence_pct", header: "Logging Adherence (%)", group: "Longitudinal Engagement", dataType: "percent", unit: "%", validRange: "0–100%", source: "Derived (Formula)", definition: "Excel formula: Days Logged / Days in Period.", width: 18, align: "right", numFmt: "0.0%" },

  // Key Longitudinal Outcomes
  { key: "first_spo2_rest", header: "First SpO2 Rest (%)", group: "Key Longitudinal Outcomes", dataType: "float", unit: "%", source: "Derived (Summary)", definition: "First recorded resting SpO2 in period.", width: 16, align: "right", numFmt: "0.0" },
  { key: "latest_spo2_rest", header: "Latest SpO2 Rest (%)", group: "Key Longitudinal Outcomes", dataType: "float", unit: "%", source: "Derived (Summary)", definition: "Most recent resting SpO2 in period.", width: 16, align: "right", numFmt: "0.0" },
  { key: "delta_spo2_rest", header: "SpO2 Δ (Latest - First)", group: "Key Longitudinal Outcomes", dataType: "float", unit: "%", source: "Derived (Formula)", definition: "Excel formula: Latest SpO2 Rest - First SpO2 Rest.", width: 18, align: "right", numFmt: "+0.0;-0.0;0.0" },
  { key: "min_spo2_rest", header: "Min SpO2 Rest (%)", group: "Key Longitudinal Outcomes", dataType: "float", unit: "%", source: "Derived (Summary)", definition: "Lowest recorded resting SpO2 in period.", width: 16, align: "right", numFmt: "0.0" },
  { key: "avg_spo2_rest", header: "Mean SpO2 Rest (%)", group: "Key Longitudinal Outcomes", dataType: "float", unit: "%", source: "Derived (Summary)", definition: "Mean resting SpO2 across logged days.", width: 16, align: "right", numFmt: "0.0" },
  { key: "latest_mmrc", header: "Latest mMRC", group: "Key Longitudinal Outcomes", dataType: "int", unit: "grade", validRange: "0–4", source: "Derived (Summary)", definition: "Most recent mMRC dyspnea grade.", width: 13, align: "center" },
  { key: "max_mmrc", header: "Max mMRC", group: "Key Longitudinal Outcomes", dataType: "int", unit: "grade", validRange: "0–4", source: "Derived (Summary)", definition: "Worst (highest) mMRC dyspnea grade in period.", width: 12, align: "center" },
  { key: "latest_risk_score", header: "Latest Risk Score", group: "Risk & Care Summary", dataType: "float", validRange: "0–10+", source: "Doctor Dashboard", definition: "Most recent computed global red-flag score.", width: 15, align: "right", numFmt: "0.0" },
  { key: "risk_level", header: "Risk Level", group: "Risk & Care Summary", dataType: "categorical", validRange: "Stable / Moderate / High / Critical", source: "Derived (Summary)", definition: "Risk category derived from latest global score.", width: 14, align: "center" },
  { key: "active_med_count", header: "Active Meds (#)", group: "Risk & Care Summary", dataType: "int", unit: "count", source: "Doctor Dashboard", definition: "Number of currently active prescribed medications.", width: 14, align: "right" },
  { key: "alert_count", header: "Total Alerts (#)", group: "Risk & Care Summary", dataType: "int", unit: "count", source: "Doctor Dashboard", definition: "Total recorded alerts in cohort window.", width: 14, align: "right" },
  { key: "unacked_alert_count", header: "Open Alerts (#)", group: "Risk & Care Summary", dataType: "int", unit: "count", source: "Doctor Dashboard", definition: "Unacknowledged, unsuppressed alerts.", width: 14, align: "right" },
];

// ── 2. Daily_Logs (1 row per patient-day; VAS columns appended dynamically) ──
export const DAILY_LOGS_BASE_COLUMNS: ResearchColumnSpec[] = [
  { key: "study_id", header: "Study ID", group: "Record Key", dataType: "string", source: "Derived (Summary)", definition: "Foreign key matching Patients_Master.study_id.", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Foreign key matching Patients_Master.uhid.", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 20, align: "left", pii: true },
  { key: "log_date", header: "Log Date", group: "Record Key", dataType: "date", validRange: "YYYY-MM-DD", source: "Patient Mobile App", definition: "Calendar date of daily check-in.", width: 14, align: "center" },
  { key: "day_from_enrollment", header: "Day # From Enroll", group: "Record Key", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Days elapsed since enrollment date (0 = enrollment day).", width: 15, align: "right" },
  { key: "diagnosis_group", header: "Diagnosis Group", group: "Record Key", dataType: "categorical", source: "Identity / Baseline", definition: "Primary clinical diagnosis group.", width: 16, align: "center" },

  { key: "spo2_rest_pct", header: "SpO2 Rest (%)", group: "Vitals & Dyspnea", dataType: "float", unit: "%", validRange: "50–100", source: "Patient Mobile App", definition: "Resting pulse oximetry saturation.", width: 14, align: "right", numFmt: "0.0" },
  { key: "spo2_exertion_pct", header: "SpO2 Exertion (%)", group: "Vitals & Dyspnea", dataType: "float", unit: "%", validRange: "50–100", source: "Patient Mobile App", definition: "Post-exertion pulse oximetry saturation.", width: 16, align: "right", numFmt: "0.0" },
  { key: "spo2_drop_pct", header: "Exertion Δ SpO2 (%)", group: "Vitals & Dyspnea", dataType: "float", unit: "%", source: "Derived (Formula)", definition: "Excel formula: SpO2 Exertion - SpO2 Rest.", width: 16, align: "right", numFmt: "+0.0;-0.0;0.0" },
  { key: "heart_rate_bpm", header: "Heart Rate (bpm)", group: "Vitals & Dyspnea", dataType: "int", unit: "bpm", validRange: "30–220", source: "Patient Mobile App", definition: "Recorded heart rate.", width: 15, align: "right" },
  { key: "mmrc_score", header: "mMRC (0–4)", group: "Vitals & Dyspnea", dataType: "int", unit: "grade", validRange: "0–4", source: "Patient Mobile App", definition: "Modified Medical Research Council dyspnea grade.", width: 12, align: "center" },
  { key: "oxygen_litres", header: "O2 Flow (L/min)", group: "Vitals & Dyspnea", dataType: "float", unit: "L/min", source: "Patient Mobile App", definition: "Recorded supplemental oxygen flow change/value.", width: 14, align: "right", numFmt: "0.0" },

  { key: "aqi_value", header: "AQI", group: "Environment & Activity", dataType: "int", validRange: "0–500+", source: "Patient Mobile App", definition: "Air Quality Index on log date.", width: 10, align: "right" },
  { key: "pm25", header: "PM2.5 (µg/m³)", group: "Environment & Activity", dataType: "float", unit: "µg/m³", source: "Patient Mobile App", definition: "Ambient PM2.5 reading.", width: 14, align: "right", numFmt: "0.0" },
  { key: "pm10", header: "PM10 (µg/m³)", group: "Environment & Activity", dataType: "float", unit: "µg/m³", source: "Patient Mobile App", definition: "Ambient PM10 reading.", width: 14, align: "right", numFmt: "0.0" },
  { key: "step_count", header: "Step Count", group: "Environment & Activity", dataType: "int", unit: "steps", source: "Patient Mobile App", definition: "Daily step count.", width: 12, align: "right", numFmt: "#,##0" },
  { key: "pedal_edema", header: "Pedal Edema (0/1)", group: "Environment & Activity", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Presence of ankle/pedal swelling.", width: 15, align: "center" },

  { key: "med_taken_count", header: "Meds Taken (#)", group: "Adherence & Side Effects", dataType: "int", unit: "count", source: "Patient Mobile App", definition: "Number of medications marked taken.", width: 14, align: "right" },
  { key: "med_prescribed_count", header: "Meds Logged (#)", group: "Adherence & Side Effects", dataType: "int", unit: "count", source: "Patient Mobile App", definition: "Total medications evaluated in compliance checklist.", width: 14, align: "right" },
  { key: "med_adherence_pct", header: "Daily Med Adherence (%)", group: "Adherence & Side Effects", dataType: "percent", unit: "%", validRange: "0–100%", source: "Derived (Formula)", definition: "Excel formula: Meds Taken / Meds Logged.", width: 19, align: "right", numFmt: "0.0%" },
  { key: "side_effects", header: "Reported Side Effects", group: "Adherence & Side Effects", dataType: "string", source: "Patient Mobile App", definition: "Comma-separated drug side effects reported on this day.", width: 24, align: "left", wrapText: true },
];

// Shared key columns for every disease-specific log sheet
const DISEASE_LOG_KEY_COLS: ResearchColumnSpec[] = [
  { key: "study_id", header: "Study ID", group: "Record Key", dataType: "string", source: "Derived (Summary)", definition: "Foreign key matching Patients_Master.study_id.", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Foreign key matching Patients_Master.uhid.", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 20, align: "left", pii: true },
  { key: "log_date", header: "Log Date", group: "Record Key", dataType: "date", validRange: "YYYY-MM-DD", source: "Patient Mobile App", definition: "Calendar date of daily check-in.", width: 14, align: "center" },
  { key: "day_from_enrollment", header: "Day # From Enroll", group: "Record Key", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Days elapsed since enrollment date.", width: 15, align: "right" },
  { key: "spo2_rest_pct", header: "SpO2 Rest (%)", group: "Shared Vitals", dataType: "float", unit: "%", validRange: "50–100", source: "Patient Mobile App", definition: "Resting SpO2 on log date.", width: 14, align: "right", numFmt: "0.0" },
  { key: "mmrc_score", header: "mMRC (0–4)", group: "Shared Vitals", dataType: "int", validRange: "0–4", source: "Patient Mobile App", definition: "mMRC dyspnea grade on log date.", width: 12, align: "center" },
  { key: "aqi_value", header: "AQI", group: "Shared Vitals", dataType: "int", source: "Patient Mobile App", definition: "Ambient AQI on log date.", width: 10, align: "right" },
];

// ── 3. Asthma_Logs ──────────────────────────────────────────────────────────
export const ASTHMA_LOG_COLUMNS: ResearchColumnSpec[] = [
  ...DISEASE_LOG_KEY_COLS,
  { key: "rescue_inhaler_puffs", header: "Rescue Puffs", group: "Asthma Metrics (Mobile)", dataType: "int", unit: "puffs", validRange: "0–30", source: "Patient Mobile App", definition: "Number of rescue inhaler puffs used.", width: 13, align: "right" },
  { key: "pefr_lpm", header: "PEFR (L/min)", group: "Asthma Metrics (Mobile)", dataType: "int", unit: "L/min", validRange: "50–800", source: "Patient Mobile App", definition: "Peak expiratory flow rate reading.", width: 14, align: "right", numFmt: "#,##0" },
  { key: "pefr_personal_best_lpm", header: "PEFR Best (L/min)", group: "Asthma Metrics (Schema)", dataType: "int", unit: "L/min", source: "Schema (when recorded)", definition: "Recorded personal best PEFR.", width: 16, align: "right", numFmt: "#,##0" },
  { key: "pefr_pct_best", header: "PEFR % of Best", group: "Asthma Metrics (Schema)", dataType: "percent", unit: "%", source: "Derived (Formula)", definition: "Excel formula: PEFR / PEFR Best.", width: 15, align: "right", numFmt: "0.0%" },
  { key: "night_waking", header: "Night Waking (0/1)", group: "Asthma Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Awakened at night due to asthma symptoms.", width: 16, align: "center" },
  { key: "controller_taken", header: "Controller Taken (0/1)", group: "Asthma Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Controller inhaler taken as prescribed.", width: 18, align: "center" },
  { key: "asthma_control_q1", header: "Control Q1 (0/1)", group: "Asthma Control Items", dataType: "binary", validRange: "0=No, 1=Yes", source: "Schema (when recorded)", definition: "Asthma control question 1 response.", width: 15, align: "center", itemLevel: true },
  { key: "asthma_control_q2", header: "Control Q2 (0/1)", group: "Asthma Control Items", dataType: "binary", validRange: "0=No, 1=Yes", source: "Schema (when recorded)", definition: "Asthma control question 2 response.", width: 15, align: "center", itemLevel: true },
  { key: "asthma_control_q3", header: "Control Q3 (0/1)", group: "Asthma Control Items", dataType: "binary", validRange: "0=No, 1=Yes", source: "Schema (when recorded)", definition: "Asthma control question 3 response.", width: 15, align: "center", itemLevel: true },
  { key: "asthma_control_q4", header: "Control Q4 (0/1)", group: "Asthma Control Items", dataType: "binary", validRange: "0=No, 1=Yes", source: "Schema (when recorded)", definition: "Asthma control question 4 response.", width: 15, align: "center", itemLevel: true },
  { key: "asthma_control_yes_count", header: "Control Yes Count (0–4)", group: "Asthma Metrics (Schema)", dataType: "int", validRange: "0–4", source: "Schema (when recorded)", definition: "Number of 'Yes' responses in asthma control screener.", width: 19, align: "center" },
  { key: "asthma_control_status", header: "Control Status", group: "Asthma Metrics (Schema)", dataType: "categorical", source: "Schema (when recorded)", definition: "Well / Partly / Uncontrolled status when recorded.", width: 18, align: "center" },
];

// ── 4. COPD_Logs ────────────────────────────────────────────────────────────
export const COPD_LOG_COLUMNS: ResearchColumnSpec[] = [
  ...DISEASE_LOG_KEY_COLS,
  { key: "energy_level_0_10", header: "Energy Level (0–10)", group: "COPD Metrics (Mobile)", dataType: "int", validRange: "0–10", source: "Patient Mobile App", definition: "Patient-reported energy level.", width: 16, align: "center" },
  { key: "chest_heaviness_0_10", header: "Chest Heaviness (0–10)", group: "COPD Metrics (Mobile)", dataType: "int", validRange: "0–10", source: "Patient Mobile App", definition: "Patient-reported chest heaviness.", width: 18, align: "center" },
  { key: "sputum_colour", header: "Sputum Colour", group: "COPD Metrics (Mobile)", dataType: "categorical", source: "Patient Mobile App", definition: "Sputum colour category.", width: 16, align: "center" },
  { key: "sputum_volume", header: "Sputum Volume", group: "COPD Metrics (Mobile)", dataType: "categorical", source: "Patient Mobile App", definition: "Sputum volume category.", width: 16, align: "center" },
  { key: "sleep_disturbed", header: "Sleep Disturbed (0/1)", group: "COPD Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Sleep disturbed by respiratory symptoms.", width: 17, align: "center" },
  { key: "exercise_tol_decreased", header: "Exercise Tol Decreased (0/1)", group: "COPD Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Reported decreased exercise tolerance.", width: 22, align: "center" },
  { key: "wheezing", header: "Wheezing (0/1)", group: "COPD Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Wheezing present.", width: 14, align: "center" },
  { key: "step_count", header: "Step Count", group: "COPD Metrics (Schema)", dataType: "int", unit: "steps", source: "Schema (when recorded)", definition: "Daily step count.", width: 13, align: "right", numFmt: "#,##0" },
  { key: "exercise_tol_good", header: "Exercise Tol Good (0/1)", group: "COPD Metrics (Schema)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Schema (when recorded)", definition: "Good exercise tolerance flag when recorded.", width: 19, align: "center" },
  { key: "cough_frequency_0_4", header: "Cough Freq (0–4)", group: "COPD Metrics (Schema)", dataType: "int", validRange: "0–4", source: "Schema (when recorded)", definition: "Cough frequency score when recorded.", width: 15, align: "center" },
  { key: "haemoptysis_volume", header: "Haemoptysis Volume", group: "COPD Metrics (Schema)", dataType: "categorical", source: "Schema (when recorded)", definition: "Blood-tinged sputum volume if recorded.", width: 18, align: "center" },
];

// ── 5. ILD_Logs ─────────────────────────────────────────────────────────────
const KBILD_ITEM_COLS: ResearchColumnSpec[] = Array.from({ length: 15 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  return {
    key: `kbild_q${num}`,
    header: `K-BILD Q${idx + 1}`,
    group: "K-BILD Item Responses (Q1–Q15)",
    dataType: "int" as const,
    validRange: "1–7",
    source: "Schema (when recorded)" as const,
    definition: `K-BILD questionnaire item ${idx + 1} raw response when recorded.`,
    width: 11,
    align: "center" as const,
    itemLevel: true,
  };
});

export const ILD_LOG_COLUMNS: ResearchColumnSpec[] = [
  ...DISEASE_LOG_KEY_COLS,
  { key: "kbild_total_score", header: "K-BILD Score (0–100)", group: "ILD Metrics (Mobile)", dataType: "float", validRange: "0–100", source: "Patient Mobile App", definition: "K-BILD total health status score.", width: 17, align: "right", numFmt: "0.0" },
  { key: "kbild_previous_score", header: "K-BILD Prev Score", group: "ILD Metrics (Schema)", dataType: "float", validRange: "0–100", source: "Schema (when recorded)", definition: "Previous K-BILD score if recorded.", width: 16, align: "right", numFmt: "0.0" },
  { key: "kbild_change", header: "K-BILD Δ", group: "ILD Metrics (Schema)", dataType: "float", source: "Derived (Formula)", definition: "Excel formula: K-BILD Score - K-BILD Prev Score.", width: 12, align: "right", numFmt: "+0.0;-0.0;0.0" },
  { key: "kbild_answered_count", header: "K-BILD Answered (#)", group: "ILD Metrics (Schema)", dataType: "int", validRange: "0–15", source: "Schema (when recorded)", definition: "Number of K-BILD items answered.", width: 17, align: "center" },
  { key: "antifibrotic_taken", header: "Antifibrotic Taken (0/1)", group: "ILD Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Antifibrotic medication taken on log date.", width: 19, align: "center" },
  { key: "rash", header: "Rash (0/1)", group: "ILD Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Skin rash adverse event reported.", width: 11, align: "center" },
  { key: "diarrhoea", header: "Diarrhoea (0/1)", group: "ILD Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Diarrhoea adverse event reported.", width: 14, align: "center" },
  ...KBILD_ITEM_COLS,
];

// ── 6. Bronchiectasis_Logs ──────────────────────────────────────────────────
export const BRONCHIECTASIS_LOG_COLUMNS: ResearchColumnSpec[] = [
  ...DISEASE_LOG_KEY_COLS,
  { key: "ease_of_clearance_1_5", header: "Clearance Ease (1–5)", group: "Bronchiectasis Metrics", dataType: "int", validRange: "1–5", source: "Patient Mobile App", definition: "Ease of sputum clearance rating.", width: 18, align: "center" },
  { key: "sputum_colour", header: "Sputum Colour", group: "Bronchiectasis Metrics", dataType: "categorical", source: "Patient Mobile App", definition: "Sputum colour category.", width: 16, align: "center" },
  { key: "sputum_volume", header: "Sputum Volume", group: "Bronchiectasis Metrics", dataType: "categorical", source: "Patient Mobile App", definition: "Sputum volume category.", width: 16, align: "center" },
  { key: "feverish_gt_102f", header: "Fever >102°F (0/1)", group: "Bronchiectasis Metrics", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Patient reported feeling feverish above 102°F.", width: 16, align: "center" },
  { key: "recorded_temp_f", header: "Temp (°F)", group: "Bronchiectasis Metrics", dataType: "float", unit: "°F", validRange: "94–108", source: "Schema (when recorded)", definition: "Measured body temperature in °F.", width: 12, align: "right", numFmt: "0.0" },
  { key: "malaise", header: "Malaise (0/1)", group: "Bronchiectasis Metrics", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Malaise / fatigue present.", width: 13, align: "center" },
  { key: "pedal_edema", header: "Pedal Edema (0/1)", group: "Bronchiectasis Metrics", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Pedal edema present.", width: 15, align: "center" },
  { key: "wheezing", header: "Wheezing (0/1)", group: "Bronchiectasis Metrics", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Wheezing present.", width: 13, align: "center" },
  { key: "haemoptysis_volume", header: "Haemoptysis Volume", group: "Bronchiectasis Metrics", dataType: "categorical", source: "Schema (when recorded)", definition: "Haemoptysis volume if recorded.", width: 18, align: "center" },
];

// ── 7. Post_ICU_Logs ────────────────────────────────────────────────────────
export const POST_ICU_LOG_COLUMNS: ResearchColumnSpec[] = [
  ...DISEASE_LOG_KEY_COLS,
  { key: "energy_level_0_10", header: "Energy Level (0–10)", group: "Post-ICU Metrics (Mobile)", dataType: "int", validRange: "0–10", source: "Patient Mobile App", definition: "Daily energy score.", width: 16, align: "center" },
  { key: "sleep_quality_0_10", header: "Sleep Quality (0–10)", group: "Post-ICU Metrics (Mobile)", dataType: "int", validRange: "0–10", source: "Patient Mobile App", definition: "Daily sleep quality score.", width: 16, align: "center" },
  { key: "anxiety_level_0_10", header: "Anxiety Level (0–10)", group: "Post-ICU Metrics (Mobile)", dataType: "int", validRange: "0–10", source: "Patient Mobile App", definition: "Daily anxiety score.", width: 16, align: "center" },
  { key: "feverish_gt_102f", header: "Fever >102°F (0/1)", group: "Post-ICU Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "Feverish above 102°F flag.", width: 16, align: "center" },
  { key: "confusion", header: "Confusion (0/1)", group: "Post-ICU Metrics (Mobile)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Patient Mobile App", definition: "New or worsening confusion reported.", width: 14, align: "center" },
  { key: "recorded_temp_f", header: "Temp (°F)", group: "Post-ICU Metrics (Schema)", dataType: "float", unit: "°F", source: "Schema (when recorded)", definition: "Recorded body temperature in °F.", width: 12, align: "right", numFmt: "0.0" },
  { key: "sputum_colour", header: "Sputum Colour", group: "Post-ICU Metrics (Schema)", dataType: "categorical", source: "Schema (when recorded)", definition: "Sputum colour when recorded.", width: 16, align: "center" },
  { key: "sputum_volume", header: "Sputum Volume", group: "Post-ICU Metrics (Schema)", dataType: "categorical", source: "Schema (when recorded)", definition: "Sputum volume when recorded.", width: 16, align: "center" },
  { key: "ease_of_clearance_1_5", header: "Clearance Ease (1–5)", group: "Post-ICU Metrics (Schema)", dataType: "int", validRange: "1–5", source: "Schema (when recorded)", definition: "Ease of sputum clearance when recorded.", width: 18, align: "center" },
  { key: "malaise", header: "Malaise (0/1)", group: "Post-ICU Metrics (Schema)", dataType: "binary", validRange: "0=No, 1=Yes", source: "Schema (when recorded)", definition: "Malaise when recorded.", width: 13, align: "center" },
  { key: "haemoptysis_volume", header: "Haemoptysis Volume", group: "Post-ICU Metrics (Schema)", dataType: "categorical", source: "Schema (when recorded)", definition: "Haemoptysis volume when recorded.", width: 18, align: "center" },
];

// ── 8. PFT_History (1 row per PFT test) ─────────────────────────────────────
export const PFT_HISTORY_COLUMNS: ResearchColumnSpec[] = [
  { key: "study_id", header: "Study ID", group: "Record Key", dataType: "string", source: "Derived (Summary)", definition: "Foreign key matching Patients_Master.study_id.", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Foreign key matching Patients_Master.uhid.", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 20, align: "left", pii: true },
  { key: "test_date", header: "Test Date", group: "Record Key", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Date of pulmonary function test.", width: 14, align: "center" },
  { key: "days_from_enrollment", header: "Day # From Enroll", group: "Record Key", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Days elapsed since enrollment date.", width: 15, align: "right" },
  { key: "fev1_l", header: "FEV1 (L)", group: "Spirometry & Diffusion", dataType: "float", unit: "L", source: "Doctor Dashboard", definition: "Forced expiratory volume in 1 second.", width: 12, align: "right", numFmt: "0.00" },
  { key: "fev1_pct_pred", header: "FEV1 (% pred)", group: "Spirometry & Diffusion", dataType: "float", unit: "% pred", source: "Doctor Dashboard", definition: "FEV1 percent predicted.", width: 14, align: "right", numFmt: "0.0" },
  { key: "fvc_l", header: "FVC (L)", group: "Spirometry & Diffusion", dataType: "float", unit: "L", source: "Doctor Dashboard", definition: "Forced vital capacity.", width: 12, align: "right", numFmt: "0.00" },
  { key: "fvc_pct_pred", header: "FVC (% pred)", group: "Spirometry & Diffusion", dataType: "float", unit: "% pred", source: "Doctor Dashboard", definition: "FVC percent predicted.", width: 14, align: "right", numFmt: "0.0" },
  { key: "fev1_fvc_ratio_pct", header: "FEV1/FVC (%)", group: "Spirometry & Diffusion", dataType: "float", unit: "%", source: "Doctor Dashboard", definition: "FEV1/FVC ratio.", width: 14, align: "right", numFmt: "0.0" },
  { key: "dlco_pct", header: "DLCO (% pred)", group: "Spirometry & Diffusion", dataType: "float", unit: "% pred", source: "Doctor Dashboard", definition: "Diffusing capacity for carbon monoxide.", width: 15, align: "right", numFmt: "0.0" },
  { key: "six_mwd_m", header: "6MWD (m)", group: "Exercise & Baseline Vitals", dataType: "int", unit: "m", source: "Doctor Dashboard", definition: "Six-minute walk test distance.", width: 12, align: "right" },
  { key: "baseline_spo2_pct", header: "Baseline SpO2 (%)", group: "Exercise & Baseline Vitals", dataType: "float", unit: "%", source: "Doctor Dashboard", definition: "SpO2 at test baseline.", width: 15, align: "right", numFmt: "0.0" },
  { key: "baseline_hr_bpm", header: "Baseline HR (bpm)", group: "Exercise & Baseline Vitals", dataType: "int", unit: "bpm", source: "Doctor Dashboard", definition: "Heart rate at test baseline.", width: 15, align: "right" },
];

// ── 9. Medications (1 row per prescription) ─────────────────────────────────
export const MEDICATIONS_COLUMNS: ResearchColumnSpec[] = [
  { key: "study_id", header: "Study ID", group: "Record Key", dataType: "string", source: "Derived (Summary)", definition: "Foreign key matching Patients_Master.study_id.", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Foreign key matching Patients_Master.uhid.", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 20, align: "left", pii: true },
  { key: "drug_name", header: "Drug Name", group: "Prescription Details", dataType: "string", source: "Doctor Dashboard", definition: "Prescribed medication name.", width: 26, align: "left", wrapText: true },
  { key: "dose", header: "Dose", group: "Prescription Details", dataType: "float", source: "Doctor Dashboard", definition: "Numeric dose amount.", width: 10, align: "right", numFmt: "0.##" },
  { key: "dose_unit", header: "Unit", group: "Prescription Details", dataType: "string", source: "Doctor Dashboard", definition: "Dose unit (e.g., mg, mcg, puffs).", width: 10, align: "center" },
  { key: "route", header: "Route", group: "Prescription Details", dataType: "categorical", source: "Doctor Dashboard", definition: "Route of administration.", width: 14, align: "center" },
  { key: "frequency", header: "Frequency", group: "Prescription Details", dataType: "categorical", source: "Doctor Dashboard", definition: "Dosing frequency (e.g., OD, BD, TDS).", width: 12, align: "center" },
  { key: "start_date", header: "Start Date", group: "Duration & Adherence", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Prescription start date.", width: 14, align: "center" },
  { key: "end_date", header: "End Date", group: "Duration & Adherence", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Discontinuation date (blank if ongoing).", width: 14, align: "center" },
  { key: "status", header: "Status", group: "Duration & Adherence", dataType: "categorical", validRange: "Active / Discontinued", source: "Derived (Summary)", definition: "Current medication status.", width: 14, align: "center" },
  { key: "days_prescribed", header: "Days Prescribed", group: "Duration & Adherence", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Days prescribed within the reporting window.", width: 15, align: "right" },
  { key: "days_taken", header: "Days Taken", group: "Duration & Adherence", dataType: "int", unit: "days", source: "Derived (Summary)", definition: "Logged days on which this medication was marked taken.", width: 13, align: "right" },
  { key: "adherence_pct", header: "Adherence (%)", group: "Duration & Adherence", dataType: "percent", unit: "%", validRange: "0–100%", source: "Derived (Formula)", definition: "Excel formula: Days Taken / Days Prescribed (capped at 100%).", width: 15, align: "right", numFmt: "0.0%" },
];

// ── 10. Alerts_Events (1 row per alert) ─────────────────────────────────────
export const ALERTS_EVENTS_COLUMNS: ResearchColumnSpec[] = [
  { key: "study_id", header: "Study ID", group: "Record Key", dataType: "string", source: "Derived (Summary)", definition: "Foreign key matching Patients_Master.study_id.", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Foreign key matching Patients_Master.uhid.", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 20, align: "left", pii: true },
  { key: "alert_date", header: "Alert Date", group: "Alert Details", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Date alert was triggered.", width: 14, align: "center" },
  { key: "alert_type", header: "Alert Type", group: "Alert Details", dataType: "string", source: "Doctor Dashboard", definition: "Category/type of clinical alert.", width: 22, align: "left" },
  { key: "severity", header: "Severity", group: "Alert Details", dataType: "categorical", validRange: "Critical / High / Moderate / Low", source: "Derived (Summary)", definition: "Normalized alert severity.", width: 13, align: "center" },
  { key: "status", header: "Status", group: "Alert Details", dataType: "categorical", validRange: "Active / Acknowledged / Suppressed", source: "Doctor Dashboard", definition: "Current acknowledgment state.", width: 15, align: "center" },
  { key: "reason", header: "Reason / Trigger", group: "Alert Details", dataType: "string", source: "Doctor Dashboard", definition: "Clinical reason text for alert.", width: 38, align: "left", wrapText: true },
  { key: "triggering_metrics", header: "Triggering Metrics", group: "Alert Details", dataType: "string", source: "Doctor Dashboard", definition: "Metrics that crossed threshold (formatted text).", width: 28, align: "left", wrapText: true },
  { key: "acknowledged_at", header: "Acknowledged Date", group: "Alert Details", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Date doctor acknowledged alert.", width: 16, align: "center" },
];

// ── 11. Clinical_Notes_Appts ────────────────────────────────────────────────
export const CLINICAL_NOTES_APPTS_COLUMNS: ResearchColumnSpec[] = [
  { key: "study_id", header: "Study ID", group: "Record Key", dataType: "string", source: "Derived (Summary)", definition: "Foreign key matching Patients_Master.study_id.", width: 12, align: "center" },
  { key: "uhid", header: "UHID", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Foreign key matching Patients_Master.uhid.", width: 14, align: "center" },
  { key: "patient_name", header: "Patient Name", group: "Record Key", dataType: "string", source: "Identity / Baseline", definition: "Patient full name (omitted in de-identified mode).", width: 20, align: "left", pii: true },
  { key: "record_type", header: "Record Type", group: "Event Details", dataType: "categorical", validRange: "Instruction / Appointment", source: "Doctor Dashboard", definition: "Whether row is a doctor instruction or appointment.", width: 15, align: "center" },
  { key: "event_date", header: "Event Date", group: "Event Details", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Instruction date or scheduled appointment date.", width: 14, align: "center" },
  { key: "title_or_status", header: "Title / Status", group: "Event Details", dataType: "string", source: "Doctor Dashboard", definition: "Appointment title + status, or Instruction.", width: 24, align: "left", wrapText: true },
  { key: "text_or_notes", header: "Instruction / Notes", group: "Event Details", dataType: "string", source: "Doctor Dashboard", definition: "Full instruction text or appointment notes.", width: 46, align: "left", wrapText: true },
  { key: "read_by_patient_at", header: "Read Date", group: "Event Details", dataType: "date", validRange: "YYYY-MM-DD", source: "Doctor Dashboard", definition: "Date patient read the instruction.", width: 14, align: "center" },
];

export function filterColumnsForOptions(
  cols: ResearchColumnSpec[],
  opts: { deidentified: boolean; includeItemLevelScores: boolean },
): ResearchColumnSpec[] {
  return cols.filter((c) => {
    if (opts.deidentified && c.pii) return false;
    if (!opts.includeItemLevelScores && c.itemLevel) return false;
    return true;
  });
}

export function buildVasColumnSpecs(vasSymptomKeys: string[]): ResearchColumnSpec[] {
  return vasSymptomKeys.map((rawKey) => {
    const clean = rawKey.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
    const label = rawKey
      .replace(/_/g, " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
    return {
      key: `vas_${clean}`,
      header: `VAS: ${label} (0–10)`,
      group: "VAS Symptoms (0–10)",
      dataType: "float" as const,
      unit: "0–10",
      validRange: "0–10",
      source: "Patient Mobile App" as const,
      definition: `Visual Analog Scale severity for ${label}.`,
      width: 16,
      align: "right" as const,
      numFmt: "0.#",
    };
  });
}

export interface DataDictionaryRow {
  sheetName: string;
  columnKey: string;
  displayLabel: string;
  dataType: string;
  unit: string;
  validRange: string;
  missingRule: string;
  source: string;
  definition: string;
}

export function buildDataDictionaryRows(
  schemas: Array<{ sheetName: string; columns: ResearchColumnSpec[] }>,
): DataDictionaryRow[] {
  const rows: DataDictionaryRow[] = [];
  for (const s of schemas) {
    for (const c of s.columns) {
      rows.push({
        sheetName: s.sheetName,
        columnKey: c.key,
        displayLabel: c.header,
        dataType: c.dataType,
        unit: c.unit ?? "",
        validRange: c.validRange ?? "",
        missingRule: "Blank cell = not recorded (never 0 or false)",
        source: c.source,
        definition: c.definition,
      });
    }
  }
  return rows;
}
