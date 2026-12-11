import { Outlet } from "react-router"
import { TopNav } from "@/components/layout/TopNav"

export function AppLayout() {
  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <main className="mx-auto max-w-6xl px-6 pt-12 pb-20 sm:pt-16">
        <Outlet />
      </main>
    </div>
  )
}
