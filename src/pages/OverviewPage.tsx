import { LayoutDashboardIcon } from "lucide-react"
import { PageHeader } from "@/components/layout/PageHeader"
import { EmptyState } from "@/components/layout/EmptyState"
import { GoToUploads } from "@/components/layout/GoToUploads"

export function OverviewPage() {
  return (
    <>
      <PageHeader
        title="Overview"
        description="What needs attention this month, and how much money it is worth."
      />
      <EmptyState
        icon={LayoutDashboardIcon}
        title="No reports uploaded yet"
        description="Upload a month's timesheet and invoice reports. The app checks every contractor's week and shows only what doesn't match."
        action={<GoToUploads />}
      />
    </>
  )
}
