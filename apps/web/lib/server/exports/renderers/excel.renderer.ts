import ExcelJS from "exceljs";
import type { ExportDataBundle, ResearchRow, ResearchWorkbookData } from "../export.types";
import {
  PATIENTS_MASTER_COLUMNS,
  DAILY_LOGS_BASE_COLUMNS,
  ASTHMA_LOG_COLUMNS,
  COPD_LOG_COLUMNS,
  ILD_LOG_COLUMNS,
  BRONCHIECTASIS_LOG_COLUMNS,
  POST_ICU_LOG_COLUMNS,
  PFT_HISTORY_COLUMNS,
  MEDICATIONS_COLUMNS,
  ALERTS_EVENTS_COLUMNS,
  CLINICAL_NOTES_APPTS_COLUMNS,
  filterColumnsForOptions,
  buildVasColumnSpecs,
  buildDataDictionaryRows,
  type ResearchColumnSpec,
} from "../research-schema";

// ── Palette Tokens ──────────────────────────────────────────────────────────
const COLORS = {
  NAVY: "FF0F2B48",
  TEAL: "FF0F4C5C",
  SLATE_DARK: "FF1E293B",
  HEADER_BG: "FF0A2540",
  SUBTITLE_BG: "FFF8FAFC",
  SUBTITLE_TEXT: "FF334155",
  ZEBRA_BG: "FFF8FAFC",
  WHITE: "FFFFFFFF",
  BORDER_DARK: "FF0F2B48",
  BORDER_LIGHT: "FFE2E8F0",
  TEXT_DARK: "FF0F172A",
  TEXT_MUTED: "FF64748B",
  LINK_BLUE: "FF1D4ED8",
  // Subtle status highlights
  RED_BG: "FFFEE2E2",
  RED_TEXT: "FF991B1B",
  ORANGE_BG: "FFFFEDD5",
  ORANGE_TEXT: "FF9A3412",
  AMBER_BG: "FFFEF3C7",
  AMBER_TEXT: "FF92400E",
  GREEN_BG: "FFDCFCE7",
  GREEN_TEXT: "FF166534",
};

const GROUP_PALETTE = [
  "FF0F4C5C", // Deep Teal
  "FF1E3A8A", // Royal Navy
  "FF134E5E", // Cyan Teal
  "FF334155", // Slate
  "FF115E59", // Dark Emerald
];

function colToLetter(col1Based: number): string {
  let n = col1Based;
  let result = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function estimateRowHeight(
  rowData: ResearchRow,
  columns: ResearchColumnSpec[],
  baseHeight = 20,
): number {
  let maxLines = 1;
  for (const col of columns) {
    if (!col.wrapText) continue;
    const raw = rowData[col.key];
    if (raw === null || raw === undefined || raw === "") continue;
    const text = String(raw);
    const charsPerLine = Math.max(12, Math.floor(col.width * 1.15));
    const explicitLines = text.split(/\r?\n/);
    let totalLines = 0;
    for (const seg of explicitLines) {
      totalLines += Math.max(1, Math.ceil(seg.length / charsPerLine));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  }
  return Math.min(120, Math.max(baseHeight, maxLines * 14 + 6));
}

function applyPrintSetup(ws: ExcelJS.Worksheet, titleRows = "1:4") {
  ws.pageSetup = {
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9, // A4
    margins: {
      left: 0.3,
      right: 0.3,
      top: 0.4,
      bottom: 0.4,
      header: 0.2,
      footer: 0.2,
    },
    printTitlesRow: titleRows,
  };
}

function applyTitleAndSubtitle(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  colCount: number,
) {
  const safeCols = Math.max(1, colCount);

  ws.mergeCells(1, 1, 1, safeCols);
  const r1 = ws.getRow(1);
  r1.height = 30;
  const c1 = r1.getCell(1);
  c1.value = title;
  c1.font = { name: "Calibri", size: 13, bold: true, color: { argb: COLORS.WHITE } };
  c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.NAVY } };
  c1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  ws.mergeCells(2, 1, 2, safeCols);
  const r2 = ws.getRow(2);
  r2.height = 22;
  const c2 = r2.getCell(1);
  c2.value = subtitle;
  c2.font = { name: "Calibri", size: 9.5, italic: true, color: { argb: COLORS.SUBTITLE_TEXT } };
  c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.SUBTITLE_BG } };
  c2.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  c2.border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };
}

function applyDynamicGroupBanner(ws: ExcelJS.Worksheet, columns: ResearchColumnSpec[]) {
  const r3 = ws.getRow(3);
  r3.height = 22;

  let startIdx = 0;
  let colorIdx = 0;

  while (startIdx < columns.length) {
    const groupName = columns[startIdx]!.group;
    let endIdx = startIdx;
    while (endIdx + 1 < columns.length && columns[endIdx + 1]!.group === groupName) {
      endIdx++;
    }

    const startCol = startIdx + 1;
    const endCol = endIdx + 1;
    if (endCol > startCol) {
      ws.mergeCells(3, startCol, 3, endCol);
    }

    const fg = GROUP_PALETTE[colorIdx % GROUP_PALETTE.length]!;
    const cell = r3.getCell(startCol);
    cell.value = groupName;
    cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fg } };
    cell.alignment = { vertical: "middle", horizontal: "center" };

    for (let c = startCol; c <= endCol; c++) {
      r3.getCell(c).border = {
        top: { style: "thin", color: { argb: COLORS.BORDER_DARK } },
        bottom: { style: "thin", color: { argb: COLORS.BORDER_DARK } },
        left: { style: "thin", color: { argb: COLORS.WHITE } },
        right: { style: "thin", color: { argb: COLORS.WHITE } },
      };
    }

    startIdx = endIdx + 1;
    colorIdx++;
  }
}

function buildFormulaForCell(
  sheetName: string,
  colKey: string,
  rowNum: number,
  colIndexMap: Map<string, string>,
): { formula: string; result?: number } | null {
  const ref = (key: string): string | null => {
    const letter = colIndexMap.get(key);
    return letter ? `${letter}${rowNum}` : null;
  };

  if (sheetName === "Patients_Master") {
    if (colKey === "logging_adherence_pct") {
      const logged = ref("days_logged");
      const total = ref("days_in_period");
      if (logged && total) {
        return { formula: `IFERROR(MIN(1,${logged}/${total}),"")` };
      }
    }
    if (colKey === "delta_spo2_rest") {
      const latest = ref("latest_spo2_rest");
      const first = ref("first_spo2_rest");
      if (latest && first) {
        return { formula: `IF(OR(${latest}="",${first}=""),"",${latest}-${first})` };
      }
    }
  }

  if (sheetName === "Daily_Logs") {
    if (colKey === "spo2_drop_pct") {
      const ex = ref("spo2_exertion_pct");
      const rest = ref("spo2_rest_pct");
      if (ex && rest) {
        return { formula: `IF(OR(${ex}="",${rest}=""),"",${ex}-${rest})` };
      }
    }
    if (colKey === "med_adherence_pct") {
      const taken = ref("med_taken_count");
      const total = ref("med_prescribed_count");
      if (taken && total) {
        return { formula: `IF(OR(${taken}="",${total}="",${total}=0),"",${taken}/${total})` };
      }
    }
  }

  if (sheetName === "Asthma_Logs" && colKey === "pefr_pct_best") {
    const pefr = ref("pefr_lpm");
    const best = ref("pefr_personal_best_lpm");
    if (pefr && best) {
      return { formula: `IF(OR(${pefr}="",${best}="",${best}=0),"",${pefr}/${best})` };
    }
  }

  if (sheetName === "ILD_Logs" && colKey === "kbild_change") {
    const cur = ref("kbild_total_score");
    const prev = ref("kbild_previous_score");
    if (cur && prev) {
      return { formula: `IF(OR(${cur}="",${prev}=""),"",${cur}-${prev})` };
    }
  }

  if (sheetName === "Medications" && colKey === "adherence_pct") {
    const taken = ref("days_taken");
    const prescribed = ref("days_prescribed");
    if (taken && prescribed) {
      return { formula: `IF(OR(${taken}="",${prescribed}="",${prescribed}=0),"",MIN(1,${taken}/${prescribed}))` };
    }
  }

  return null;
}

function getDefaultNumFmt(col: ResearchColumnSpec): string | undefined {
  if (col.numFmt) return col.numFmt;
  switch (col.dataType) {
    case "date":
      return "yyyy-mm-dd";
    case "percent":
      return "0.0%";
    case "int":
      return "#,##0";
    case "float":
      return "0.0";
    case "binary":
      return "0";
    default:
      return undefined;
  }
}

function applyStatusConditionalFormatting(
  ws: ExcelJS.Worksheet,
  sheetName: string,
  rowCount: number,
  colIndexMap: Map<string, string>,
) {
  if (rowCount === 0) return;
  const lastRow = 4 + rowCount;

  const riskLetter = colIndexMap.get("risk_level");
  if (sheetName === "Patients_Master" && riskLetter) {
    const range = `${riskLetter}5:${riskLetter}${lastRow}`;
    const rules: Array<{ val: string; bg: string; fg: string }> = [
      { val: "Critical", bg: COLORS.RED_BG, fg: COLORS.RED_TEXT },
      { val: "High", bg: COLORS.ORANGE_BG, fg: COLORS.ORANGE_TEXT },
      { val: "Moderate", bg: COLORS.AMBER_BG, fg: COLORS.AMBER_TEXT },
      { val: "Stable", bg: COLORS.GREEN_BG, fg: COLORS.GREEN_TEXT },
    ];
    for (const r of rules) {
      ws.addConditionalFormatting({
        ref: range,
        rules: [
          {
            type: "cellIs",
            priority: 1,
            operator: "equal",
            formulae: [`"${r.val}"`],
            style: {
              fill: { type: "pattern", pattern: "solid", bgColor: { argb: r.bg } },
              font: { color: { argb: r.fg }, bold: true },
            },
          },
        ],
      });
    }
  }

  // Soft warning on SpO2 < 90%
  for (const key of ["spo2_rest_pct", "spo2_exertion_pct", "min_spo2_rest", "latest_spo2_rest"]) {
    const letter = colIndexMap.get(key);
    if (!letter) continue;
    ws.addConditionalFormatting({
      ref: `${letter}5:${letter}${lastRow}`,
      rules: [
        {
          type: "cellIs",
          priority: 2,
          operator: "lessThan",
          formulae: [90],
          style: {
            fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.RED_BG } },
            font: { color: { argb: COLORS.RED_TEXT }, bold: true },
          },
        },
      ],
    });
  }

  // Soft amber on adherence < 50%
  for (const key of ["logging_adherence_pct", "med_adherence_pct", "adherence_pct"]) {
    const letter = colIndexMap.get(key);
    if (!letter) continue;
    ws.addConditionalFormatting({
      ref: `${letter}5:${letter}${lastRow}`,
      rules: [
        {
          type: "expression",
          priority: 3,
          formulae: [`AND(ISNUMBER(${letter}5),${letter}5<0.5)`],
          style: {
            fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.AMBER_BG } },
            font: { color: { argb: COLORS.AMBER_TEXT } },
          },
        },
      ],
    });
  }

  if (sheetName === "Alerts_Events") {
    const sevLetter = colIndexMap.get("severity");
    if (sevLetter) {
      const range = `${sevLetter}5:${sevLetter}${lastRow}`;
      ws.addConditionalFormatting({
        ref: range,
        rules: [
          {
            type: "cellIs",
            priority: 1,
            operator: "equal",
            formulae: ['"Critical"'],
            style: {
              fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.RED_BG } },
              font: { color: { argb: COLORS.RED_TEXT }, bold: true },
            },
          },
          {
            type: "cellIs",
            priority: 2,
            operator: "equal",
            formulae: ['"High"'],
            style: {
              fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.ORANGE_BG } },
              font: { color: { argb: COLORS.ORANGE_TEXT }, bold: true },
            },
          },
        ],
      });
    }
  }
}

function renderTableSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  title: string,
  subtitle: string,
  tabColor: string,
  columns: ResearchColumnSpec[],
  rows: ResearchRow[],
  freezeCols = 2,
): Map<string, string> {
  const ws = wb.addWorksheet(sheetName, {
    properties: {
      defaultRowHeight: 20,
      showGridLines: true,
      tabColor: { argb: tabColor },
    },
    views: [
      {
        state: "frozen",
        xSplit: Math.min(freezeCols, columns.length),
        ySplit: 4,
        activeCell: `${colToLetter(Math.min(freezeCols, columns.length) + 1)}5`,
      },
    ],
  });

  const colIndexMap = new Map<string, string>();
  columns.forEach((col, idx) => {
    colIndexMap.set(col.key, colToLetter(idx + 1));
  });

  applyTitleAndSubtitle(ws, title, subtitle, columns.length);
  applyDynamicGroupBanner(ws, columns);

  // Row 4: Column headers
  const headerRow = ws.getRow(4);
  headerRow.height = 30;
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.HEADER_BG } };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align,
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: COLORS.BORDER_DARK } },
      bottom: { style: "medium", color: { argb: COLORS.BORDER_DARK } },
      left: { style: "thin", color: { argb: COLORS.BORDER_DARK } },
      right: { style: "thin", color: { argb: COLORS.BORDER_DARK } },
    };
    ws.getColumn(idx + 1).width = col.width;
  });

  // Enable AutoFilter on Row 4
  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: columns.length },
  };

  // Row 5+: Data rows
  rows.forEach((rowData, rIdx) => {
    const rowNum = 5 + rIdx;
    const row = ws.getRow(rowNum);
    row.height = estimateRowHeight(rowData, columns, 20);
    const isEven = rIdx % 2 === 1;

    columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const formulaSpec = buildFormulaForCell(sheetName, col.key, rowNum, colIndexMap);

      if (formulaSpec) {
        cell.value = formulaSpec;
      } else {
        const val = rowData[col.key];
        if (val === null || val === undefined || val === "") {
          cell.value = null;
        } else if (val instanceof Date) {
          cell.value = val;
        } else if (typeof val === "number" && Number.isFinite(val)) {
          cell.value = val;
        } else {
          cell.value = String(val);
        }
      }

      const fmt = getDefaultNumFmt(col);
      if (fmt) {
        cell.numFmt = fmt;
      }

      cell.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEven ? COLORS.ZEBRA_BG : COLORS.WHITE },
      };
      cell.border = {
        top: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
        bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
        left: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
        right: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align,
        wrapText: Boolean(col.wrapText),
      };
    });
  });

  applyStatusConditionalFormatting(ws, sheetName, rows.length, colIndexMap);
  applyPrintSetup(ws, "1:4");

  return colIndexMap;
}

// ── 1. Read Me Sheet ────────────────────────────────────────────────────────
function renderReadMeSheet(
  wb: ExcelJS.Workbook,
  data: ResearchWorkbookData,
  sheetDirectory: Array<{ name: string; grain: string; rows: number; description: string }>,
) {
  const ws = wb.addWorksheet("Read Me", {
    properties: { defaultRowHeight: 20, showGridLines: false, tabColor: { argb: COLORS.NAVY } },
  });

  ws.getColumn(1).width = 24;
  ws.getColumn(2).width = 20;
  ws.getColumn(3).width = 12;
  ws.getColumn(4).width = 58;

  applyTitleAndSubtitle(
    ws,
    data.metadata.title,
    "Normalized, tidy relational workbook ready for Excel PivotTables, charts, R, Python/pandas, SPSS, and Stata.",
    4,
  );

  // Export Metadata block
  const metaRows: Array<[string, string]> = [
    ["Exported By", data.metadata.doctorName],
    ["Generated At (UTC)", data.metadata.generatedAtIso.replace("T", " ").slice(0, 19)],
    ["Export Scope", data.metadata.scope.replace(/_/g, " ").toUpperCase()],
    [
      "Date Window",
      data.metadata.startDate || data.metadata.endDate
        ? `${data.metadata.startDate ?? "Start"} to ${data.metadata.endDate ?? "Latest"}`
        : "All Recorded Dates",
    ],
    ["Disease Filter", data.metadata.diseaseFilter ?? "None (All Diagnoses)"],
    ["De-identified Mode", data.metadata.deidentified ? "YES — Name & Mobile omitted" : "NO — Identified (Clinical Use)"],
    ["Item-Level Scores", data.metadata.includeItemLevelScores ? "Included (K-BILD Q1–Q15, Asthma Q1–Q4)" : "Summary scores only"],
    ["Total Patients / Logs", `${data.metadata.totalPatients} patients  |  ${data.metadata.totalLogs} daily log rows`],
  ];

  const metaHeader = ws.getRow(4);
  metaHeader.height = 24;
  ws.mergeCells(4, 1, 4, 4);
  const mhCell = metaHeader.getCell(1);
  mhCell.value = "Export Metadata";
  mhCell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: COLORS.WHITE } };
  mhCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.TEAL } };
  mhCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  metaRows.forEach(([label, val], idx) => {
    const r = ws.getRow(5 + idx);
    r.height = 20;
    const lc = r.getCell(1);
    lc.value = label;
    lc.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: COLORS.TEXT_DARK } };
    lc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.ZEBRA_BG } };
    lc.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    lc.border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };

    ws.mergeCells(5 + idx, 2, 5 + idx, 4);
    const vc = r.getCell(2);
    vc.value = val;
    vc.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    vc.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    vc.border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };
  });

  // Sheet Directory table with clickable hyperlinks
  const dirStart = 15;
  const dirHdr = ws.getRow(dirStart);
  dirHdr.height = 24;
  ["Sheet Name (Click to Jump)", "Row Grain", "Rows", "Contents & Research Purpose"].forEach(
    (h, idx) => {
      const c = dirHdr.getCell(idx + 1);
      c.value = h;
      c.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.HEADER_BG } };
      c.alignment = { vertical: "middle", horizontal: idx === 2 ? "right" : "left", indent: idx === 2 ? 0 : 1 };
    },
  );

  sheetDirectory.forEach((s, idx) => {
    const r = ws.getRow(dirStart + 1 + idx);
    r.height = 22;
    const isEven = idx % 2 === 1;
    const bg = isEven ? COLORS.ZEBRA_BG : COLORS.WHITE;

    const nameCell = r.getCell(1);
    nameCell.value = { text: s.name, hyperlink: `#'${s.name}'!A1` };
    nameCell.font = { name: "Calibri", size: 9.5, bold: true, underline: true, color: { argb: COLORS.LINK_BLUE } };
    nameCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    nameCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

    const grainCell = r.getCell(2);
    grainCell.value = s.grain;
    grainCell.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    grainCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    grainCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

    const countCell = r.getCell(3);
    countCell.value = s.rows;
    countCell.numFmt = "#,##0";
    countCell.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    countCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    countCell.alignment = { vertical: "middle", horizontal: "right" };

    const descCell = r.getCell(4);
    descCell.value = s.description;
    descCell.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_MUTED } };
    descCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    descCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

    for (let c = 1; c <= 4; c++) {
      r.getCell(c).border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };
    }
  });

  // Coding Rules
  const rulesStart = dirStart + sheetDirectory.length + 3;
  ws.mergeCells(rulesStart, 1, rulesStart, 4);
  const rh = ws.getRow(rulesStart);
  rh.height = 24;
  rh.getCell(1).value = "Data Coding & Research Hygiene Rules";
  rh.getCell(1).font = { name: "Calibri", size: 10.5, bold: true, color: { argb: COLORS.WHITE } };
  rh.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.SLATE_DARK } };
  rh.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  const rules = [
    "• Relational Keys: Join every sheet on 'Study ID' (SS-001...) or 'UHID' (P-XXXXXXXX). One row = one observation.",
    "• Missing Values: Blank cells mean 'not recorded'. Blanks are NEVER converted to 0, false, or '—'.",
    "• Binary Variables: Encoded as 1 = Yes, 0 = No (blank if unrecorded) for direct regression/SPSS/R use.",
    "• Dates & Percentages: Dates are true Excel Date cells (yyyy-mm-dd). Percentages are stored as decimals (0.0%).",
    "• Live Formulas: Adherence %, SpO2 Δ, PEFR % of best, K-BILD Δ, and Cohort_Summary stats use Excel formulas.",
    "• De-identification: Always enable De-identified Mode before sharing workbooks outside the clinical care team.",
  ];

  rules.forEach((txt, idx) => {
    const rNum = rulesStart + 1 + idx;
    ws.mergeCells(rNum, 1, rNum, 4);
    const r = ws.getRow(rNum);
    r.height = 20;
    const c = r.getCell(1);
    c.value = txt;
    c.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.SUBTITLE_TEXT } };
    c.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  });

  applyPrintSetup(ws, "1:2");
}

// ── 1b. Single-Patient Doctor Summary Card ──────────────────────────────────
function renderSinglePatientSummarySheet(
  wb: ExcelJS.Workbook,
  patientRow: ResearchRow,
  columns: ResearchColumnSpec[],
  metadata: ResearchWorkbookData["metadata"],
) {
  const ws = wb.addWorksheet("Patient_Summary", {
    properties: { defaultRowHeight: 22, showGridLines: false, tabColor: { argb: COLORS.NAVY } },
  });

  ws.getColumn(1).width = 28;
  ws.getColumn(2).width = 44;

  const titleName = metadata.deidentified
    ? String(patientRow["study_id"] ?? "Single Patient")
    : String(patientRow["patient_name"] ?? patientRow["uhid"] ?? "Single Patient");

  applyTitleAndSubtitle(
    ws,
    `Patient Clinical Summary — ${titleName}`,
    `Prepared for ${metadata.doctorName}  |  Generated ${metadata.generatedAtIso.slice(0, 10)}${metadata.deidentified ? "  |  De-identified" : ""}`,
    2,
  );

  let rowCursor = 4;
  let lastGroup = "";

  for (const col of columns) {
    if (col.group !== lastGroup) {
      lastGroup = col.group;
      ws.mergeCells(rowCursor, 1, rowCursor, 2);
      const gr = ws.getRow(rowCursor);
      gr.height = 24;
      const gc = gr.getCell(1);
      gc.value = col.group;
      gc.font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.WHITE } };
      gc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.TEAL } };
      gc.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      rowCursor++;
    }

    const r = ws.getRow(rowCursor);
    r.height = 21;
    const lc = r.getCell(1);
    lc.value = col.header;
    lc.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: COLORS.TEXT_DARK } };
    lc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.ZEBRA_BG } };
    lc.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    lc.border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };

    const vc = r.getCell(2);
    const val = patientRow[col.key];
    if (col.key === "logging_adherence_pct") {
      const logged = Number(patientRow["days_logged"] ?? 0);
      const total = Number(patientRow["days_in_period"] ?? 0);
      vc.value = total > 0 ? Math.min(1, logged / total) : null;
      vc.numFmt = "0.0%";
    } else if (col.key === "delta_spo2_rest") {
      const latest = patientRow["latest_spo2_rest"];
      const first = patientRow["first_spo2_rest"];
      vc.value = typeof latest === "number" && typeof first === "number" ? latest - first : null;
      vc.numFmt = "+0.0;-0.0;0.0";
    } else if (val instanceof Date) {
      vc.value = val;
      vc.numFmt = "yyyy-mm-dd";
    } else if (typeof val === "number" && Number.isFinite(val)) {
      vc.value = val;
      const fmt = getDefaultNumFmt(col);
      if (fmt) vc.numFmt = fmt;
    } else if (val !== null && val !== undefined && val !== "") {
      vc.value = String(val);
    } else {
      vc.value = null;
    }

    vc.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    vc.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
    vc.border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };
    rowCursor++;
  }

  applyPrintSetup(ws, "1:2");
}

// ── 2. Cohort Summary Sheet (100% Live Excel Formulas) ──────────────────────
function renderCohortSummarySheet(
  wb: ExcelJS.Workbook,
  masterColMap: Map<string, string>,
  masterRowCount: number,
  dailyLogRowCount: number,
) {
  const ws = wb.addWorksheet("Cohort_Summary", {
    properties: { defaultRowHeight: 20, showGridLines: true, tabColor: { argb: "FF0F766E" } },
  });

  ws.getColumn(1).width = 28;
  ws.getColumn(2).width = 11;
  ws.getColumn(3).width = 12;
  ws.getColumn(4).width = 12;
  ws.getColumn(5).width = 12;
  ws.getColumn(6).width = 12;
  ws.getColumn(7).width = 12;

  applyTitleAndSubtitle(
    ws,
    "Cohort Summary & Descriptive Statistics",
    "All values below are live Excel formulas referencing Patients_Master and Daily_Logs (auto-update when filtered or edited).",
    7,
  );

  const lastMaster = Math.max(5, 4 + masterRowCount);
  const mRef = (key: string): string => {
    const col = masterColMap.get(key) ?? "A";
    return `'Patients_Master'!$${col}$5:$${col}$${lastMaster}`;
  };

  // KPI strip (Row 4-5)
  const kpis: Array<{ col: number; label: string; formula: string; numFmt: string }> = [
    { col: 1, label: "Total Patients", formula: `COUNTA(${mRef("study_id")})`, numFmt: "#,##0" },
    { col: 2, label: "Daily Logs", formula: dailyLogRowCount > 0 ? `COUNTA('Daily_Logs'!$A$5:$A$${4 + dailyLogRowCount})` : "0", numFmt: "#,##0" },
    { col: 3, label: "Mean Adherence", formula: `IFERROR(AVERAGE(${mRef("logging_adherence_pct")}),"")`, numFmt: "0.0%" },
    { col: 4, label: "Critical Risk", formula: `COUNTIF(${mRef("risk_level")},"Critical")`, numFmt: "#,##0" },
    { col: 5, label: "High Risk", formula: `COUNTIF(${mRef("risk_level")},"High")`, numFmt: "#,##0" },
    { col: 6, label: "Moderate Risk", formula: `COUNTIF(${mRef("risk_level")},"Moderate")`, numFmt: "#,##0" },
    { col: 7, label: "Stable", formula: `COUNTIF(${mRef("risk_level")},"Stable")`, numFmt: "#,##0" },
  ];

  const kpiLblRow = ws.getRow(4);
  kpiLblRow.height = 20;
  const kpiValRow = ws.getRow(5);
  kpiValRow.height = 28;
  for (const k of kpis) {
    const lc = kpiLblRow.getCell(k.col);
    lc.value = k.label;
    lc.font = { name: "Calibri", size: 9, bold: true, color: { argb: COLORS.WHITE } };
    lc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.TEAL } };
    lc.alignment = { vertical: "middle", horizontal: "center" };

    const vc = kpiValRow.getCell(k.col);
    vc.value = k.formula === "0" ? 0 : { formula: k.formula };
    vc.numFmt = k.numFmt;
    vc.font = { name: "Calibri", size: 13, bold: true, color: { argb: COLORS.NAVY } };
    vc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.ZEBRA_BG } };
    vc.alignment = { vertical: "middle", horizontal: "center" };
    vc.border = {
      bottom: { style: "medium", color: { argb: COLORS.TEAL } },
      left: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
      right: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
    };
  }

  // Diagnosis Breakdown Table (Row 7+)
  const dStart = 7;
  ws.mergeCells(dStart, 1, dStart, 3);
  const dh = ws.getRow(dStart);
  dh.height = 22;
  dh.getCell(1).value = "Diagnosis Group Breakdown";
  dh.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.WHITE } };
  dh.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.HEADER_BG } };
  dh.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  const dCols = ws.getRow(dStart + 1);
  dCols.height = 20;
  ["Diagnosis Group", "Patients (N)", "Share (%)"].forEach((h, i) => {
    const c = dCols.getCell(i + 1);
    c.value = h;
    c.font = { name: "Calibri", size: 9, bold: true, color: { argb: COLORS.TEXT_DARK } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right", indent: i === 0 ? 1 : 0 };
  });

  const groups = ["Asthma", "COPD", "ILD", "Bronchiectasis", "Post ICU", "Other"];
  groups.forEach((g, idx) => {
    const r = ws.getRow(dStart + 2 + idx);
    r.height = 20;
    const isEven = idx % 2 === 1;
    const bg = isEven ? COLORS.ZEBRA_BG : COLORS.WHITE;

    const c1 = r.getCell(1);
    c1.value = g;
    c1.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

    const c2 = r.getCell(2);
    c2.value = { formula: `COUNTIF(${mRef("diagnosis_group")},"${g}")` };
    c2.numFmt = "#,##0";
    c2.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c2.alignment = { vertical: "middle", horizontal: "right" };

    const c3 = r.getCell(3);
    c3.value = { formula: `IFERROR(B${dStart + 2 + idx}/$A$5,0)` };
    c3.numFmt = "0.0%";
    c3.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    c3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    c3.alignment = { vertical: "middle", horizontal: "right" };

    for (let c = 1; c <= 3; c++) {
      r.getCell(c).border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };
    }
  });

  // Continuous Variables Descriptive Stats (Row 16+)
  const sStart = 16;
  ws.mergeCells(sStart, 1, sStart, 7);
  const sh = ws.getRow(sStart);
  sh.height = 22;
  sh.getCell(1).value = "Continuous Clinical Variables — Summary Statistics (Patients_Master)";
  sh.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.WHITE } };
  sh.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.HEADER_BG } };
  sh.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  const sHdr = ws.getRow(sStart + 1);
  sHdr.height = 20;
  ["Metric", "N", "Mean", "SD", "Median", "Min", "Max"].forEach((h, i) => {
    const c = sHdr.getCell(i + 1);
    c.value = h;
    c.font = { name: "Calibri", size: 9, bold: true, color: { argb: COLORS.TEXT_DARK } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "right", indent: i === 0 ? 1 : 0 };
  });

  const statMetrics: Array<{ label: string; key: string; fmt: string }> = [
    { label: "Age (yrs)", key: "age_yrs", fmt: "0.0" },
    { label: "Baseline SpO2 (%)", key: "baseline_spo2_pct", fmt: "0.0" },
    { label: "Baseline 6MWD (m)", key: "baseline_6mwd_m", fmt: "#,##0.0" },
    { label: "Latest FEV1 (L)", key: "baseline_fev1_l", fmt: "0.00" },
    { label: "Latest FVC (L)", key: "baseline_fvc_l", fmt: "0.00" },
    { label: "Latest FEV1/FVC (%)", key: "baseline_fev1_fvc_pct", fmt: "0.0" },
    { label: "Latest DLCO (%)", key: "baseline_dlco_pct", fmt: "0.0" },
    { label: "Latest Resting SpO2 (%)", key: "latest_spo2_rest", fmt: "0.0" },
    { label: "Min Resting SpO2 (%)", key: "min_spo2_rest", fmt: "0.0" },
    { label: "Latest mMRC (0–4)", key: "latest_mmrc", fmt: "0.0" },
    { label: "Logging Adherence (%)", key: "logging_adherence_pct", fmt: "0.0%" },
  ];

  statMetrics.forEach((m, idx) => {
    const r = ws.getRow(sStart + 2 + idx);
    r.height = 20;
    const isEven = idx % 2 === 1;
    const bg = isEven ? COLORS.ZEBRA_BG : COLORS.WHITE;
    const range = mRef(m.key);

    const lbl = r.getCell(1);
    lbl.value = m.label;
    lbl.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
    lbl.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    lbl.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

    const formulas = [
      { f: `COUNT(${range})`, fmt: "#,##0" },
      { f: `IFERROR(AVERAGE(${range}),"")`, fmt: m.fmt },
      { f: `IFERROR(STDEV.S(${range}),"")`, fmt: m.fmt },
      { f: `IFERROR(MEDIAN(${range}),"")`, fmt: m.fmt },
      { f: `IFERROR(MIN(${range}),"")`, fmt: m.fmt },
      { f: `IFERROR(MAX(${range}),"")`, fmt: m.fmt },
    ];
    formulas.forEach((spec, fi) => {
      const c = r.getCell(2 + fi);
      c.value = { formula: spec.f };
      c.numFmt = spec.fmt;
      c.font = { name: "Calibri", size: 9.5, color: { argb: COLORS.TEXT_DARK } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      c.alignment = { vertical: "middle", horizontal: "right" };
    });

    for (let c = 1; c <= 7; c++) {
      r.getCell(c).border = { bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } } };
    }
  });

  applyPrintSetup(ws, "1:2");
}

// ── 3. Data Dictionary Sheet ────────────────────────────────────────────────
function renderDataDictionarySheet(
  wb: ExcelJS.Workbook,
  schemas: Array<{ sheetName: string; columns: ResearchColumnSpec[] }>,
) {
  const ws = wb.addWorksheet("Data_Dictionary", {
    properties: { defaultRowHeight: 20, showGridLines: true, tabColor: { argb: COLORS.SLATE_DARK } },
    views: [{ state: "frozen", xSplit: 2, ySplit: 3, activeCell: "C4" }],
  });

  const headers = [
    { name: "Sheet Name", width: 22 },
    { name: "Column Key (snake_case)", width: 26 },
    { name: "Display Header", width: 26 },
    { name: "Data Type", width: 13 },
    { name: "Unit", width: 10 },
    { name: "Valid Range / Codes", width: 24 },
    { name: "Missing Rule", width: 28 },
    { name: "Source", width: 22 },
    { name: "Clinical Definition", width: 46 },
  ];

  applyTitleAndSubtitle(
    ws,
    "Data Dictionary / Research Codebook",
    "Exact 1:1 mapping between workbook columns, machine-readable snake_case keys (for R / SPSS / Python), units, and coding rules.",
    headers.length,
  );

  const hdrRow = ws.getRow(3);
  hdrRow.height = 26;
  headers.forEach((h, i) => {
    const c = hdrRow.getCell(i + 1);
    c.value = h.name;
    c.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: COLORS.WHITE } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.HEADER_BG } };
    c.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    ws.getColumn(i + 1).width = h.width;
  });

  const rows = buildDataDictionaryRows(schemas);
  rows.forEach((item, idx) => {
    const r = ws.getRow(4 + idx);
    r.height = 20;
    const isEven = idx % 2 === 1;
    const vals = [
      item.sheetName,
      item.columnKey,
      item.displayLabel,
      item.dataType,
      item.unit,
      item.validRange,
      item.missingRule,
      item.source,
      item.definition,
    ];
    vals.forEach((v, cIdx) => {
      const c = r.getCell(cIdx + 1);
      c.value = v || null;
      c.font = {
        name: cIdx === 1 ? "Consolas" : "Calibri",
        size: cIdx === 1 ? 9 : 9.5,
        bold: cIdx === 0,
        color: { argb: COLORS.TEXT_DARK },
      };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEven ? COLORS.ZEBRA_BG : COLORS.WHITE },
      };
      c.alignment = {
        vertical: "middle",
        horizontal: "left",
        indent: 1,
        wrapText: cIdx === 8,
      };
      c.border = {
        bottom: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
        right: { style: "thin", color: { argb: COLORS.BORDER_LIGHT } },
      };
    });
  });

  ws.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: 3, column: headers.length },
  };
  applyPrintSetup(ws, "1:3");
}

// ── Main Workbook Renderer ──────────────────────────────────────────────────
export async function renderExcelRegistry(bundle: ExportDataBundle): Promise<Buffer> {
  const data = bundle.researchWorkbook;
  if (!data) {
    throw new Error("Missing researchWorkbook data bundle for Excel export.");
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Saans Sync Clinical Research Platform";
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const colOpts = {
    deidentified: data.metadata.deidentified,
    includeItemLevelScores: data.metadata.includeItemLevelScores,
  };
  const freezeCols = colOpts.deidentified ? 2 : 3;

  const masterCols = filterColumnsForOptions(PATIENTS_MASTER_COLUMNS, colOpts);
  const dailyCols = filterColumnsForOptions(
    [...DAILY_LOGS_BASE_COLUMNS, ...buildVasColumnSpecs(data.vasSymptomKeys)],
    colOpts,
  );
  const pftCols = filterColumnsForOptions(PFT_HISTORY_COLUMNS, colOpts);
  const medCols = filterColumnsForOptions(MEDICATIONS_COLUMNS, colOpts);
  const alertCols = filterColumnsForOptions(ALERTS_EVENTS_COLUMNS, colOpts);
  const noteCols = filterColumnsForOptions(CLINICAL_NOTES_APPTS_COLUMNS, colOpts);

  const diseaseSheetDefs: Array<{
    sheetName: string;
    title: string;
    tabColor: string;
    rows: ResearchRow[];
    cols: ResearchColumnSpec[];
    desc: string;
  }> = [
    {
      sheetName: "Asthma_Logs",
      title: "Asthma — Daily Disease-Specific Logs",
      tabColor: "FF0369A1",
      rows: data.diseaseLogs.asthma,
      cols: filterColumnsForOptions(ASTHMA_LOG_COLUMNS, colOpts),
      desc: "Rescue puffs, PEFR, night waking, controller use, and optional control screener items.",
    },
    {
      sheetName: "COPD_Logs",
      title: "COPD — Daily Disease-Specific Logs",
      tabColor: "FFB45309",
      rows: data.diseaseLogs.copd,
      cols: filterColumnsForOptions(COPD_LOG_COLUMNS, colOpts),
      desc: "Energy, chest heaviness, sputum colour/volume, sleep, exercise tolerance, wheezing.",
    },
    {
      sheetName: "ILD_Logs",
      title: "ILD — Daily Disease-Specific Logs",
      tabColor: "FF4338CA",
      rows: data.diseaseLogs.ild,
      cols: filterColumnsForOptions(ILD_LOG_COLUMNS, colOpts),
      desc: "K-BILD score/change, antifibrotic adherence, rash, diarrhoea, and optional Q1–Q15 items.",
    },
    {
      sheetName: "Bronchiectasis_Logs",
      title: "Bronchiectasis — Daily Disease-Specific Logs",
      tabColor: "FF6D28D9",
      rows: data.diseaseLogs.bronchiectasis,
      cols: filterColumnsForOptions(BRONCHIECTASIS_LOG_COLUMNS, colOpts),
      desc: "Airway clearance ease, sputum colour/volume, fever, temperature, malaise, edema, wheezing.",
    },
    {
      sheetName: "Post_ICU_Logs",
      title: "Post ICU — Daily Disease-Specific Logs",
      tabColor: "FFBE123C",
      rows: data.diseaseLogs.postIcu,
      cols: filterColumnsForOptions(POST_ICU_LOG_COLUMNS, colOpts),
      desc: "Energy, sleep quality, anxiety, fever, confusion, and recovery symptom fields.",
    },
  ];

  const activeDiseaseSheets = data.metadata.includeEmptyDiseaseSheets
    ? diseaseSheetDefs
    : diseaseSheetDefs.filter((d) => d.rows.length > 0);

  const schemaRegistry: Array<{ sheetName: string; columns: ResearchColumnSpec[] }> = [
    { sheetName: "Patients_Master", columns: masterCols },
    { sheetName: "Daily_Logs", columns: dailyCols },
    ...activeDiseaseSheets.map((d) => ({ sheetName: d.sheetName, columns: d.cols })),
    { sheetName: "PFT_History", columns: pftCols },
    { sheetName: "Medications", columns: medCols },
    { sheetName: "Alerts_Events", columns: alertCols },
    { sheetName: "Clinical_Notes_Appts", columns: noteCols },
  ];

  const dictRowCount = schemaRegistry.reduce((sum, s) => sum + s.columns.length, 0);

  const isSinglePatient = data.patientsMaster.length === 1;

  const sheetDirectory: Array<{ name: string; grain: string; rows: number; description: string }> = [
    ...(isSinglePatient
      ? [{ name: "Patient_Summary", grain: "1 patient card", rows: masterCols.length, description: "Doctor-friendly printable clinical snapshot for this patient." }]
      : []),
    { name: "Cohort_Summary", grain: "Summary KPIs", rows: 28, description: "Live Excel formulas: counts, risk distribution, Mean/SD/Median/Min/Max." },
    { name: "Patients_Master", grain: "1 patient / row", rows: data.patientsMaster.length, description: "Each patient displayed in a separate row: demographics, diagnosis, PFTs, adherence, SpO2/mMRC, risk." },
    { name: "Daily_Logs", grain: "1 patient-day", rows: data.dailyLogs.length, description: "Tidy longitudinal vitals, mMRC, AQI, adherence, side effects, and VAS symptoms." },
    ...activeDiseaseSheets.map((d) => ({
      name: d.sheetName,
      grain: "1 patient-day",
      rows: d.rows.length,
      description: d.desc,
    })),
    { name: "PFT_History", grain: "1 PFT test", rows: data.pftHistory.length, description: "Longitudinal spirometry, DLCO, 6MWD, and baseline test vitals." },
    { name: "Medications", grain: "1 prescription", rows: data.medications.length, description: "Active & discontinued medications with days prescribed/taken and adherence %." },
    { name: "Alerts_Events", grain: "1 alert", rows: data.alertsEvents.length, description: "Triggered clinical alerts, severity, status, reason, and triggering metrics." },
    { name: "Clinical_Notes_Appts", grain: "1 note / appt", rows: data.clinicalNotesAppts.length, description: "Doctor instructions, read dates, and scheduled/completed appointments." },
    { name: "Data_Dictionary", grain: "1 column", rows: dictRowCount, description: "Complete variable codebook mapping display headers to snake_case keys & units." },
  ];

  // Tab 1: Read Me
  renderReadMeSheet(wb, data, sheetDirectory);

  // For Single Patient export: add a crisp printable Patient_Summary card
  if (isSinglePatient && data.patientsMaster[0]) {
    renderSinglePatientSummarySheet(wb, data.patientsMaster[0], masterCols, data.metadata);
  }

  // Patients_Master (1 patient per row)
  const masterColMap = renderTableSheet(
    wb,
    "Patients_Master",
    "Patients Master — One Patient Per Row",
    "Each selected patient occupies one separate row. Blank = not recorded (never 0). Adherence % and SpO2 Δ use live Excel formulas.",
    "FF1E3A8A",
    masterCols,
    data.patientsMaster,
    freezeCols,
  );

  // Cohort_Summary (live formulas referencing Patients_Master & Daily_Logs)
  renderCohortSummarySheet(wb, masterColMap, data.patientsMaster.length, data.dailyLogs.length);
  const summarySheet = wb.getWorksheet("Cohort_Summary");
  if (summarySheet) {
    (summarySheet as ExcelJS.Worksheet & { orderNo: number }).orderNo = isSinglePatient ? 2 : 1;
  }

  // Tab 4: Daily_Logs
  renderTableSheet(
    wb,
    "Daily_Logs",
    "Daily Logs — Longitudinal Tidy Table",
    "One row per patient-day. Ready for PivotTables, Excel charts, R, Python/pandas, and SPSS. Blank = not recorded.",
    COLORS.TEAL,
    dailyCols,
    data.dailyLogs,
    freezeCols + 1,
  );

  // Tabs 5+: Disease-specific logs
  for (const d of activeDiseaseSheets) {
    renderTableSheet(
      wb,
      d.sheetName,
      d.title,
      `One row per ${d.sheetName.replace(/_Logs$/, "").replace(/_/g, " ")} patient-day. Binary flags: 1 = Yes, 0 = No.`,
      d.tabColor,
      d.cols,
      d.rows,
      freezeCols + 1,
    );
  }

  // PFT_History
  renderTableSheet(
    wb,
    "PFT_History",
    "Pulmonary Function Tests — Longitudinal History",
    "One row per PFT test ordered chronologically by Study ID and Test Date.",
    "FF0E7490",
    pftCols,
    data.pftHistory,
    freezeCols + 1,
  );

  // Medications
  renderTableSheet(
    wb,
    "Medications",
    "Medications — Prescriptions & Adherence",
    "One row per prescribed medication. Adherence % is calculated with a live Excel formula.",
    "FF115E59",
    medCols,
    data.medications,
    freezeCols,
  );

  // Alerts_Events
  renderTableSheet(
    wb,
    "Alerts_Events",
    "Clinical Alerts & Escalation Events",
    "One row per triggered alert with normalized severity and acknowledgment state.",
    "FF991B1B",
    alertCols,
    data.alertsEvents,
    freezeCols,
  );

  // Clinical_Notes_Appts
  renderTableSheet(
    wb,
    "Clinical_Notes_Appts",
    "Doctor Instructions & Appointments",
    "Combined chronological log of doctor instructions and patient appointments.",
    "FF475569",
    noteCols,
    data.clinicalNotesAppts,
    freezeCols,
  );

  // Final Tab: Data_Dictionary
  renderDataDictionarySheet(wb, schemaRegistry);

  // Open directly on the most doctor-friendly sheet:
  // - Single Patient -> Patient_Summary card
  // - Multiple Patients -> Patients_Master (1 patient per row)
  const targetActiveName = isSinglePatient ? "Patient_Summary" : "Patients_Master";
  const targetActiveIdx = wb.worksheets.findIndex((ws) => ws.name === targetActiveName);
  if (targetActiveIdx >= 0) {
    wb.views = [
      {
        x: 0,
        y: 0,
        width: 10000,
        height: 20000,
        firstSheet: 0,
        activeTab: targetActiveIdx,
        visibility: "visible",
      },
    ];
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
