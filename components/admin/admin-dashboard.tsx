"use client"

import { useState } from "react"
import useSWR, { mutate as globalMutate } from "swr"
import { CONSULTATION_SERVICES, CONSULTATION_STATUSES } from "@/lib/consultation/schema"

type Row = {
  id: string
  request_ref: string
  full_name: string
  company_name: string | null
  mobile_number: string
  service: string
  preferred_date: string | null
  status: string
  assigned_staff: string | null
  created_at: string
}

type Detail = Row & {
  email: string | null
  consultation_method: string
  preferred_time: string | null
  requirements: string | null
  source: string
  internal_remarks: string | null
}

const fetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

const fieldClass = "rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-teal-400"

function fmt(date: string) {
  return new Date(date).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })
}

export function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [status, setStatus] = useState("")
  const [service, setService] = useState("")
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<string | null>(null)

  const params = new URLSearchParams()
  if (status) params.set("status", status)
  if (service) params.set("service", service)
  if (q.trim()) params.set("q", q.trim())
  const key = `/api/admin/consultations?${params}`
  const { data, error, isLoading } = useSWR<{ requests: Row[]; summary: Record<string, number> }>(key, fetcher, { refreshInterval: 30000 })

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Consultation requests</h1>
            <p className="text-sm text-white/55">Signed in as {adminEmail}</p>
          </div>
        </header>

        <section aria-label="Status summary" className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {CONSULTATION_STATUSES.map((s) => (
            <div key={s} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-white/55">{s}</p>
              <p className="text-xl font-semibold">{data?.summary?.[s] ?? "-"}</p>
            </div>
          ))}
        </section>

        <div className="mb-4 flex flex-wrap gap-3">
          <input aria-label="Search" placeholder="Search name, company, mobile, reference" value={q} onChange={(e) => setQ(e.target.value)} className={`${fieldClass} min-w-64 flex-1`} />
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={fieldClass}>
            <option value="">All statuses</option>
            {CONSULTATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select aria-label="Filter by service" value={service} onChange={(e) => setService(e.target.value)} className={fieldClass}>
            <option value="">All services</option>
            {CONSULTATION_SERVICES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        {error && <p role="alert" className="mb-3 text-sm text-red-300">Could not load requests. Please refresh.</p>}

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-white/55">
              <tr>
                {["Reference", "Name", "Service", "Mobile", "Status", "Received"].map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={6} className="px-3 py-6 text-center text-white/55">Loading...</td></tr>}
              {data?.requests.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-white/55">No requests found.</td></tr>}
              {data?.requests.map((r) => (
                <tr key={r.id} className="border-t border-white/10 hover:bg-white/5">
                  <td className="px-3 py-2.5 font-mono">
                    <button type="button" onClick={() => setSelected(r.id)} className="text-teal-300 underline-offset-2 hover:underline">{r.request_ref}</button>
                  </td>
                  <td className="px-3 py-2.5">{r.full_name}{r.company_name && <span className="block text-xs text-white/50">{r.company_name}</span>}</td>
                  <td className="px-3 py-2.5">{r.service}</td>
                  <td className="px-3 py-2.5">{r.mobile_number}</td>
                  <td className="px-3 py-2.5">{r.status}</td>
                  <td className="px-3 py-2.5 text-white/70">{fmt(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {selected && <DetailPanel id={selected} onClose={() => setSelected(null)} listKey={key} />}
    </main>
  )
}

function DetailPanel({ id, onClose, listKey }: { id: string; onClose: () => void; listKey: string }) {
  const url = `/api/admin/consultations/${id}`
  const { data, mutate } = useSWR<{ request: Detail; history: { id: string; from_status: string | null; to_status: string; changed_by_email: string | null; created_at: string }[] }>(url, fetcher)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setMessage(null)
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: form.get("status"),
        assignedStaff: String(form.get("assignedStaff") ?? ""),
        internalRemarks: String(form.get("internalRemarks") ?? ""),
      }),
    })
    setSaving(false)
    if (res.ok) {
      setMessage("Saved.")
      mutate()
      globalMutate(listKey)
    } else {
      setMessage("Could not save changes.")
    }
  }

  const r = data?.request
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" role="dialog" aria-modal="true" aria-label="Request details">
      <div className="h-full w-full max-w-lg overflow-y-auto border-l border-white/10 bg-slate-950 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-mono text-lg font-semibold">{r?.request_ref ?? "Loading..."}</h2>
          <button type="button" onClick={onClose} className="rounded-full border border-white/20 px-3 py-1 text-sm">Close</button>
        </div>
        {r && (
          <>
            <dl className="mb-5 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              {[
                ["Name", r.full_name],
                ["Company", r.company_name],
                ["Mobile", r.mobile_number],
                ["Email", r.email],
                ["Service", r.service],
                ["Method", r.consultation_method],
                ["Preferred", [r.preferred_date, r.preferred_time].filter(Boolean).join(" ")],
                ["Source", r.source],
                ["Requirements", r.requirements],
                ["Received", fmt(r.created_at)],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-white/50">{k}</dt>
                  <dd className="whitespace-pre-wrap break-words">{v || "-"}</dd>
                </div>
              ))}
            </dl>
            <form onSubmit={save} className="flex flex-col gap-3 border-t border-white/10 pt-4">
              <label className="text-sm">Status
                <select name="status" defaultValue={r.status} className={`${fieldClass} mt-1 w-full`}>
                  {CONSULTATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label className="text-sm">Assigned staff
                <input name="assignedStaff" defaultValue={r.assigned_staff ?? ""} maxLength={120} className={`${fieldClass} mt-1 w-full`} />
              </label>
              <label className="text-sm">Internal remarks
                <textarea name="internalRemarks" defaultValue={r.internal_remarks ?? ""} rows={4} maxLength={2000} className={`${fieldClass} mt-1 w-full`} />
              </label>
              <button type="submit" disabled={saving} className="rounded-full bg-teal-600 py-2.5 text-sm font-semibold hover:bg-teal-500 disabled:opacity-60">{saving ? "Saving..." : "Save changes"}</button>
              {message && <p role="status" className="text-sm text-white/70">{message}</p>}
            </form>
            {data.history.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-4">
                <h3 className="mb-2 text-sm font-semibold">Status history</h3>
                <ul className="space-y-1 text-xs text-white/65">
                  {data.history.map((h) => (
                    <li key={h.id}>{fmt(h.created_at)}: {h.from_status ?? "New"} to {h.to_status}{h.changed_by_email ? ` by ${h.changed_by_email}` : ""}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
