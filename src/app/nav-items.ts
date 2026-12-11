export type NavItem = {
  to: string
  label: string
}

/** The main menu, in the order it appears in the top bar. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Overview" },
  { to: "/exceptions", label: "Exceptions" },
  { to: "/employees", label: "Employees" },
  { to: "/invoices", label: "Invoices" },
  { to: "/uploads", label: "Uploads" },
]
