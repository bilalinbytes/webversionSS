import type { Database } from "@/lib/database.types";
import type {
  ResearchRow,
  ResearchWorkbookData,
  ResearchExportMetadata,
} from "../export.types";
import {
  toTitleCase,
  computeAgeFromDob,
  normalizeSex,
  formatCleanMobile,
} from "./clinical-metrics";
import { resolveCompleteDiagnosis, formatRespiratorySupport } from "./diagnosis-resolver";
import { calculateRiskCategory } from "./risk-level";
import { extractAddressAndMetadata } from "@/lib/server/patient-meta";
import type { PatientSourceBundle } from "./longitudinal-transformer";

type DailyLogRow = Database["public"]["Tables"]["daily_logs"]["Row"];
type PatientRow = Database["public"]["Tables"]["patients"]["Row"];

export type DiagnosisGroupLabel =
  | "Asthma"
  | "COPD"
  | "ILD"
  | "Bronchiectasis"
  | "Post ICU"
  | "Other";

/**
 * Timezone-safe ISO date string (YYYY-MM-DD) parser producing a UTC midnight Date object
 * for real Excel Date cells. Returns null if empty/invalid.
 */
export function parseDateOnly(val: string | null | undefined): Date | null {
  if (!val) return null;
  const raw = String(val).trim();
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(Date.UTC(year, month, day));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

function dateDiffDays(later: Date | null, earlier: Date | null): number | null {
  if (!later || !earlier) return null;
  const ms = later.getTime() - earlier.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

function toIsoKey(d: Date | null): string | null {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

function toFiniteNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "" || typeof val === "boolean") return null;
  const num = typeof val === "number" ? val : Number(val);
  return Number.isFinite(num) ? num : null;
}

function toBinaryFlag(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "number") {
    if (val === 1) return 1;
    if (val === 0) return 0;
    return null;
  }
  const s = String(val).trim().toLowerCase();
  if (s === "true" || s === "yes" || s === "1") return 1;
  if (s === "false" || s === "no" || s === "0") return 0;
  return null;
}

function toCleanString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function toCleanTitle(val: unknown): string | null {
  const s = toCleanString(val);
  return s ? toTitleCase(s.replace(/_/g, " ")) : null;
}

function resolveDiagnosisGroup(
  effectiveDashboard: string | null | undefined,
  primaryDiagnosis: string | null | undefined,
): DiagnosisGroupLabel {
  const eff = (effectiveDashboard ?? "").toLowerCase();
  const prim = (primaryDiagnosis ?? "").toLowerCase();

  if (eff.includes("asthma") || prim.includes("asthma")) return "Asthma";
  if (
    eff.includes("copd") ||
    prim.includes("copd") ||
    prim.includes("emphysema") ||
    prim.includes("chronic bronchitis")
  ) {
    return "COPD";
  }
  if (
    eff.includes("ild") ||
    prim.includes("ild") ||
    prim.includes("fibrosis") ||
    prim.includes("ipf") ||
    prim.includes("nsip") ||
    prim.includes("uip") ||
    prim.includes("hp") ||
    prim.includes("sarcoidosis")
  ) {
    return "ILD";
  }
  if (eff.includes("bronch") || prim.includes("bronch")) return "Bronchiectasis";
  if (
    eff.includes("post_icu") ||
    eff.includes("icu") ||
    prim.includes("icu") ||
    prim.includes("post-icu") ||
    prim.includes("pics")
  ) {
    return "Post ICU";
  }
  return "Other";
}

function getLogDataMap(log: DailyLogRow): Record<string, unknown> {
  const raw = log as unknown as Record<string, unknown>;
  const ds =
    log.disease_specific_data && typeof log.disease_specific_data === "object"
      ? (log.disease_specific_data as Record<string, unknown>)
      : {};
  return { ...raw, ...ds };
}

function extractTriggeringMetrics(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === "string") return raw.trim() || null;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const entries = Object.entries(raw as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v)}`);
    return entries.length > 0 ? entries.join("; ") : null;
  }
  return String(raw);
}

export interface BuildResearchWorkbookOptions {
  title?: string;
  doctorName: string;
  scope: string;
  startDate?: string;
  endDate?: string;
  diseaseFilter?: string;
  deidentified: boolean;
  includeEmptyDiseaseSheets: boolean;
  includeItemLevelScores: boolean;
}

export function buildResearchWorkbookData(
  bundles: PatientSourceBundle[],
  options: BuildResearchWorkbookOptions,
): ResearchWorkbookData {
  const patientsMaster: ResearchRow[] = [];
  const dailyLogs: ResearchRow[] = [];
  const asthmaLogs: ResearchRow[] = [];
  const copdLogs: ResearchRow[] = [];
  const ildLogs: ResearchRow[] = [];
  const bronchLogs: ResearchRow[] = [];
  const postIcuLogs: ResearchRow[] = [];
  const pftHistory: ResearchRow[] = [];
  const medications: ResearchRow[] = [];
  const alertsEvents: ResearchRow[] = [];
  const clinicalNotesAppts: ResearchRow[] = [];
  const vasKeySet = new Set<string>();

  const filterStart = options.startDate ? parseDateOnly(options.startDate) : null;
  const filterEnd = options.endDate ? parseDateOnly(options.endDate) : null;
  const filterStartIso = toIsoKey(filterStart);
  const filterEndIso = toIsoKey(filterEnd);
  const todayUtc = parseDateOnly(new Date().toISOString())!;

  bundles.forEach((bundle, idx) => {
    const {
      patient,
      diagnosis,
      logs,
      scores,
      alerts,
      medications: patMeds,
      pfts,
      respiratorySupport,
      instructions,
      appointments,
    } = bundle;

    const patExt = patient as PatientRow & Record<string, unknown>;
    const studyId = `SS-${String(idx + 1).padStart(3, "0")}`;
    const uhid = `P-${patient.id.slice(0, 8).toUpperCase()}`;
    const patientName = toTitleCase(patient.name);
    const enrollmentDate = parseDateOnly(patient.created_at);
    const diagDetails = resolveCompleteDiagnosis(diagnosis ?? undefined);
    const diagGroup = resolveDiagnosisGroup(
      diagnosis?.effective_dashboard,
      diagnosis?.primary_diagnosis ?? diagDetails.completeDiag,
    );
    const respSupport = formatRespiratorySupport(respiratorySupport ?? undefined);
    const addrMeta = extractAddressAndMetadata(patient.address);

    // Sort & date-filter daily logs
    let sortedLogs = [...logs].sort((a, b) =>
      (a.logged_at || "").localeCompare(b.logged_at || ""),
    );
    if (filterStartIso) {
      sortedLogs = sortedLogs.filter((l) => {
        const iso = toIsoKey(parseDateOnly(l.logged_at));
        return iso !== null && iso >= filterStartIso;
      });
    }
    if (filterEndIso) {
      sortedLogs = sortedLogs.filter((l) => {
        const iso = toIsoKey(parseDateOnly(l.logged_at));
        return iso !== null && iso <= filterEndIso;
      });
    }

    // Reporting window for this patient
    const allDates: Date[] = [];
    if (enrollmentDate) allDates.push(enrollmentDate);
    sortedLogs.forEach((l) => {
      const d = parseDateOnly(l.logged_at);
      if (d) allDates.push(d);
    });
    pfts.forEach((p) => {
      const d = parseDateOnly(p.test_date ?? p.created_at);
      if (d) allDates.push(d);
    });
    allDates.sort((a, b) => a.getTime() - b.getTime());

    const periodStart = filterStart ?? allDates[0] ?? enrollmentDate;
    const periodEnd = filterEnd ?? allDates[allDates.length - 1] ?? todayUtc;
    const rawDaysInPeriod = dateDiffDays(periodEnd, periodStart);
    const daysInPeriod = rawDaysInPeriod !== null ? Math.max(1, rawDaysInPeriod + 1) : 1;

    const distinctLogDates = new Set<string>();
    const spo2RestVals: number[] = [];
    const mmrcVals: number[] = [];

    // ── Daily Logs & Disease-Specific Logs (1 row per patient-day) ───────────
    for (const log of sortedLogs) {
      const logDate = parseDateOnly(log.logged_at);
      const logIso = toIsoKey(logDate);
      if (logIso) distinctLogDates.add(logIso);
      const dayFromEnroll = dateDiffDays(logDate, enrollmentDate);
      const dMap = getLogDataMap(log);

      const spo2Rest = toFiniteNumber(log.spo2_rest);
      const spo2Exertion = toFiniteNumber(log.spo2_exertion);
      const vasObj =
        log.vas_symptoms && typeof log.vas_symptoms === "object"
          ? (log.vas_symptoms as Record<string, unknown>)
          : {};
      const heartRate = toFiniteNumber(
        dMap["heart_rate"] ?? vasObj["heart_rate"],
      );
      const mmrc = toFiniteNumber(log.mmrc_today);
      const o2Flow = toFiniteNumber(
        log.oxygen_change_litres ?? dMap["oxygen_litres"] ?? dMap["baseline_oxygen_flow"],
      );
      const aqi = toFiniteNumber(log.aqi_value);
      const pm25 = toFiniteNumber(log.pm25);
      const pm10 = toFiniteNumber(log.pm10);
      const steps = toFiniteNumber(log.step_count_today ?? dMap["step_count"]);
      const pedalEdema = toBinaryFlag(
        log.pedal_edema ?? dMap["pedal_edema"] ?? dMap["pedal_oedema"],
      );

      if (spo2Rest !== null) spo2RestVals.push(spo2Rest);
      if (mmrc !== null) mmrcVals.push(mmrc);

      // Medication compliance counts
      let medTakenCount: number | null = null;
      let medPrescribedCount: number | null = null;
      if (log.medication_compliance && typeof log.medication_compliance === "object") {
        const entries = Object.entries(log.medication_compliance as Record<string, unknown>);
        if (entries.length > 0) {
          medPrescribedCount = entries.length;
          medTakenCount = entries.filter(([, v]) => v === true).length;
        }
      }

      // Side effects
      let sideEffects: string | null = null;
      const seRaw = dMap["side_effects"];
      if (Array.isArray(seRaw) && seRaw.length > 0) {
        sideEffects = seRaw.map((x) => toTitleCase(String(x))).join(", ");
      } else if (typeof seRaw === "string" && seRaw.trim()) {
        sideEffects = seRaw.trim();
      }

      const dailyRow: ResearchRow = {
        study_id: studyId,
        uhid,
        patient_name: patientName,
        log_date: logDate,
        day_from_enrollment: dayFromEnroll,
        diagnosis_group: diagGroup,
        spo2_rest_pct: spo2Rest,
        spo2_exertion_pct: spo2Exertion,
        spo2_drop_pct: null, // Computed via Excel formula
        heart_rate_bpm: heartRate,
        mmrc_score: mmrc,
        oxygen_litres: o2Flow,
        aqi_value: aqi,
        pm25,
        pm10,
        step_count: steps,
        pedal_edema: pedalEdema,
        med_taken_count: medTakenCount,
        med_prescribed_count: medPrescribedCount,
        med_adherence_pct: null, // Computed via Excel formula
        side_effects: sideEffects,
      };

      // Extract individual VAS symptoms into distinct numeric columns
      for (const [k, v] of Object.entries(vasObj)) {
        if (k === "heart_rate") continue;
        const num = toFiniteNumber(v);
        if (num !== null) {
          vasKeySet.add(k);
          const clean = k.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
          dailyRow[`vas_${clean}`] = num;
        }
      }

      dailyLogs.push(dailyRow);

      // Shared key fields for disease-specific sheets
      const diseaseKey: ResearchRow = {
        study_id: studyId,
        uhid,
        patient_name: patientName,
        log_date: logDate,
        day_from_enrollment: dayFromEnroll,
        spo2_rest_pct: spo2Rest,
        mmrc_score: mmrc,
        aqi_value: aqi,
      };

      if (diagGroup === "Asthma") {
        const acResponses = Array.isArray(dMap["asthma_control_responses"])
          ? (dMap["asthma_control_responses"] as unknown[])
          : [];
        asthmaLogs.push({
          ...diseaseKey,
          rescue_inhaler_puffs: toFiniteNumber(dMap["rescue_inhaler_puffs"]),
          pefr_lpm: toFiniteNumber(dMap["pefr_reading"] ?? dMap["pefr_lpm"]),
          pefr_personal_best_lpm: toFiniteNumber(dMap["pefr_personal_best"]),
          pefr_pct_best: null, // Excel formula
          night_waking: toBinaryFlag(dMap["night_waking"]),
          controller_taken: toBinaryFlag(dMap["controller_taken"]),
          asthma_control_q1: toBinaryFlag(acResponses[0]),
          asthma_control_q2: toBinaryFlag(acResponses[1]),
          asthma_control_q3: toBinaryFlag(acResponses[2]),
          asthma_control_q4: toBinaryFlag(acResponses[3]),
          asthma_control_yes_count: toFiniteNumber(dMap["asthma_control_yes_count"]),
          asthma_control_status: toCleanTitle(dMap["asthma_control_status"]),
        });
      } else if (diagGroup === "COPD") {
        copdLogs.push({
          ...diseaseKey,
          energy_level_0_10: toFiniteNumber(dMap["energy_level"]),
          chest_heaviness_0_10: toFiniteNumber(dMap["chest_heaviness"]),
          sputum_colour: toCleanTitle(dMap["sputum_colour"]),
          sputum_volume: toCleanTitle(dMap["sputum_volume"]),
          sleep_disturbed: toBinaryFlag(dMap["sleep_disturbed"]),
          exercise_tol_decreased: toBinaryFlag(dMap["exercise_tolerance"]),
          wheezing: toBinaryFlag(dMap["wheezing"]),
          step_count: steps,
          exercise_tol_good: toBinaryFlag(dMap["exercise_tolerance_good"]),
          cough_frequency_0_4: toFiniteNumber(dMap["cough_frequency"]),
          haemoptysis_volume: toCleanTitle(dMap["haemoptysis_volume"]),
        });
      } else if (diagGroup === "ILD") {
        const kbildResp =
          dMap["kbild_responses"] && typeof dMap["kbild_responses"] === "object"
            ? (dMap["kbild_responses"] as Record<string, unknown>)
            : {};
        const ildRow: ResearchRow = {
          ...diseaseKey,
          kbild_total_score: toFiniteNumber(dMap["kbild_score"]),
          kbild_previous_score: toFiniteNumber(
            dMap["kbild_previous"] ?? dMap["kbild_previous_score"],
          ),
          kbild_change: null, // Excel formula
          kbild_answered_count: toFiniteNumber(dMap["kbild_answered_count"]),
          antifibrotic_taken: toBinaryFlag(dMap["antifibrotic_taken"]),
          rash: toBinaryFlag(dMap["rash"]),
          diarrhoea: toBinaryFlag(dMap["diarrhoea"]),
        };
        for (let q = 1; q <= 15; q++) {
          const num = String(q).padStart(2, "0");
          const rawVal =
            kbildResp[`q${q}`] ??
            kbildResp[`Q${q}`] ??
            kbildResp[`kbild_q${q}`] ??
            kbildResp[String(q)];
          ildRow[`kbild_q${num}`] = toFiniteNumber(rawVal);
        }
        ildLogs.push(ildRow);
      } else if (diagGroup === "Bronchiectasis") {
        bronchLogs.push({
          ...diseaseKey,
          ease_of_clearance_1_5: toFiniteNumber(
            dMap["ease_of_clearance"] ?? dMap["ease_of_sputum_clearance"],
          ),
          sputum_colour: toCleanTitle(dMap["sputum_colour"]),
          sputum_volume: toCleanTitle(dMap["sputum_volume"]),
          feverish_gt_102f: toBinaryFlag(dMap["feverish_or_temp_gt_102"]),
          recorded_temp_f: toFiniteNumber(
            dMap["recorded_temperature_f"] ?? dMap["temperature_f"],
          ),
          malaise: toBinaryFlag(dMap["malaise"]),
          pedal_edema: pedalEdema,
          wheezing: toBinaryFlag(dMap["wheezing"]),
          haemoptysis_volume: toCleanTitle(dMap["haemoptysis_volume"]),
        });
      } else if (diagGroup === "Post ICU") {
        postIcuLogs.push({
          ...diseaseKey,
          energy_level_0_10: toFiniteNumber(dMap["energy_level"]),
          sleep_quality_0_10: toFiniteNumber(dMap["sleep_quality"]),
          anxiety_level_0_10: toFiniteNumber(dMap["anxiety"] ?? dMap["anxiety_level"]),
          feverish_gt_102f: toBinaryFlag(dMap["feverish_or_temp_gt_102"]),
          confusion: toBinaryFlag(dMap["confusion"]),
          recorded_temp_f: toFiniteNumber(
            dMap["recorded_temperature_f"] ?? dMap["temperature_f"],
          ),
          sputum_colour: toCleanTitle(dMap["sputum_colour"]),
          sputum_volume: toCleanTitle(dMap["sputum_volume"]),
          ease_of_clearance_1_5: toFiniteNumber(
            dMap["ease_of_clearance"] ?? dMap["ease_of_sputum_clearance"],
          ),
          malaise: toBinaryFlag(dMap["malaise"]),
          haemoptysis_volume: toCleanTitle(dMap["haemoptysis_volume"]),
        });
      }
    }

    // ── PFT History (1 row per test) ─────────────────────────────────────────
    const sortedPfts = [...pfts].sort((a, b) =>
      (a.test_date || a.created_at || "").localeCompare(b.test_date || b.created_at || ""),
    );
    for (const p of sortedPfts) {
      const other = (p.other_fields ?? {}) as Record<string, unknown>;
      const testDate = parseDateOnly(p.test_date ?? p.created_at);
      pftHistory.push({
        study_id: studyId,
        uhid,
        patient_name: patientName,
        test_date: testDate,
        days_from_enrollment: dateDiffDays(testDate, enrollmentDate),
        fev1_l: toFiniteNumber(p.fev1),
        fev1_pct_pred: toFiniteNumber(other["fev1_pct_pred"]),
        fvc_l: toFiniteNumber(p.fvc),
        fvc_pct_pred: toFiniteNumber(other["fvc_pct_pred"]),
        fev1_fvc_ratio_pct: toFiniteNumber(p.fev1_fvc_ratio),
        dlco_pct: toFiniteNumber(p.dlco),
        six_mwd_m: toFiniteNumber(other["six_mwd"]),
        baseline_spo2_pct: toFiniteNumber(other["baseline_spo2"]),
        baseline_hr_bpm: toFiniteNumber(other["baseline_heart_rate"]),
      });
    }
    const latestPft = sortedPfts.length > 0 ? sortedPfts[sortedPfts.length - 1]! : null;
    const latestPftOther = (latestPft?.other_fields ?? {}) as Record<string, unknown>;

    // ── Medications (1 row per prescription) ─────────────────────────────────
    let activeMedCount = 0;
    const sortedMeds = [...patMeds].sort((a, b) =>
      (a.start_date || "").localeCompare(b.start_date || ""),
    );
    for (const m of sortedMeds) {
      const startDate = parseDateOnly(m.start_date);
      const endDate = parseDateOnly(m.end_date);
      const isActive = !endDate || endDate.getTime() >= todayUtc.getTime();
      if (isActive) activeMedCount++;

      const effectiveEnd = endDate ?? todayUtc;
      const spanDays = dateDiffDays(effectiveEnd, startDate);
      const daysPrescribed =
        spanDays !== null ? Math.min(daysInPeriod, Math.max(1, spanDays + 1)) : null;

      let daysTaken = 0;
      let anyComplianceLogged = false;
      for (const l of sortedLogs) {
        if (l.medication_compliance && typeof l.medication_compliance === "object") {
          const comp = l.medication_compliance as Record<string, unknown>;
          if (m.id in comp || m.drug_name in comp) {
            anyComplianceLogged = true;
            if (comp[m.id] === true || comp[m.drug_name] === true) {
              daysTaken++;
            }
          }
        }
      }

      medications.push({
        study_id: studyId,
        uhid,
        patient_name: patientName,
        drug_name: m.drug_name,
        dose: toFiniteNumber(m.dose),
        dose_unit: toCleanString(m.dose_unit),
        route: toCleanString(m.route),
        frequency: toCleanString(m.frequency),
        start_date: startDate,
        end_date: endDate,
        status: isActive ? "Active" : "Discontinued",
        days_prescribed: daysPrescribed,
        days_taken: anyComplianceLogged ? daysTaken : null,
        adherence_pct: null, // Excel formula
      });
    }

    // ── Alerts & Events (1 row per alert) ────────────────────────────────────
    let unackedAlertCount = 0;
    const sortedAlerts = [...alerts].sort((a, b) =>
      (a.created_at || "").localeCompare(b.created_at || ""),
    );
    for (const a of sortedAlerts) {
      const aExt = a as unknown as Record<string, unknown>;
      const status = a.is_suppressed
        ? "Suppressed"
        : a.acknowledged_by_doctor
          ? "Acknowledged"
          : "Active";
      if (status === "Active") unackedAlertCount++;

      const alertTypeStr = toCleanString(a.alert_type) ?? "Alert";
      const severityRaw = toCleanString(aExt["severity"]);
      const severity = severityRaw
        ? toTitleCase(severityRaw)
        : /red|crit|desat|severe/i.test(alertTypeStr)
          ? "Critical"
          : /high|warn|amber/i.test(alertTypeStr)
            ? "High"
            : "Moderate";

      alertsEvents.push({
        study_id: studyId,
        uhid,
        patient_name: patientName,
        alert_date: parseDateOnly(a.created_at),
        alert_type: alertTypeStr,
        severity,
        status,
        reason: toCleanString(a.reason_text ?? aExt["trigger_reason"]),
        triggering_metrics: extractTriggeringMetrics(a.triggering_metrics),
        acknowledged_at: parseDateOnly(a.acknowledged_at),
      });
    }

    // ── Clinical Notes & Appointments ────────────────────────────────────────
    for (const ins of instructions) {
      clinicalNotesAppts.push({
        study_id: studyId,
        uhid,
        patient_name: patientName,
        record_type: "Instruction",
        event_date: parseDateOnly(ins.created_at),
        title_or_status: "Doctor Instruction",
        text_or_notes: toCleanString(ins.instruction_text),
        read_by_patient_at: parseDateOnly(ins.read_by_patient_at),
      });
    }
    for (const apt of appointments) {
      const aptStatus = toCleanTitle(apt.status) ?? "Scheduled";
      const aptTitle = toCleanString(apt.title) ?? "Consultation";
      clinicalNotesAppts.push({
        study_id: studyId,
        uhid,
        patient_name: patientName,
        record_type: "Appointment",
        event_date: parseDateOnly(apt.scheduled_at),
        title_or_status: `${aptTitle} (${aptStatus})`,
        text_or_notes: toCleanString(apt.notes),
        read_by_patient_at: null,
      });
    }

    // ── Patients Master Row (1 row per patient) ──────────────────────────────
    const sortedScores = [...scores].sort((a, b) =>
      (b.computed_at || "").localeCompare(a.computed_at || ""),
    );
    const latestRiskScore = toFiniteNumber(sortedScores[0]?.global_score);
    const riskLevel = calculateRiskCategory(latestRiskScore);

    const pastHist = toCleanString(
      patient.past_history ?? patExt["past_history"] ?? addrMeta.pastHistory,
    );
    const pastHistYears = toCleanString(
      patient.past_history_years_ago ??
        patExt["past_history_years_ago"] ??
        addrMeta.pastHistoryYearsAgo,
    );
    const pastHistoryFull = pastHist
      ? pastHistYears
        ? `${pastHist} (${pastHistYears} yrs ago)`
        : pastHist
      : null;

    const ageRaw = computeAgeFromDob(patient.date_of_birth);
    const ageNum = toFiniteNumber(ageRaw);

    const avgSpo2Rest =
      spo2RestVals.length > 0
        ? Math.round((spo2RestVals.reduce((s, v) => s + v, 0) / spo2RestVals.length) * 10) / 10
        : null;

    patientsMaster.push({
      study_id: studyId,
      uhid,
      patient_name: patientName,
      mobile: formatCleanMobile(patient.mobile_number) || null,
      age_yrs: ageNum,
      sex: normalizeSex(patient.gender),
      enrollment_date: enrollmentDate,
      diagnosis_group: diagGroup,
      primary_diagnosis:
        toCleanString(diagnosis?.primary_diagnosis) ??
        toCleanString(diagDetails.completeDiag) ??
        "Respiratory Condition",
      disease_subtype: toCleanString(diagDetails.completeDiag),
      comorbidities: toCleanString(diagDetails.comorbidities),
      occupation: toCleanString(
        patExt["occupation"] ?? latestPftOther["occupation"] ?? addrMeta.occupation,
      ),
      significant_exposure: toCleanString(
        patExt["significant_exposure"] ??
          latestPftOther["significant_exposure"] ??
          addrMeta.significantExposure,
      ),
      smoking_status: toCleanString(
        patient.smoking_status ?? patExt["smoking_status"] ?? addrMeta.smokingStatus,
      ),
      smoking_index: toCleanString(
        patient.smoking_index ?? patExt["smoking_index"] ?? addrMeta.smokingIndex,
      ),
      alcohol_status: toCleanString(
        patient.alcohol_status ?? patExt["alcohol_status"] ?? addrMeta.alcoholStatus,
      ),
      past_history: pastHistoryFull,
      baseline_spo2_pct: toFiniteNumber(
        patExt["baseline_spo2"] ?? latestPftOther["baseline_spo2"],
      ),
      baseline_hr_bpm: toFiniteNumber(
        patExt["baseline_heart_rate"] ?? latestPftOther["baseline_heart_rate"],
      ),
      baseline_6mwd_m: toFiniteNumber(
        latestPftOther["six_mwd"] ?? patExt["six_mwd"],
      ),
      baseline_fev1_l: toFiniteNumber(latestPft?.fev1),
      baseline_fvc_l: toFiniteNumber(latestPft?.fvc),
      baseline_fev1_fvc_pct: toFiniteNumber(latestPft?.fev1_fvc_ratio),
      baseline_dlco_pct: toFiniteNumber(latestPft?.dlco),
      respiratory_support: toCleanString(respSupport),
      period_start: periodStart,
      period_end: periodEnd,
      days_in_period: daysInPeriod,
      days_logged: distinctLogDates.size,
      logging_adherence_pct: null, // Excel formula
      first_spo2_rest: spo2RestVals.length > 0 ? spo2RestVals[0]! : null,
      latest_spo2_rest: spo2RestVals.length > 0 ? spo2RestVals[spo2RestVals.length - 1]! : null,
      delta_spo2_rest: null, // Excel formula
      min_spo2_rest: spo2RestVals.length > 0 ? Math.min(...spo2RestVals) : null,
      avg_spo2_rest: avgSpo2Rest,
      latest_mmrc: mmrcVals.length > 0 ? mmrcVals[mmrcVals.length - 1]! : null,
      max_mmrc: mmrcVals.length > 0 ? Math.max(...mmrcVals) : null,
      latest_risk_score: latestRiskScore,
      risk_level: riskLevel,
      active_med_count: activeMedCount,
      alert_count: sortedAlerts.length,
      unacked_alert_count: unackedAlertCount,
    });
  });

  // Sort child sheets chronologically for easy reading
  const sortByKeyThenDate = (rows: ResearchRow[], dateKey: string) => {
    rows.sort((a, b) => {
      const idCmp = String(a["study_id"] ?? "").localeCompare(String(b["study_id"] ?? ""));
      if (idCmp !== 0) return idCmp;
      const da = a[dateKey] instanceof Date ? (a[dateKey] as Date).getTime() : 0;
      const db = b[dateKey] instanceof Date ? (b[dateKey] as Date).getTime() : 0;
      return da - db;
    });
  };

  sortByKeyThenDate(dailyLogs, "log_date");
  sortByKeyThenDate(asthmaLogs, "log_date");
  sortByKeyThenDate(copdLogs, "log_date");
  sortByKeyThenDate(ildLogs, "log_date");
  sortByKeyThenDate(bronchLogs, "log_date");
  sortByKeyThenDate(postIcuLogs, "log_date");
  sortByKeyThenDate(pftHistory, "test_date");
  sortByKeyThenDate(medications, "start_date");
  sortByKeyThenDate(alertsEvents, "alert_date");
  sortByKeyThenDate(clinicalNotesAppts, "event_date");

  const metadata: ResearchExportMetadata = {
    title: options.title ?? "Saans Sync — Clinical Research Export Workbook",
    doctorName: options.doctorName,
    scope: options.scope,
    generatedAtIso: new Date().toISOString(),
    startDate: options.startDate,
    endDate: options.endDate,
    diseaseFilter: options.diseaseFilter,
    deidentified: options.deidentified,
    includeEmptyDiseaseSheets: options.includeEmptyDiseaseSheets,
    includeItemLevelScores: options.includeItemLevelScores,
    totalPatients: patientsMaster.length,
    totalLogs: dailyLogs.length,
    totalPfts: pftHistory.length,
    totalMedications: medications.length,
    totalAlerts: alertsEvents.length,
  };

  return {
    metadata,
    patientsMaster,
    dailyLogs,
    vasSymptomKeys: Array.from(vasKeySet).sort(),
    diseaseLogs: {
      asthma: asthmaLogs,
      copd: copdLogs,
      ild: ildLogs,
      bronchiectasis: bronchLogs,
      postIcu: postIcuLogs,
    },
    pftHistory,
    medications,
    alertsEvents,
    clinicalNotesAppts,
  };
}
