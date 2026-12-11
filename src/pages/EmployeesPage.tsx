import { UsersIcon } from "lucide-react"
import { PageHeader } from "@/components/layout/PageHeader"
import { EmptyState } from "@/components/layout/EmptyState"
import { GoToUploads } from "@/components/layout/GoToUploads"

export function EmployeesPage() {
  return (
    <>
      <PageHeader
        title="Employees"
        description="Each contractor's weeks, hours, rate, invoices and payments in one place."
      />
      <EmptyState
        icon={UsersIcon}
        title="No employees yet"
        description="Employees are added automatically from the timesheet report when you upload it."
        action={<GoToUploads />}
      />
    </>
  )
}
