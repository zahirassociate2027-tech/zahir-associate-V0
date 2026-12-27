import { NextResponse } from "next/server"
import { getAdmin } from "@/lib/admin/auth"
import { listAdminCareerData } from "@/lib/careers/repository"
import { PRIVATE_CAREER_HEADERS } from "@/lib/careers/security"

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

export async function GET() {
  const auth = await getAdmin()
  if (!auth.ok) return denied(auth.reason)

  try {
    const data = await listAdminCareerData()
    // Never return raw storage bucket paths to the browser — CVs are accessed only via 60s signed URLs.
    const talent = data.talent.map(({ cvStoragePath: _path, ...safe }) => ({
      ...safe,
      hasCv: Boolean(_path && !safe.cvDeletedAt),
    }))

    return NextResponse.json(
      {
        ok: true,
        admin: { email: auth.admin.email, role: auth.admin.role },
        mode: data.mode,
        retentionDays: data.retentionDays,
        talent,
        requirements: data.requirements,
        assignments: data.assignments,
        history: data.history,
      },
      { headers: PRIVATE_CAREER_HEADERS },
    )
  } catch {
    return NextResponse.json(
      { ok: false, error: "db_error" },
      { status: 503, headers: PRIVATE_CAREER_HEADERS },
    )
  }
}
