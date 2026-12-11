import type { z } from "zod"
import { formatINR } from "@/lib/money"
import { readWorkbook, type SheetRows } from "./read-workbook"
import {
  TIMESHEET_COLUMNS,
  TIMESHEET_STATUSES,
  timesheetKey,
  timesheetRowSchema,
  toTimesheetLine,
  type TimesheetLine,
  type TimesheetStatus,
} from "./timesheet-report"
import { INVOICE_COLUMNS, invoiceKey, invoiceRowSchema, toInvoiceLine, type InvoiceLine } from "./invoice-report"

export type ReportKind = "timesheet" | "invoice"

/** A row that couldn't be read. It will not be imported. */
export type RowProblem = { rowNumber: number; messages: string[] }

/** A row that was read fine but looks unusual and should be checked by a person. */
export type RowReview = { rowNumber: number; message: string }

type Common = {
  fileName: string
  sheetName: string
  totalRows: number
  /** Formula cells with no saved value; the file should be opened and saved in Excel. */
  formulasWithoutValue: number
  problems: RowProblem[]
  reviews: RowReview[]
  contractorCount: number
  weeks: string[]
  /** "2026-11" → number of rows in that month, most rows first. */
  months: { yearMonth: string; rows: number }[]
}

export type TimesheetResult = Common & {
  kind: "timesheet"
  lines: TimesheetLine[]
  totals: { hoursCenti: number; valuePaise: number }
  byStatus: { status: TimesheetStatus; lines: number; hoursCenti: number; valuePaise: number }[]
}

export type InvoiceResult = Common & {
  kind: "invoice"
  lines: InvoiceLine[]
  totals: { hoursCenti: number; amountBilledPaise: number; expectedAmountPaise: number }
}

export type ParseResult = TimesheetResult | InvoiceResult

function validate<S extends z.ZodType, L>(
  sheet: SheetRows,
  schema: S,
  toLine: (rowNumber: number, row: z.infer<S>) => L
) {
  const lines: L[] = []
  const problems: RowProblem[] = []
  for (const { rowNumber, values } of sheet.rows) {
    const result = schema.safeParse(values)
    if (result.success) lines.push(toLine(rowNumber, result.data))
    else problems.push({ rowNumber, messages: [...new Set(result.error.issues.map((i) => i.message))] })
  }
  return { lines, problems }
}

function findDuplicates<L extends { rowNumber: number }>(lines: L[], key: (l: L) => string, what: string) {
  const firstSeen = new Map<string, number>()
  const reviews: RowReview[] = []
  for (const l of lines) {
    const k = key(l)
    const first = firstSeen.get(k)
    if (first === undefined) firstSeen.set(k, l.rowNumber)
    else reviews.push({ rowNumber: l.rowNumber, message: `Same ${what} as row ${first}` })
  }
  return reviews
}

function describePeriod(lines: { contractorId: string; weekEnding: string }[]) {
  const weeks = [...new Set(lines.map((l) => l.weekEnding))].sort()
  const monthCounts = new Map<string, number>()
  for (const l of lines) {
    const ym = l.weekEnding.slice(0, 7)
    monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1)
  }
  return {
    contractorCount: new Set(lines.map((l) => l.contractorId)).size,
    weeks,
    months: [...monthCounts.entries()]
      .map(([yearMonth, rows]) => ({ yearMonth, rows }))
      .sort((a, b) => b.rows - a.rows),
  }
}

export async function parseTimesheetReport(file: File): Promise<TimesheetResult> {
  const sheet = await readWorkbook(file, Object.values(TIMESHEET_COLUMNS))
  const { lines, problems } = validate(sheet, timesheetRowSchema, toTimesheetLine)
  const reviews = findDuplicates(lines, timesheetKey, "contractor and week")

  const byStatus = TIMESHEET_STATUSES.map((status) => {
    const ofStatus = lines.filter((l) => l.status === status)
    return {
      status,
      lines: ofStatus.length,
      hoursCenti: ofStatus.reduce((s, l) => s + l.hoursRegularCenti + l.hoursPremiumCenti, 0),
      valuePaise: ofStatus.reduce((s, l) => s + l.valuePaise, 0),
    }
  }).filter((s) => s.lines > 0)

  return {
    kind: "timesheet",
    fileName: file.name,
    sheetName: sheet.sheetName,
    totalRows: sheet.rows.length,
    formulasWithoutValue: sheet.formulasWithoutValue,
    lines,
    problems,
    reviews: reviews.sort((a, b) => a.rowNumber - b.rowNumber),
    ...describePeriod(lines),
    totals: {
      hoursCenti: lines.reduce((s, l) => s + l.hoursRegularCenti + l.hoursPremiumCenti, 0),
      valuePaise: lines.reduce((s, l) => s + l.valuePaise, 0),
    },
    byStatus,
  }
}

export async function parseInvoiceReport(file: File): Promise<InvoiceResult> {
  const sheet = await readWorkbook(file, Object.values(INVOICE_COLUMNS))
  const { lines, problems } = validate(sheet, invoiceRowSchema, toInvoiceLine)
  const reviews = findDuplicates(lines, invoiceKey, "contractor, week and earnings code")

  for (const l of lines) {
    if (l.amountBilledPaise !== l.expectedAmountPaise) {
      reviews.push({
        rowNumber: l.rowNumber,
        message: `Amount billed ${formatINR(l.amountBilledPaise)} doesn't equal hours × rate (${formatINR(l.expectedAmountPaise)})`,
      })
    }
  }

  return {
    kind: "invoice",
    fileName: file.name,
    sheetName: sheet.sheetName,
    totalRows: sheet.rows.length,
    formulasWithoutValue: sheet.formulasWithoutValue,
    lines,
    problems,
    reviews: reviews.sort((a, b) => a.rowNumber - b.rowNumber),
    ...describePeriod(lines),
    totals: {
      hoursCenti: lines.reduce((s, l) => s + l.hoursCenti, 0),
      amountBilledPaise: lines.reduce((s, l) => s + l.amountBilledPaise, 0),
      expectedAmountPaise: lines.reduce((s, l) => s + l.expectedAmountPaise, 0),
    },
  }
}

export function parseReport(kind: ReportKind, file: File): Promise<ParseResult> {
  return kind === "timesheet" ? parseTimesheetReport(file) : parseInvoiceReport(file)
}
