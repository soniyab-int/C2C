import { PageHeader } from "@/components/layout/PageHeader"
import { UploadPanel } from "@/features/uploads/components/UploadPanel"

export function UploadsPage() {
  return (
    <>
      <PageHeader
        title="Uploads"
        description="Add each month's timesheet and invoice reports. The app checks every row before anything is saved."
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <UploadPanel
          kind="timesheet"
          title="Timesheet report"
          description="The Magnit report with every contractor's weekly hours and approval status."
        />
        <UploadPanel
          kind="invoice"
          title="Invoice report"
          description="Ford's invoice for the month, with one line per contractor, week and type of hours."
        />
      </div>
    </>
  )
}
