import { NextResponse } from "next/server"
import { z } from "zod"
import { getAdmin } from "@/lib/admin/auth"
import { createServiceClient } from "@/lib/supabase/admin"
import { adminUpdateSchema } from "@/lib/consultation/schema"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const idSchema = z.string().uuid()

function denied(reason: "unauthenticated" | "forbidden" | "error") {
  return NextResponse.json({ error: reason }, { status: reason === "unauthenticated" ? 401 : reason === "forbidden" ? 403 : 500 })
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)
  const { id: rawId } = await params
  const id = idSchema.safeParse(rawId)
  if (!id.success) return NextResponse.json({ error: "invalid_id" }, { status: 400 })

  try {
    const db = createServiceClient()
    const [{ data, error }, { data: history }] = await Promise.all([
      db
        .from("consultation_requests")
        .select(
          "id, request_ref, full_name, company_name, mobile_number, email, service, consultation_method, preferred_date, preferred_time, requirements, privacy_consent, status, source, assigned_staff, internal_remarks, created_at, updated_at",
        )
        .eq("id", id.data)
        .maybeSingle(),
      db
        .from("consultation_status_history")
        .select("id, from_status, to_status, changed_by_email, created_at")
        .eq("request_id", id.data)
        .order("created_at", { ascending: false }),
    ])
    if (error) throw error
    if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 })
    return NextResponse.json({ request: data, history: history ?? [] })
  } catch (err) {
    console.error("[admin/consultations] detail failed:", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "db_error" }, { status: 503 })
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)

  const origin = request.headers.get("origin")
  const host = request.headers.get("host")
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: "forbidden" }, { status: 403 })

  const { id: rawId } = await params
  const id = idSchema.safeParse(rawId)
  if (!id.success) return NextResponse.json({ error: "invalid_id" }, { status: 400 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }
  const parsed = adminUpdateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "validation" }, { status: 422 })

  try {
    const { data, error } = await createServiceClient().rpc("admin_update_consultation", {
      p_id: id.data,
      p_status: parsed.data.status ?? null,
      p_assigned_staff: parsed.data.assignedStaff,
      p_internal_remarks: parsed.data.internalRemarks,
      p_actor: auth.admin.userId,
      p_actor_email: auth.admin.email,
    })
    if (error) {
      if (error.code === "42501") return NextResponse.json({ error: "forbidden" }, { status: 403 })
      if (error.code === "P0002") return NextResponse.json({ error: "not_found" }, { status: 404 })
      throw error
    }
    return NextResponse.json({ ok: true, request: data })
  } catch (err) {
    console.error("[admin/consultations] update failed:", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "db_error" }, { status: 503 })
  }
}
