import { NextResponse } from "next/server"
import { getAdmin } from "@/lib/admin/auth"
import { adminRequirementPatchSchema } from "@/lib/careers/mock-data"
import { deleteRequirementRecord, updateRequirementRecord } from "@/lib/careers/repository"
import { PRIVATE_CAREER_HEADERS, verifyOrigin } from "@/lib/careers/security"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function denied(reason: "unauthenticated" | "forbidden" | "error") {
  return NextResponse.json(
    { ok: false, error: reason },
    {
      status: reason === "unauthenticated" ? 401 : reason === "forbidden" ? 403 : 500,
      headers: PRIVATE_CAREER_HEADERS,
    },
  )
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)
  if (!verifyOrigin(request)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403, headers: PRIVATE_CAREER_HEADERS })
  }

  const { id } = await params
  if (!id || id.length > 80) {
    return NextResponse.json({ ok: false, error: "invalid_id" }, { status: 400, headers: PRIVATE_CAREER_HEADERS })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: PRIVATE_CAREER_HEADERS })
  }

  const parsed = adminRequirementPatchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "validation" }, { status: 422, headers: PRIVATE_CAREER_HEADERS })
  }

  const res = await updateRequirementRecord(id, parsed.data, auth.admin)
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.code },
      { status: res.code === "not_found" ? 404 : 503, headers: PRIVATE_CAREER_HEADERS },
    )
  }

  return NextResponse.json({ ok: true, record: res.record }, { headers: PRIVATE_CAREER_HEADERS })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)
  if (!verifyOrigin(request)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403, headers: PRIVATE_CAREER_HEADERS })
  }

  const { id } = await params
  if (!id || id.length > 80) {
    return NextResponse.json({ ok: false, error: "invalid_id" }, { status: 400, headers: PRIVATE_CAREER_HEADERS })
  }

  const res = await deleteRequirementRecord(id, auth.admin)
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.code },
      { status: res.code === "not_found" ? 404 : 503, headers: PRIVATE_CAREER_HEADERS },
    )
  }

  return NextResponse.json({ ok: true }, { headers: PRIVATE_CAREER_HEADERS })
}
