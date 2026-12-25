import "server-only"
import { createClient } from "@/lib/supabase/server"
import { createServiceClient } from "@/lib/supabase/admin"

export type AdminContext = { userId: string; email: string; role: "owner" | "admin" | "staff"; name: string | null }

export type AdminCheck =
  | { ok: true; admin: AdminContext }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "error" }

/** Server-side authorization: valid Supabase session AND an active row in admin_users. */
export async function getAdmin(): Promise<AdminCheck> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (error || !user) return { ok: false, reason: "unauthenticated" }

    const { data, error: lookupError } = await createServiceClient()
      .from("admin_users")
      .select("role, full_name, email, is_active")
      .eq("user_id", user.id)
      .maybeSingle()

    if (lookupError) return { ok: false, reason: "error" }
    if (!data || !data.is_active) return { ok: false, reason: "forbidden" }

    return {
      ok: true,
      admin: { userId: user.id, email: data.email ?? user.email ?? "", role: data.role, name: data.full_name },
    }
  } catch {
    return { ok: false, reason: "error" }
  }
}
