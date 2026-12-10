import { NextResponse } from "next/server"
import { getAdmin } from "@/lib/admin/auth"
import { createServiceClient } from "@/lib/supabase/admin"
import { CONSULTATION_STATUSES } from "@/lib/consultation/schema"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const LIST_COLUMNS =
  "id, request_ref, full_name, company_name, mobile_number, service, preferred_date, status, assigned_staff, created_at"

export async function GET(request: Request) {
  const auth = await getAdmin()
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: auth.reason === "unauthenticated" ? 401 : auth.reason === "forbidden" ? 403 : 500 })
  }

  const url = new URL(request.url)
  const status = url.searchParams.get("status")
  const service = url.searchParams.get("service")
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80).replace(/[%,()*]/g, " ")

  try {
    const db = createServiceClient()
    let query = db.from("consultation_requests").select(LIST_COLUMNS).order("created_at", { ascending: false }).limit(500)
    if (status && (CONSULTATION_STATUSES as readonly string[]).includes(status)) query = query.eq("status", status)
    if (service) query = query.eq("service", service)
    if (q) {
      query = query.or(`full_name.ilike.%${q}%,company_name.ilike.%${q}%,mobile_number.ilike.%${q}%,request_ref.ilike.%${q}%`)
    }

    const [{ data, error }, ...counts] = await Promise.all([
      query,
      ...CONSULTATION_STATUSES.map((s) =>
        db.from("consultation_requests").select("id", { count: "exact", head: true }).eq("status", s),
      ),
    ])
    if (error) throw error

    const summary = Object.fromEntries(CONSULTATION_STATUSES.map((s, i) => [s, counts[i].count ?? 0]))
    return NextResponse.json({ requests: data ?? [], summary, admin: { email: auth.admin.email, role: auth.admin.role } })
  } catch (err) {
    console.error("[admin/consultations] list failed:", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "db_error" }, { status: 503 })
  }
}
