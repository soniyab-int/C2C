import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react"
import { formatDate, formatMonth } from "@/lib/dates"
import { formatHours, formatINR } from "@/lib/money"
import type { ParseResult, TimesheetResult } from "../parse-report"
import type { TimesheetStatus } from "../timesheet-report"
import { RowIssues } from "./RowIssues"
import { Stat } from "./Stat"

const STATUS_LABEL: Record<TimesheetStatus, string> = {
  APPROVED: "Approved",
  PARTIAL: "Partial",
  PENDING: "Pending approval",
  MISSING: "Missing",
  REJECTED: "Rejected",
  PAID: "Paid",
}

export function ResultSummary({ result }: { result: ParseResult }) {
  const readCount = result.lines.length
  const mainMonth = result.months[0]
  const allRead = readCount === result.totalRows
  const StatusIcon = allRead ? CircleCheckIcon : TriangleAlertIcon

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <StatusIcon
          className={allRead ? "mt-0.5 size-5 shrink-0 text-emerald-600" : "mt-0.5 size-5 shrink-0 text-amber-500"}
          strokeWidth={1.75}
        />
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-foreground">
            {readCount} of {result.totalRows} rows read
            {mainMonth ? <> · {formatMonth(mainMonth.yearMonth)}</> : null}
          </p>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
            {result.fileName} · sheet “{result.sheetName}”
          </p>
        </div>
      </div>

      {result.formulasWithoutValue > 0 ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          {result.formulasWithoutValue} cells in this file are formulas with no saved value, so they can't be
          read. Open the file in Excel, press Save, and upload it again.
        </p>
      ) : null}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
        <Stat label="Contractors" value={String(result.contractorCount)} />
        <Stat
          label="Weeks"
          value={String(result.weeks.length)}
          hint={
            result.weeks.length > 0
              ? `${formatDate(result.weeks[0])} – ${formatDate(result.weeks[result.weeks.length - 1])}`
              : undefined
          }
        />
        <Stat label="Hours" value={formatHours(result.totals.hoursCenti)} />
        {result.kind === "timesheet" ? (
          <Stat label="Value at bid rate" value={formatINR(result.totals.valuePaise)} hint="All statuses" />
        ) : (
          <Stat label="Amount billed" value={formatINR(result.totals.amountBilledPaise)} />
        )}
      </dl>

      {result.kind === "timesheet" ? <StatusTable result={result} /> : null}

      {result.problems.length === 0 && result.reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">Every row was read without any problems.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <RowIssues title="Rows that couldn't be read" tone="problem" issues={result.problems} />
          <RowIssues title="Rows to double-check" tone="review" issues={result.reviews} />
        </div>
      )}
    </div>
  )
}

function StatusTable({ result }: { result: TimesheetResult }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border/80 text-left text-[13px] text-muted-foreground">
          <th className="py-2 font-normal">Status</th>
          <th className="py-2 text-right font-normal">Lines</th>
          <th className="hidden py-2 text-right font-normal sm:table-cell">Hours</th>
          <th className="py-2 text-right font-normal">Value</th>
        </tr>
      </thead>
      <tbody>
        {result.byStatus.map((s) => (
          <tr key={s.status} className="border-b border-border/50 last:border-b-0">
            <td className="py-2.5 text-foreground">{STATUS_LABEL[s.status]}</td>
            <td className="py-2.5 text-right tabular-nums">{s.lines}</td>
            <td className="hidden py-2.5 text-right tabular-nums sm:table-cell">{formatHours(s.hoursCenti)}</td>
            <td className="py-2.5 text-right tabular-nums">{formatINR(s.valuePaise)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
