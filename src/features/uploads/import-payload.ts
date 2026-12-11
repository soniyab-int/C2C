import type { InvoiceLine } from "./invoice-report"
import type { ParseResult } from "./parse-report"
import type { TimesheetLine } from "./timesheet-report"

/**
 * Turns parsed lines into the rows sent to the database's import_report
 * function. Money and hours are sent as exact decimal text ("1236.05"),
 * never as floating-point numbers, so nothing is lost on the way.
 */

const paiseToText = (paise: number) => (paise / 100).toFixed(2)
const centiToText = (centi: number) => (centi / 100).toFixed(2)

function timesheetRow(l: TimesheetLine) {
  return {
    sourceRow: l.rowNumber,
    contractorId: l.contractorId,
    name: l.name,
    poNumber: l.poNumber,
    poRevision: l.poRevision,
    title: l.title,
    weekEnding: l.weekEnding,
    status: l.status,
    approverName: l.approverName,
    approverDate: l.approverDate,
    rateRegular: paiseToText(l.rateRegularPaise),
    ratePremium: paiseToText(l.ratePremiumPaise),
    hoursRegular: centiToText(l.hoursRegularCenti),
    hoursPremium: centiToText(l.hoursPremiumCenti),
    hoursNonBillable: centiToText(l.hoursNonBillableCenti),
  }
}

function invoiceRow(l: InvoiceLine) {
  return {
    sourceRow: l.rowNumber,
    contractorId: l.contractorId,
    name: l.name,
    cdsid: l.cdsid,
    poNumber: l.poNumber,
    weekEnding: l.weekEnding,
    earningsCode: l.earningsCode,
    shift: l.shift,
    title: l.title,
    manager: l.manager,
    hours: centiToText(l.hoursCenti),
    rate: paiseToText(l.ratePaise),
    amountBilled: paiseToText(l.amountBilledPaise),
  }
}

export function toImportRows(result: ParseResult) {
  return result.kind === "timesheet" ? result.lines.map(timesheetRow) : result.lines.map(invoiceRow)
}
