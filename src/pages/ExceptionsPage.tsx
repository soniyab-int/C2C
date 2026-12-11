import { CircleAlertIcon } from "lucide-react"
import { PageHeader } from "@/components/layout/PageHeader"
import { EmptyState } from "@/components/layout/EmptyState"
import { GoToUploads } from "@/components/layout/GoToUploads"

export function ExceptionsPage() {
  return (
    <>
      <PageHeader
        title="Exceptions"
        description="Every line that doesn't match, with the amount at stake and what to do next."
      />
      <EmptyState
        icon={CircleAlertIcon}
        title="Nothing to check yet"
        description="Exceptions appear here after a month's reports are uploaded and checked. Open items stay here, month to month, until they're resolved."
        action={<GoToUploads />}
      />
    </>
  )
}
