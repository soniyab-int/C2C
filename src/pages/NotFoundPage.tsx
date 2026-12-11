import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"

export function NotFoundPage() {
  return (
    <>
      <PageHeader
        title="Page not found"
        description="The page you're looking for doesn't exist or has moved."
      />
      <Button asChild variant="outline" size="lg" className="rounded-full px-5">
        <Link to="/">Back to Overview</Link>
      </Button>
    </>
  )
}
