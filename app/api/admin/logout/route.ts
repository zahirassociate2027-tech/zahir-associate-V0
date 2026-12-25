import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST() {
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await createClient()
      await supabase.auth.signOut({ scope: "local" })
    }
  } catch {
    // Proceed to explicitly clear any Supabase auth cookies below.
  }

  const response = NextResponse.json({ ok: true })
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate")

  const cookieStore = await cookies()
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")) {
      response.cookies.set(cookie.name, "", {
        path: "/",
        maxAge: 0,
      })
    }
  }

  return response
}
