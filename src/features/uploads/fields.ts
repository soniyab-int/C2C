import { z } from "zod"
import { toIsoDate } from "@/lib/dates"

/**
 * Reusable checks for one Excel cell. Each one turns the raw cell into a
 * clean value, or fails with a message a non-technical person can act on.
 */

const isBlank = (v: unknown) => v === null || v === undefined || (typeof v === "string" && v.trim() === "")

export const text = (label: string) =>
  z.preprocess(
    (v) => (isBlank(v) ? undefined : String(v).trim().replace(/\s+/g, " ")),
    z.string({ error: `${label} is empty` })
  )

export const optionalText = () =>
  z.preprocess((v) => (isBlank(v) ? null : String(v).trim()), z.string().nullable())

/** IDs such as 549761 or "SP-82167". Numbers are turned into text without decimals. */
export const identifier = (label: string) =>
  z.preprocess(
    (v) => {
      if (isBlank(v)) return undefined
      if (typeof v === "number") return Number.isInteger(v) ? String(v) : "INVALID"
      return String(v).trim()
    },
    z
      .string({ error: `${label} is missing` })
      .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/, `${label} looks wrong`)
  )

/** Hours, rates and amounts: a number that is zero or more. */
export const quantity = (label: string) =>
  z.preprocess(
    (v) => {
      if (isBlank(v)) return undefined
      if (typeof v === "string") return Number(v.replace(/[,₹\s]/g, ""))
      return v
    },
    z
      .number({ error: `${label} is missing or isn't a number` })
      .finite(`${label} isn't a number`)
      .nonnegative(`${label} can't be negative`)
  )

export const date = (label: string) =>
  z.preprocess(
    (v) => (isBlank(v) ? undefined : (toIsoDate(v) ?? "INVALID")),
    z
      .string({ error: `${label} is missing` })
      .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} isn't a valid date`)
  )

export const optionalDate = (label: string) =>
  z.preprocess(
    (v) => (isBlank(v) ? null : (toIsoDate(v) ?? "INVALID")),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `${label} isn't a valid date`).nullable()
  )

export const choice = <T extends string>(label: string, options: readonly [T, ...T[]]) =>
  z.preprocess(
    (v) => (isBlank(v) ? undefined : String(v).trim().toUpperCase()),
    z.enum(options, { error: `${label} must be one of: ${options.join(", ")}` })
  )
