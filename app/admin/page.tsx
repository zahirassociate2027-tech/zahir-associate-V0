import { redirect } from "next/navigation"
import { getAdmin } from "@/lib/admin/auth"
import { AdminDashboard } from "@/components/admin/admin-dashboard"

export const dynamic = "force-dynamic"
export const metadata = { title: "Consultation Requests | Zahir & Associate", robots: { index: false, follow: false } }

export default async function AdminPage() {
  const auth = await getAdmin()
  if (!auth.ok && auth.reason === "unauthenticated") redirect("/admin/login")
  if (!auth.ok) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-center text-white">
        <p className="max-w-sm text-sm text-white/75">
          {auth.reason === "forbidden"
            ? "Your account is not authorised to view consultation requests."
            : "Something went wrong while checking access. Please try again."}
        </p>
      </main>
    )
  }
  return (
    <AdminDashboard
      adminEmail={auth.admin.email}
      adminName={auth.admin.name}
      adminRole={auth.admin.role}
    />
  )
}
