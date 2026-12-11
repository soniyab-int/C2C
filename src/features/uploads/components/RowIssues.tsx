import { ChevronRightIcon } from "lucide-react"
import type { RowProblem, RowReview } from "../parse-report"

const SHOW_AT_MOST = 50

type RowIssuesProps = {
  title: string
  tone: "problem" | "review"
  issues: (RowProblem | RowReview)[]
}

/** A folded list of rows that need attention, with their Excel row numbers. */
export function RowIssues({ title, tone, issues }: RowIssuesProps) {
  if (issues.length === 0) return null
  const shown = issues.slice(0, SHOW_AT_MOST)

  return (
    <details className="group rounded-xl border border-border/80">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium select-none [&::-webkit-details-marker]:hidden">
        <span
          className={
            tone === "problem" ? "size-2 rounded-full bg-destructive" : "size-2 rounded-full bg-amber-500"
          }
          aria-hidden="true"
        />
        <span className="text-foreground">{title}</span>
        <span className="text-muted-foreground tabular-nums">{issues.length}</span>
        <ChevronRightIcon className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-90" />
      </summary>
      <ul className="max-h-72 overflow-y-auto border-t border-border/80 text-sm">
        {shown.map((issue, i) => (
          <li key={`${issue.rowNumber}-${i}`} className="flex gap-4 border-b border-border/50 px-4 py-2.5 last:border-b-0">
            <span className="w-16 shrink-0 text-muted-foreground tabular-nums">Row {issue.rowNumber}</span>
            <span className="text-foreground">
              {"messages" in issue ? issue.messages.join(" · ") : issue.message}
            </span>
          </li>
        ))}
        {issues.length > SHOW_AT_MOST ? (
          <li className="px-4 py-2.5 text-muted-foreground">and {issues.length - SHOW_AT_MOST} more</li>
        ) : null}
      </ul>
    </details>
  )
}
