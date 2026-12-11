/** A worksheet turned into plain rows, keyed by the column names in its header row. */
export type SheetRows = {
  sheetName: string
  headers: string[]
  /** Each row with its Excel row number (as the user sees it in Excel). */
  rows: { rowNumber: number; values: Record<string, unknown> }[]
  /** Formula cells that have no saved value (the file was never saved in Excel). */
  formulasWithoutValue: number
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB

export class WorkbookError extends Error {}

/** Normalises a header so "Rate Regular(INR)" and "rate regular (inr)" match. */
export function headerKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "")
}

/**
 * Reads an .xlsx file in the browser and returns the first worksheet whose
 * header row (row 1) contains every required column. Columns are found by
 * name, never by position, so a report with columns in a different order
 * still works.
 */
export async function readWorkbook(file: File, requiredHeaders: string[]): Promise<SheetRows> {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    throw new WorkbookError("This file isn't an Excel .xlsx file. Please choose the report as downloaded from Magnit.")
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new WorkbookError("This file is larger than 10 MB. Please check you picked the right report.")
  }

  // Loaded only when needed, so the rest of the app stays fast.
  const { default: ExcelJS } = await import("exceljs")
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(await file.arrayBuffer())
  } catch {
    throw new WorkbookError("This file couldn't be opened. It may be damaged or password-protected.")
  }

  const required = requiredHeaders.map(headerKey)
  const sheetsSeen: string[] = []

  for (const sheet of workbook.worksheets) {
    sheetsSeen.push(sheet.name)
    const headerRow = sheet.getRow(1)
    const headers: { col: number; name: string }[] = []
    headerRow.eachCell({ includeEmpty: false }, (cell, col) => {
      const name = cellText(cell.value)
      if (name) headers.push({ col, name })
    })
    const present = new Set(headers.map((h) => headerKey(h.name)))
    if (!required.every((r) => present.has(r))) continue

    const rows: SheetRows["rows"] = []
    let formulasWithoutValue = 0
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return
      const values: Record<string, unknown> = {}
      let hasData = false
      for (const h of headers) {
        const raw = row.getCell(h.col).value
        if (isFormulaWithoutValue(raw)) formulasWithoutValue++
        const v = cellValue(raw)
        if (v !== null && v !== "") hasData = true
        values[h.name] = v
      }
      if (hasData) rows.push({ rowNumber, values })
    })
    return { sheetName: sheet.name, headers: headers.map((h) => h.name), rows, formulasWithoutValue }
  }

  throw new WorkbookError(
    `None of the sheets (${sheetsSeen.join(", ") || "none"}) has all the columns this report needs. Check you picked the right file.`
  )
}

/** Unwraps ExcelJS cell values: formulas give their saved result, rich text gives plain text. */
function cellValue(value: unknown): unknown {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value
  if (typeof value === "object") {
    const v = value as Record<string, unknown>
    if ("result" in v) return cellValue(v.result)
    if ("formula" in v || "sharedFormula" in v) return null // formula with no saved result
    if (Array.isArray(v.richText)) {
      return (v.richText as { text: string }[]).map((t) => t.text).join("")
    }
    if ("text" in v) return String(v.text)
    if ("error" in v) return null
  }
  if (typeof value === "string") return value.trim()
  return value
}

function isFormulaWithoutValue(value: unknown): boolean {
  if (value === null || typeof value !== "object" || value instanceof Date) return false
  const v = value as Record<string, unknown>
  return ("formula" in v || "sharedFormula" in v) && (v.result === undefined || v.result === null)
}

function cellText(value: unknown): string {
  const v = cellValue(value)
  return v === null ? "" : String(v).trim()
}
