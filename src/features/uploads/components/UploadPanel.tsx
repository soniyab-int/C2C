import { useId, useRef, useState, type DragEvent } from "react"
import { FileSpreadsheetIcon, LoaderCircleIcon, TriangleAlertIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { parseReport, type ParseResult, type ReportKind } from "../parse-report"
import { WorkbookError } from "../read-workbook"
import { ResultSummary } from "./ResultSummary"

type State =
  | { step: "idle" }
  | { step: "reading"; fileName: string }
  | { step: "error"; message: string }
  | { step: "done"; result: ParseResult }

type UploadPanelProps = {
  kind: ReportKind
  title: string
  description: string
}

export function UploadPanel({ kind, title, description }: UploadPanelProps) {
  const [state, setState] = useState<State>({ step: "idle" })
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()

  async function handleFile(file: File | undefined) {
    if (!file) return
    setState({ step: "reading", fileName: file.name })
    try {
      const result = await parseReport(kind, file)
      setState({ step: "done", result })
    } catch (err) {
      const message =
        err instanceof WorkbookError ? err.message : "Something went wrong while reading this file. Please try again."
      if (!(err instanceof WorkbookError)) console.error(err)
      setState({ step: "error", message })
    } finally {
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void handleFile(e.dataTransfer.files[0])
  }

  const chooseButton = (label: string, variant: "default" | "outline") => (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className="rounded-full px-5"
      onClick={() => inputRef.current?.click()}
    >
      {label}
    </Button>
  )

  return (
    <section className="flex flex-col rounded-2xl border border-border/80 bg-card p-6 sm:p-8">
      <header className="mb-6">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{description}</p>
      </header>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {state.step === "done" ? (
        <>
          <ResultSummary result={state.result} />
          <div className="mt-8 flex items-center justify-between gap-4 border-t border-border/80 pt-5">
            <p className="text-[13px] text-muted-foreground">Preview only. Not saved yet.</p>
            {chooseButton("Choose another file", "outline")}
          </div>
        </>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors",
            dragging ? "border-foreground/40 bg-secondary" : "border-border"
          )}
        >
          {state.step === "reading" ? (
            <>
              <LoaderCircleIcon className="size-6 animate-spin text-muted-foreground" strokeWidth={1.75} />
              <p className="mt-4 text-[15px] font-medium text-foreground">Reading {state.fileName}…</p>
              <p className="mt-1 text-[13px] text-muted-foreground">Checking every row. This takes a few seconds.</p>
            </>
          ) : (
            <>
              {state.step === "error" ? (
                <>
                  <TriangleAlertIcon className="size-6 text-destructive" strokeWidth={1.75} />
                  <p className="mt-4 max-w-sm text-[15px] text-foreground" role="alert">
                    {state.message}
                  </p>
                </>
              ) : (
                <>
                  <FileSpreadsheetIcon className="size-6 text-muted-foreground" strokeWidth={1.5} />
                  <p className="mt-4 text-[15px] font-medium text-foreground">Drop the Excel file here</p>
                  <p className="mt-1 text-[13px] text-muted-foreground">or choose it from your computer (.xlsx, up to 10 MB)</p>
                </>
              )}
              <div className="mt-6">
                {chooseButton(state.step === "error" ? "Try another file" : "Choose file", "default")}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}
