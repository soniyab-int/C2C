import { ReceiptTextIcon } from "lucide-react"
import { PageHeader } from "@/components/layout/PageHeader"
import { EmptyState } from "@/components/layout/EmptyState"
import { GoToUploads } from "@/components/layout/GoToUploads"

export function InvoicesPage() {
  return (
    <>
      <PageHeader
        title="Invoices"
        description="Every invoice, its lines, what has been paid and what is still outstanding."
      />
      <EmptyState
        icon={ReceiptTextIcon}
        title="No invoices yet"
        description="Invoices appear here when you upload Ford's invoice report for a month."
        action={<GoToUploads />}
      />
    </>
  )
}
