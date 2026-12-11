/**
 * Money helpers for on-screen previews.
 *
 * Amounts are kept as whole paise (integers) so adding them up never
 * produces floating-point errors like 0.1 + 0.2 = 0.30000000000000004.
 * The official calculations will live in the database; these are only
 * used to show a preview before anything is saved.
 */

/** Rupees (e.g. 1236.05) → whole paise (123605). */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100)
}

/** Hours (e.g. 7.5) → hundredths of an hour (750). */
export function toCentiHours(hours: number): number {
  return Math.round(hours * 100)
}

/** Paise rate × centi-hours → paise amount, rounded to the nearest paisa. */
export function amountPaise(ratePaise: number, centiHours: number): number {
  return Math.round((ratePaise * centiHours) / 100)
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 1227369616 paise → "₹1,22,73,696.16" */
export function formatINR(paise: number): string {
  return inr.format(paise / 100)
}

const hoursFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 })

/** 700800 centi-hours → "7,008" */
export function formatHours(centiHours: number): string {
  return hoursFormat.format(centiHours / 100)
}
