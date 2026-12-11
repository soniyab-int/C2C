import { z } from "zod"
import { amountPaise, toCentiHours, toPaise } from "@/lib/money"
import { choice, date, identifier, optionalText, quantity, text } from "./fields"

export const EARNINGS_CODES = ["REGULAR", "PREMIUM"] as const
export type EarningsCode = (typeof EARNINGS_CODES)[number]

/** Column names exactly as they appear in Ford's invoice report. */
export const INVOICE_COLUMNS = {
  poNumber: "PO Number",
  weekEnding: "Week Ending Date",
  contractorId: "Contractor ID",
  cdsid: "Contractor CDSID",
  name: "Contractor Name",
  earningsCode: "Earnings Code",
  shift: "Shift",
  hours: "Hours",
  rate: "AR Rate(INR)",
  amountBilled: "Amount Billed(INR)",
  title: "Category (Title)",
  manager: "Manager",
} as const

const C = INVOICE_COLUMNS

export const invoiceRowSchema = z.object({
  [C.poNumber]: identifier("PO Number"),
  [C.weekEnding]: date("Week ending date"),
  [C.contractorId]: identifier("Contractor ID"),
  [C.cdsid]: optionalText(),
  [C.name]: text("Contractor name"),
  [C.earningsCode]: choice("Earnings code", EARNINGS_CODES),
  [C.shift]: optionalText(),
  [C.hours]: quantity("Hours"),
  [C.rate]: quantity("AR rate"),
  [C.amountBilled]: quantity("Amount billed"),
  [C.title]: optionalText(),
  [C.manager]: optionalText(),
})

export type InvoiceLine = {
  rowNumber: number
  contractorId: string
  cdsid: string | null
  name: string
  poNumber: string
  weekEnding: string
  earningsCode: EarningsCode
  shift: string | null
  title: string | null
  manager: string | null
  hoursCenti: number
  ratePaise: number
  /** The amount as written in the report. */
  amountBilledPaise: number
  /** Hours × rate, worked out by the app to double-check the report. */
  expectedAmountPaise: number
}

export function toInvoiceLine(rowNumber: number, r: z.infer<typeof invoiceRowSchema>): InvoiceLine {
  const hoursCenti = toCentiHours(r[C.hours])
  const ratePaise = toPaise(r[C.rate])
  return {
    rowNumber,
    contractorId: r[C.contractorId],
    cdsid: r[C.cdsid],
    name: r[C.name],
    poNumber: r[C.poNumber],
    weekEnding: r[C.weekEnding],
    earningsCode: r[C.earningsCode],
    shift: r[C.shift],
    title: r[C.title],
    manager: r[C.manager],
    hoursCenti,
    ratePaise,
    amountBilledPaise: toPaise(r[C.amountBilled]),
    expectedAmountPaise: amountPaise(ratePaise, hoursCenti),
  }
}

/** The same contractor, week and earnings code should normally appear once. */
export const invoiceKey = (l: InvoiceLine) => `${l.contractorId}|${l.weekEnding}|${l.earningsCode}`
