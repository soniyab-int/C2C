import { Link } from "react-router"
import { Button } from "@/components/ui/button"

/** The one action every empty page offers: go and upload the month's reports. */
export function GoToUploads() {
  return (
    <Button asChild size="lg" className="rounded-full px-5">
      <Link to="/uploads">Go to Uploads</Link>
    </Button>
  )
}
