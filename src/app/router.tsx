import { createBrowserRouter } from "react-router"
import { AppLayout } from "@/app/AppLayout"
import { OverviewPage } from "@/pages/OverviewPage"
import { ExceptionsPage } from "@/pages/ExceptionsPage"
import { EmployeesPage } from "@/pages/EmployeesPage"
import { InvoicesPage } from "@/pages/InvoicesPage"
import { UploadsPage } from "@/pages/UploadsPage"
import { NotFoundPage } from "@/pages/NotFoundPage"

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <OverviewPage /> },
      { path: "/exceptions", element: <ExceptionsPage /> },
      { path: "/employees", element: <EmployeesPage /> },
      { path: "/invoices", element: <InvoicesPage /> },
      { path: "/uploads", element: <UploadsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
])
