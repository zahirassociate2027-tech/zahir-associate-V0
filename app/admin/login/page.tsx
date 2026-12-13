"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"

export default function AdminLoginPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const form = new FormData(event.currentTarget)
      const { error: signInError } = await createClient().auth.signInWithPassword({
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      })
      if (signInError) {
        setError("Sign in failed. Check your credentials, or confirm your email if you have not yet.")
        return
      }
      router.replace("/admin")
      router.refresh()
    } catch {
      setError("Authentication service is not configured yet.")
    } finally {
      setBusy(false)
    }
  }

  const field =
    "w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-400/30"

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900/70 p-6 text-white">
        <h1 className="text-xl font-semibold">Staff sign in</h1>
        <p className="mb-5 mt-1 text-sm text-white/60">Zahir &amp; Associate consultation requests</p>
        <label htmlFor="email" className="mb-1.5 block text-sm">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={`${field} mb-4`} />
        <label htmlFor="password" className="mb-1.5 block text-sm">Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={`${field} mb-4`} />
        {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-full bg-teal-600 py-2.5 text-sm font-semibold hover:bg-teal-500 disabled:opacity-60">
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  )
}
