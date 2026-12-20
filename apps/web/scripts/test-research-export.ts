import ExcelJS from "exceljs";
import { buildResearchWorkbookData } from "../lib/server/exports/aggregation/research-transformer";
import type { PatientSourceBundle } from "../lib/server/exports/aggregation/longitudinal-transformer";
import { renderExcelRegistry } from "../lib/server/exports/renderers/excel.renderer";
import type { ExportDataBundle } from "../lib/server/exports/export.types";

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function runTests() {
  console.log("==========================================================");
  console.log("STARTING O2PLUS NORMALIZED RESEARCH EXPORT VALIDATION");
  console.log("==========================================================");

  const patient1Bundle: PatientSourceBundle = {
    patient: {
      id: "11111111-2222-3333-4444-555555555555",
      name: "Aarav Sharma",
      date_of_birth: "1985-06-15",
      gender: "Male",
      mobile_number: "+91 9876543210",
      created_at: "2026-05-10T10:00:00Z",
      doctor_id: "doc-1",
      address: "Delhi",
      occupation: "Software Engineer",
      significant_exposure: "Traffic dust",
      smoking_status: "Yes",
      smoking_index: "150",
      alcohol_status: "No",
      past_history: "None",
      past_history_years_ago: null,
      alternate_mobile_number: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      expo_push_token: null,
      updated_at: null,
      wants_appointments: true,
      preferred_appointment_time: null,
      appointment_preference_set_at: null,
    },
    diagnosis: {
      id: "diag-1",
      patient_id: "11111111-2222-3333-4444-555555555555",
      primary_diagnosis: "Bronchial Asthma",
      effective_dashboard: "asthma",
      post_icu_sub_diagnosis: null,
      comorbidities: ["Hypertension"],
      comorbidities_other_text: null,
      created_at: "2026-05-10T10:00:00Z",
      diagnosed_at: "2026-05-10",
    },
    logs: [
      {
        id: "log-1",
        patient_id: "11111111-2222-3333-4444-555555555555",
        logged_at: "2026-08-20T08:00:00Z",
        spo2_rest: 96,
        spo2_exertion: 92,
        mmrc_today: 1,
        aqi_value: 120,
        medication_compliance: { "med-1": true, "med-2": false },
        vas_symptoms: { breathlessness: 3, cough: 2 },
        side_effects: null,
        pedal_edema: false,
        step_count_today: 4500,
        oxygen_change_litres: null,
        oxygen_change_direction: null,
        oxygen_condition_static: null,
        aqi_is_cached: false,
        dqi_score: null,
        fi_score: null,
        is_duplicate_suppressed: false,
        is_outlier_suppressed: false,
        offline_queued_at: null,
        pm10: 95,
        pm25: 42,
        submitted_at: null,
        disease_specific_data: {
          rescue_inhaler_puffs: 2,
          pefr_reading: 380,
          pefr_personal_best: 450,
          night_waking: false,
          controller_taken: true,
          asthma_control_responses: [false, true, false, false],
          asthma_control_yes_count: 1,
          asthma_control_status: "partly_controlled",
          heart_rate: 76,
        },
      },
      {
        id: "log-2",
        patient_id: "11111111-2222-3333-4444-555555555555",
        logged_at: "2026-08-28T08:00:00Z",
        spo2_rest: 98,
        spo2_exertion: 95,
        mmrc_today: 0,
        aqi_value: 95,
        medication_compliance: { "med-1": true, "med-2": true },
        vas_symptoms: { breathlessness: 1, cough: 0 },
        side_effects: null,
        pedal_edema: false,
        step_count_today: 6000,
        oxygen_change_litres: null,
        oxygen_change_direction: null,
        oxygen_condition_static: null,
        aqi_is_cached: false,
        dqi_score: null,
        fi_score: null,
        is_duplicate_suppressed: false,
        is_outlier_suppressed: false,
        offline_queued_at: null,
        pm10: 80,
        pm25: 35,
        submitted_at: null,
        disease_specific_data: {
          rescue_inhaler_puffs: 0,
          pefr_reading: 420,
          pefr_personal_best: 450,
          night_waking: false,
          controller_taken: true,
          asthma_control_responses: [false, false, false, false],
          asthma_control_yes_count: 0,
          asthma_control_status: "well_controlled",
          heart_rate: 72,
        },
      },
    ],
    scores: [
      {
        id: "sc-1",
        patient_id: "11111111-2222-3333-4444-555555555555",
        global_score: 2,
        risk_level: "low",
        indicator_color: "green",
        computed_at: "2026-08-28T08:00:00Z",
        log_id: "log-2",
        score_breakdown: null,
      },
    ],
    alerts: [],
    medications: [
      {
        id: "med-1",
        patient_id: "11111111-2222-3333-4444-555555555555",
        drug_name: "Budesonide/Formoterol",
        dose: 200,
        dose_unit: "mcg",
        route: "Inhalation",
        frequency: "BD",
        serial_number: 1,
        start_date: "2026-05-10",
        end_date: null,
        prescribed_by_doctor_id: "doc-1",
        created_at: "2026-05-10T10:00:00Z",
      },
    ],
    pfts: [
      {
        id: "pft-1",
        patient_id: "11111111-2222-3333-4444-555555555555",
        test_date: "2026-05-10",
        fev1: 2.8,
        fvc: 3.5,
        fev1_fvc_ratio: 80,
        dlco: 85,
        created_at: "2026-05-10T10:00:00Z",
        created_by_doctor_id: "doc-1",
        other_fields: { six_mwd: 520, baseline_spo2: 97, baseline_heart_rate: 74 },
      },
    ],
    respiratorySupport: null,
    instructions: [
      {
        id: "ins-1",
        patient_id: "11111111-2222-3333-4444-555555555555",
        instruction_text: "Continue controller inhaler twice daily.",
        created_at: "2026-05-10T10:30:00Z",
        doctor_id: "doc-1",
        read_by_patient_at: "2026-05-10T11:00:00Z",
      },
    ],
    appointments: [
      {
        id: "apt-1",
        patient_id: "11111111-2222-3333-4444-555555555555",
        doctor_id: "doc-1",
        scheduled_at: "2026-09-15T10:00:00Z",
        title: "Asthma Follow-up",
        notes: "Review PEFR diary",
        status: "scheduled",
        created_at: "2026-08-28T08:30:00Z",
        updated_at: null,
      },
    ],
  };

  const patient2Bundle: PatientSourceBundle = {
    patient: {
      id: "22222222-3333-4444-5555-666666666666",
      name: "Priya Patel",
      date_of_birth: "1960-03-22",
      gender: "Female",
      mobile_number: "9876500000",
      created_at: "2026-06-01T09:00:00Z",
      doctor_id: "doc-1",
      address: null,
      occupation: null,
      significant_exposure: null,
      smoking_status: null,
      smoking_index: null,
      alcohol_status: null,
      past_history: null,
      past_history_years_ago: null,
      alternate_mobile_number: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      expo_push_token: null,
      updated_at: null,
      wants_appointments: null,
      preferred_appointment_time: null,
      appointment_preference_set_at: null,
    },
    diagnosis: {
      id: "diag-2",
      patient_id: "22222222-3333-4444-5555-666666666666",
      primary_diagnosis: "Idiopathic Pulmonary Fibrosis (IPF)",
      effective_dashboard: "ild",
      post_icu_sub_diagnosis: null,
      comorbidities: null,
      comorbidities_other_text: null,
      created_at: "2026-06-01T09:00:00Z",
      diagnosed_at: "2026-06-01",
    },
    logs: [
      {
        id: "log-3",
        patient_id: "22222222-3333-4444-5555-666666666666",
        logged_at: "2026-08-25T09:00:00Z",
        spo2_rest: 89,
        spo2_exertion: 85,
        mmrc_today: 2,
        aqi_value: null,
        medication_compliance: { "med-2": true },
        vas_symptoms: { breathlessness: 5 },
        side_effects: ["nausea"],
        pedal_edema: false,
        step_count_today: null,
        oxygen_change_litres: 2,
        oxygen_change_direction: "increase",
        oxygen_condition_static: false,
        aqi_is_cached: null,
        dqi_score: null,
        fi_score: null,
        is_duplicate_suppressed: null,
        is_outlier_suppressed: null,
        offline_queued_at: null,
        pm10: null,
        pm25: null,
        submitted_at: null,
        disease_specific_data: {
          kbild_score: 55,
          kbild_previous_score: 52,
          antifibrotic_taken: true,
          rash: false,
          diarrhoea: false,
          kbild_responses: { q1: 4, q2: 5 },
        },
      },
    ],
    scores: [],
    alerts: [
      {
        id: "alt-1",
        patient_id: "22222222-3333-4444-5555-666666666666",
        alert_type: "Desaturation Alert",
        reason_text: "Exertional SpO2 dropped to 85%",
        acknowledged_by_doctor: false,
        acknowledged_at: null,
        is_suppressed: false,
        created_at: "2026-08-25T09:15:00Z",
        log_id: "log-3",
        score_id: null,
        suppressed_until: null,
        triggering_metrics: { spo2_exertion: 85 },
      },
    ],
    medications: [
      {
        id: "med-2",
        patient_id: "22222222-3333-4444-5555-666666666666",
        drug_name: "Pirfenidone",
        dose: 200,
        dose_unit: "mg",
        route: "Oral",
        frequency: "TDS",
        serial_number: 1,
        start_date: "2026-06-01",
        end_date: null,
        prescribed_by_doctor_id: "doc-1",
        created_at: "2026-06-01T09:00:00Z",
      },
    ],
    pfts: [],
    respiratorySupport: {
      id: "resp-1",
      patient_id: "22222222-3333-4444-5555-666666666666",
      requires_support: true,
      ltot_enabled: true,
      ltot_litres: 2,
      bipap_enabled: false,
      bipap_ipap: null,
      bipap_epap: null,
      bipap_requires_oxygen: null,
      bipap_oxygen_litres: null,
      bipap_all_time: null,
      bipap_overnight: null,
      bipap_pressure_support: null,
      bipap_respiratory_rate: null,
      invasive_vent_enabled: false,
      tracheostomy_enabled: false,
      trach_for_airway_patency: null,
      trach_oxygen_litres: null,
      trach_requires_oxygen: null,
      trach_requires_vent: null,
      trach_vent_epap: null,
      trach_vent_fio2_percent: null,
      trach_vent_ipap: null,
      trach_vent_pressure_support: null,
      trach_vent_respiratory_rate: null,
      trach_vent_tidal_volume: null,
      vent_epap: null,
      vent_fio2_percent: null,
      vent_ipap: null,
      vent_pressure_support: null,
      vent_respiratory_rate: null,
      created_at: "2026-06-01T09:00:00Z",
      updated_at: null,
    },
    instructions: [],
    appointments: [],
  };

  // ── TEST 1: Identified Mode (skipping empty disease tabs) ──────────────────
  console.log("\n[TEST 1] Identified Mode Workbook...");
  const researchId = buildResearchWorkbookData([patient1Bundle, patient2Bundle], {
    doctorName: "Dr. Alok Verma",
    scope: "all_patients",
    deidentified: false,
    includeEmptyDiseaseSheets: false,
    includeItemLevelScores: true,
  });

  const bundleId: ExportDataBundle = {
    records: [],
    scope: "all_patients",
    format: "excel",
    doctorName: "Dr. Alok Verma",
    researchWorkbook: researchId,
  };

  const bufId = await renderExcelRegistry(bundleId);
  const wbId = new ExcelJS.Workbook();
  await wbId.xlsx.load(bufId as unknown as Parameters<typeof wbId.xlsx.load>[0]);

  const idSheets = wbId.worksheets.map((ws) => ws.name);
  console.log("  Sheets:", idSheets);

  for (const expected of [
    "Read Me",
    "Cohort_Summary",
    "Patients_Master",
    "Daily_Logs",
    "Asthma_Logs",
    "ILD_Logs",
    "PFT_History",
    "Medications",
    "Alerts_Events",
    "Clinical_Notes_Appts",
    "Data_Dictionary",
  ]) {
    assert(idSheets.includes(expected), `Missing sheet: ${expected}`);
  }
  assert(!idSheets.includes("COPD_Logs"), "Empty COPD_Logs should be skipped");
  assert(!idSheets.includes("Bronchiectasis_Logs"), "Empty Bronchiectasis_Logs should be skipped");
  assert(!idSheets.includes("Post_ICU_Logs"), "Empty Post_ICU_Logs should be skipped");
  assert(idSheets[0] === "Read Me", "Read Me must be Tab 1");
  assert(idSheets[1] === "Cohort_Summary", "Cohort_Summary must be Tab 2");

  // Verify real Excel Date object in Daily_Logs
  const dailyWs = wbId.getWorksheet("Daily_Logs")!;
  const logDateVal = dailyWs.getRow(5).getCell(4).value;
  assert(logDateVal instanceof Date, `Expected Excel Date in Daily_Logs log_date, got ${typeof logDateVal}`);

  // Verify live formula exists in Cohort_Summary
  const summaryWs = wbId.getWorksheet("Cohort_Summary")!;
  const totalPatientsCell = summaryWs.getCell("A5").value as { formula?: string };
  assert(Boolean(totalPatientsCell?.formula?.includes("COUNTA")), "Expected COUNTA formula in Cohort_Summary!A5");

  // Verify zero pipe-delimited dumps in Patients_Master & Daily_Logs
  for (const name of ["Patients_Master", "Daily_Logs"]) {
    const ws = wbId.getWorksheet(name)!;
    ws.eachRow((row, rowNumber) => {
      if (rowNumber < 5) return;
      row.eachCell((cell) => {
        if (typeof cell.value === "string") {
          assert(!cell.value.includes(" | "), `Found pipe-delimited string in ${name} row ${rowNumber}: ${cell.value}`);
        }
      });
    });
  }

  // Verify Data_Dictionary populated
  const dictWs = wbId.getWorksheet("Data_Dictionary")!;
  assert(dictWs.rowCount > 100, `Expected >100 dictionary rows, got ${dictWs.rowCount}`);
  console.log(`  ✓ Identified workbook valid (${bufId.byteLength} bytes, ${dictWs.rowCount - 3} documented columns).`);

  // ── TEST 2: De-identified Mode + include empty disease tabs ────────────────
  console.log("\n[TEST 2] De-identified Mode Workbook (all 5 disease tabs)...");
  const researchDeid = buildResearchWorkbookData([patient1Bundle, patient2Bundle], {
    doctorName: "Dr. Alok Verma",
    scope: "all_patients",
    deidentified: true,
    includeEmptyDiseaseSheets: true,
    includeItemLevelScores: false,
  });

  const bufDeid = await renderExcelRegistry({
    records: [],
    scope: "all_patients",
    format: "excel",
    doctorName: "Dr. Alok Verma",
    researchWorkbook: researchDeid,
  });

  const wbDeid = new ExcelJS.Workbook();
  await wbDeid.xlsx.load(bufDeid as unknown as Parameters<typeof wbDeid.xlsx.load>[0]);
  const deidSheets = wbDeid.worksheets.map((ws) => ws.name);
  console.log("  Sheets:", deidSheets);
  assert(deidSheets.includes("COPD_Logs"), "COPD_Logs should be included when flag is true");
  assert(deidSheets.includes("Bronchiectasis_Logs"), "Bronchiectasis_Logs should be included");
  assert(deidSheets.includes("Post_ICU_Logs"), "Post_ICU_Logs should be included");

  // Ensure zero PII anywhere in the de-identified workbook
  wbDeid.worksheets.forEach((ws) => {
    ws.eachRow((row) => {
      row.eachCell((cell) => {
        const text = typeof cell.value === "string" ? cell.value : "";
        assert(!text.includes("Aarav Sharma"), `PII leak in ${ws.name}: Aarav Sharma`);
        assert(!text.includes("Priya Patel"), `PII leak in ${ws.name}: Priya Patel`);
        assert(!text.includes("9876543210"), `PII leak in ${ws.name}: phone`);
        assert(!text.includes("9876500000"), `PII leak in ${ws.name}: phone`);
      });
    });
  });

  console.log(`  ✓ De-identified workbook valid (${bufDeid.byteLength} bytes, zero PII leaks).`);

  // ── TEST 3: Single Patient Doctor-Friendly Summary Card ────────────────────
  console.log("\n[TEST 3] Single Patient Mode (Patient_Summary active tab)...");
  const researchSingle = buildResearchWorkbookData([patient1Bundle], {
    doctorName: "Dr. Alok Verma",
    scope: "single_patient",
    deidentified: false,
    includeEmptyDiseaseSheets: false,
    includeItemLevelScores: true,
  });
  const bufSingle = await renderExcelRegistry({
    records: [],
    scope: "single_patient",
    format: "excel",
    doctorName: "Dr. Alok Verma",
    researchWorkbook: researchSingle,
  });
  const wbSingle = new ExcelJS.Workbook();
  await wbSingle.xlsx.load(bufSingle as unknown as Parameters<typeof wbSingle.xlsx.load>[0]);
  const singleSheets = wbSingle.worksheets.map((ws) => ws.name);
  assert(singleSheets.includes("Patient_Summary"), "Single patient export must include Patient_Summary");
  assert(
    wbSingle.worksheets[wbSingle.views[0]?.activeTab ?? -1]?.name === "Patient_Summary",
    "Single patient export must open directly on Patient_Summary",
  );
  // Also confirm multiple patients opens directly on Patients_Master with 1 row per patient
  assert(
    wbId.worksheets[wbId.views[0]?.activeTab ?? -1]?.name === "Patients_Master",
    "Multiple patient export must open directly on Patients_Master",
  );
  const masterIdWs = wbId.getWorksheet("Patients_Master")!;
  assert(masterIdWs.rowCount === 6, `Expected 4 header rows + 2 patient rows = 6, got ${masterIdWs.rowCount}`);
  console.log(`  ✓ Single patient card valid (${bufSingle.byteLength} bytes) & multiple patients = 1 row/patient.`);

  console.log("\n==========================================================");
  console.log("ALL NORMALIZED RESEARCH EXPORT TESTS PASSED!");
  console.log("==========================================================\n");
}

runTests().catch((err) => {
  console.error("FATAL ERROR IN TEST SUITE:", err);
  process.exit(1);
});
