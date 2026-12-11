const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/**
 * Turns an Excel date into an ISO date string ("2026-11-01").
 * Accepts a real date cell, or text like "01-Nov-2026" or "2026-11-01".
 * Returns null when the value can't be read as a date.
 */
export function toIsoDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // Excel dates have no time zone; ExcelJS gives them as UTC midnight.
    const y = value.getUTCFullYear()
    const m = String(value.getUTCMonth() + 1).padStart(2, "0")
    const d = String(value.getUTCDate()).padStart(2, "0")
    return `${y}-${m}-${d}`
  }
  if (typeof value !== "string") return null
  const text = value.trim()

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (iso) return isRealDate(+iso[1], +iso[2], +iso[3]) ? text : null

  const dmy = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(text)
  if (dmy) {
    const month = MONTHS.findIndex((m) => m.toLowerCase() === dmy[2].toLowerCase()) + 1
    const day = Number(dmy[1])
    const year = Number(dmy[3])
    if (month === 0 || !isRealDate(year, month, day)) return null
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
  }
  return null
}

function isRealDate(year: number, month: number, day: number): boolean {
  const d = new Date(Date.UTC(year, month - 1, day))
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
}

/** "2026-11-01" → "1 Nov 2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "2026-11" → "November 2026" */
export function formatMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}
