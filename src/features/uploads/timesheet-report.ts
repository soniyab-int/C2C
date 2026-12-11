import { z } from "zod"
import { amountPaise, toCentiHours, toPaise } from "@/lib/money"
import { choice, date, identifier, optionalDate, optionalText, quantity, text } from "./fields"

export const TIMESHEET_STATUSES = ["MISSING", "PENDING", "REJECTED", "APPROVED", "PARTIAL", "PAID"] as const
export type TimesheetStatus = (typeof TIMESHEET_STATUSES)[number]

/** Column names exactly as they appear in the Magnit timesheet report. */
export const TIMESHEET_COLUMNS = {
  poNumber: "PO Number",
  poRevision: "PO Revision",
  title: "Title",
  rateRegular: "Rate Regular(INR)",
  ratePremium: "Rate Premium(INR)",
  contractorId: "File Id",
  name: "Candidate Name",
  weekEnding: "Week Ending Date",
  status: "Timesheet Status",
  approverName: "Approver Name",
  approverDate: "Approver Date",
  hoursRegular: "Hours Regular",
  hoursPremium: "Hours Premium",
  hoursNonBillable: "Hours Non Billable",
} as const

const C = TIMESHEET_COLUMNS

export const timesheetRowSchema = z.object({
  [C.poNumber]: identifier("PO Number"),
  [C.poRevision]: optionalText(),
  [C.title]: text("Title"),
  [C.rateRegular]: quantity("Regular rate"),
  [C.ratePremium]: quantity("Premium rate"),
  [C.contractorId]: identifier("File Id"),
  [C.name]: text("Candidate name"),
  [C.weekEnding]: date("Week ending date"),
  [C.status]: choice("Timesheet status", TIMESHEET_STATUSES),
  [C.approverName]: optionalText(),
  [C.approverDate]: optionalDate("Approver date"),
  [C.hoursRegular]: quantity("Regular hours"),
  [C.hoursPremium]: quantity("Premium hours"),
  [C.hoursNonBillable]: quantity("Non-billable hours"),
})

export type TimesheetLine = {
  rowNumber: number
  contractorId: string
  name: string
  poNumber: string
  poRevision: string | null
  title: string
  weekEnding: string
  status: TimesheetStatus
  approverName: string | null
  approverDate: string | null
  rateRegularPaise: number
  ratePremiumPaise: number
  hoursRegularCenti: number
  hoursPremiumCenti: number
  hoursNonBillableCenti: number
  /** Regular hours × regular rate + premium hours × premium rate. */
  valuePaise: number
}

export function toTimesheetLine(rowNumber: number, r: z.infer<typeof timesheetRowSchema>): TimesheetLine {
  const rateRegularPaise = toPaise(r[C.rateRegular])
  const ratePremiumPaise = toPaise(r[C.ratePremium])
  const hoursRegularCenti = toCentiHours(r[C.hoursRegular])
  const hoursPremiumCenti = toCentiHours(r[C.hoursPremium])
  return {
    rowNumber,
    contractorId: r[C.contractorId],
    name: r[C.name],
    poNumber: r[C.poNumber],
    poRevision: r[C.poRevision],
    title: r[C.title],
    weekEnding: r[C.weekEnding],
    status: r[C.status],
    approverName: r[C.approverName],
    approverDate: r[C.approverDate],
    rateRegularPaise,
    ratePremiumPaise,
    hoursRegularCenti,
    hoursPremiumCenti,
    hoursNonBillableCenti: toCentiHours(r[C.hoursNonBillable]),
    valuePaise:
      amountPaise(rateRegularPaise, hoursRegularCenti) + amountPaise(ratePremiumPaise, hoursPremiumCenti),
  }
}

/** One timesheet per contractor per week. */
export const timesheetKey = (l: TimesheetLine) => `${l.contractorId}|${l.weekEnding}`
