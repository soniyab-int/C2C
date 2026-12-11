import { UploadIcon } from "lucide-react"
import { PageHeader } from "@/components/layout/PageHeader"
import { EmptyState } from "@/components/layout/EmptyState"

export function UploadsPage() {
  return (
    <>
      <PageHeader
        title="Uploads"
        description="Add each month's timesheet and invoice reports. Every file is kept, so past months can always be checked again."
      />
      <EmptyState
        icon={UploadIcon}
        title="Uploading is being built"
        description="This is where you'll drop in the Excel reports from Magnit. It arrives in the next step, together with the database."
      />
    </>
  )
}
