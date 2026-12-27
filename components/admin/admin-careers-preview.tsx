"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileLock2,
  History,
  Info,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react"
import {
  ASSIGNMENT_STATUSES,
  REQUIREMENT_STATUSES,
  ROLE_CATEGORIES,
  ROLE_CATEGORY_LABELS,
  TALENT_STATUSES,
  type AssignmentStatus,
  type RequirementStatus,
  type RoleCategoryKey,
  type TalentStatus,
} from "@/lib/careers/mock-data"

type AdminTalentRow = {
  id: string
  reference: string
  fullName: string
  email: string
  mobile: string
  categoryKey: RoleCategoryKey
  profession: string
  qualifications: string
  skills: string
  experience: string
  arrangements: string[]
  availability: string
  consentAccepted: boolean
  consentAt: string
  consentVersion: string
  retentionUntil: string
  cvSafeFilename: string | null
  cvMimeType: string | null
  cvSizeBytes: number | null
  cvDeletedAt: string | null
  hasCv: boolean
  status: TalentStatus
  internalNotes: string | null
  createdAt: string
  updatedAt: string
  isSample: boolean
}

type AdminRequirementRow = {
  id: string
  reference: string
  companyName: string
  contactPerson: string
  email: string
  mobile: string
  categoryKey: RoleCategoryKey
  requiredRole: string
  headcount: number
  duration: string
  location: string
  skills: string
  scope: string
  consentAccepted: boolean
  consentAt: string
  consentVersion: string
  retentionUntil: string
  status: RequirementStatus
  internalNotes: string | null
  createdAt: string
  updatedAt: string
  isSample: boolean
}

type AdminAssignmentRow = {
  id: string
  talentId: string
  talentRef: string
  requirementId: string
  requirementRef: string
  status: AssignmentStatus
  notes: string | null
  assignedByEmail: string | null
  updatedAt: string
}

type AdminHistoryRow = {
  id: string
  entityType: string
  entityRef: string | null
  action: string
  fromValue: string | null
  toValue: string | null
  summary: string | null
  actorEmail: string | null
  createdAt: string
}

type SignedLinkState = {
  talentId: string
  url: string
  expiresAt: string
  safeFilename: string
}

const TALENT_BADGE: Record<TalentStatus, string> = {
  Received: "border-sky-400/35 bg-sky-500/15 text-sky-200",
  Shortlisted: "border-teal-400/35 bg-teal-500/15 text-teal-200",
  Interview: "border-amber-300/35 bg-amber-300/15 text-amber-200",
  Offered: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  Assigned: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
  Closed: "border-white/20 bg-white/10 text-white/70",
}

const REQ_BADGE: Record<RequirementStatus, string> = {
  New: "border-sky-400/35 bg-sky-500/15 text-sky-200",
  Reviewing: "border-indigo-400/35 bg-indigo-500/15 text-indigo-200",
  Matching: "border-amber-300/35 bg-amber-300/15 text-amber-200",
  Proposed: "border-teal-400/35 bg-teal-500/15 text-teal-200",
  Assigned: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  Closed: "border-white/20 bg-white/10 text-white/70",
}

const GOVERNANCE_CONTROLS = [
  "ZA exclusively controls screening, communication, selection, and allocation — zero direct client-candidate messaging, directories, or public CVs.",
  "Server-side admin auth (Supabase session + active admin_users row) guards every admin endpoint and signed CV download route.",
  "Row Level Security (RLS) deny-by-default blocks public reads on all tables; public API routes accept POST only (GET returns 405).",
  "Real PDF/DOC/DOCX magic-byte verification, macro blocking, safe ASCII filename sanitization, 5 MB limit, honeypot, and rate limiting.",
  "Short-lived signed CV links (60s TTL) issued only to authorized admins; raw storage bucket paths are never sent to the browser.",
  "Consent timestamps, 365-day retention schedule, inline CV/record deletion controls, and audit activity history.",
]

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
}

export function AdminCareersPreview({
  adminEmail,
  adminRole,
}: {
  adminEmail: string
  adminRole: string
}) {
  const [tab, setTab] = useState<"talent" | "requirements" | "history">("talent")
  const [mode, setMode] = useState<"sandbox" | "supabase">("sandbox")
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [talent, setTalent] = useState<AdminTalentRow[]>([])
  const [requirements, setRequirements] = useState<AdminRequirementRow[]>([])
  const [assignments, setAssignments] = useState<AdminAssignmentRow[]>([])
  const [history, setHistory] = useState<AdminHistoryRow[]>([])

  // Filters
  const [talentSearch, setTalentSearch] = useState("")
  const [talentStatus, setTalentStatus] = useState<"All" | TalentStatus>("All")
  const [talentCategory, setTalentCategory] = useState<"All" | RoleCategoryKey>("All")

  const [reqSearch, setReqSearch] = useState("")
  const [reqStatus, setReqStatus] = useState<"All" | RequirementStatus>("All")
  const [reqCategory, setReqCategory] = useState<"All" | RoleCategoryKey>("All")

  // Active signed link & inline delete confirm
  const [signedLink, setSignedLink] = useState<SignedLinkState | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<{ type: "talent" | "requirement" | "cv"; id: string; ref: string } | null>(null)
  const [matchDraft, setMatchDraft] = useState<{ talentId: string; requirementId: string; status: AssignmentStatus }>({
    talentId: "",
    requirementId: "",
    status: "Shortlisted",
  })

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetch("/api/admin/careers", { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setLoadError("Unable to load careers admin records. Confirm you are signed in as an active ZA admin.")
        return
      }
      setMode(data.mode ?? "sandbox")
      setTalent(data.talent ?? [])
      setRequirements(data.requirements ?? [])
      setAssignments(data.assignments ?? [])
      setHistory(data.history ?? [])
    } catch {
      setLoadError("Network error while loading careers records.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleTalentStatus(id: string, status: TalentStatus) {
    setNotice(null)
    const res = await fetch(`/api/admin/careers/talent/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      setNotice(`Updated Talent status to ${status}.`)
      void refresh()
    } else {
      setLoadError("Failed to update Talent status.")
    }
  }

  async function handleRequirementStatus(id: string, status: RequirementStatus) {
    setNotice(null)
    const res = await fetch(`/api/admin/careers/requirements/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      setNotice(`Updated Client Requirement status to ${status}.`)
      void refresh()
    } else {
      setLoadError("Failed to update Client Requirement status.")
    }
  }

  async function handleAssign() {
    if (!matchDraft.talentId || !matchDraft.requirementId) return
    setNotice(null)
    const res = await fetch("/api/admin/careers/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(matchDraft),
    })
    if (res.ok) {
      setNotice("Internal ZA-controlled assignment saved.")
      setMatchDraft({ talentId: "", requirementId: "", status: "Shortlisted" })
      void refresh()
    } else {
      setLoadError("Could not save assignment.")
    }
  }

  async function handleIssueCvLink(talentId: string) {
    setNotice(null)
    setSignedLink(null)
    const res = await fetch("/api/admin/careers/cv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ talentId }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.ok) {
      setLoadError(data.error === "cv_deleted" ? "This CV has already been deleted." : "Could not generate signed CV link.")
      return
    }
    setSignedLink({
      talentId,
      url: data.signedUrl,
      expiresAt: data.expiresAt,
      safeFilename: data.safeFilename,
    })
    void refresh()
  }

  async function handleConfirmedDelete() {
    if (!confirmDelete) return
    setNotice(null)
    const { type, id, ref } = confirmDelete
    setConfirmDelete(null)

    const url =
      type === "cv"
        ? `/api/admin/careers/talent/${encodeURIComponent(id)}?cvOnly=true`
        : type === "talent"
          ? `/api/admin/careers/talent/${encodeURIComponent(id)}`
          : `/api/admin/careers/requirements/${encodeURIComponent(id)}`

    const res = await fetch(url, { method: "DELETE" })
    if (res.ok) {
      setNotice(
        type === "cv"
          ? `Private CV purged for ${ref}.`
          : `Record ${ref} deleted and logged in activity history.`,
      )
      if (signedLink?.talentId === id) setSignedLink(null)
      void refresh()
    } else {
      setLoadError("Delete action failed.")
    }
  }

  const filteredTalent = talent.filter((item) => {
    if (talentStatus !== "All" && item.status !== talentStatus) return false
    if (talentCategory !== "All" && item.categoryKey !== talentCategory) return false
    const q = talentSearch.trim().toLowerCase()
    if (!q) return true
    return (
      item.reference.toLowerCase().includes(q) ||
      item.fullName.toLowerCase().includes(q) ||
      item.profession.toLowerCase().includes(q) ||
      item.qualifications.toLowerCase().includes(q) ||
      item.skills.toLowerCase().includes(q)
    )
  })

  const filteredRequirements = requirements.filter((item) => {
    if (reqStatus !== "All" && item.status !== reqStatus) return false
    if (reqCategory !== "All" && item.categoryKey !== reqCategory) return false
    const q = reqSearch.trim().toLowerCase()
    if (!q) return true
    return (
      item.reference.toLowerCase().includes(q) ||
      item.companyName.toLowerCase().includes(q) ||
      item.contactPerson.toLowerCase().includes(q) ||
      item.requiredRole.toLowerCase().includes(q) ||
      item.skills.toLowerCase().includes(q)
    )
  })

  const assignmentsByTalent = new Map<string, AdminAssignmentRow[]>()
  const assignmentsByReq = new Map<string, AdminAssignmentRow[]>()
  for (const asg of assignments) {
    assignmentsByTalent.set(asg.talentId, [...(assignmentsByTalent.get(asg.talentId) ?? []), asg])
    assignmentsByReq.set(asg.requirementId, [...(assignmentsByReq.get(asg.requirementId) ?? []), asg])
  }

  const shortlistedCount = talent.filter((t) =>
    ["Shortlisted", "Interview", "Offered", "Assigned"].includes(t.status),
  ).length

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.12),transparent_48%)]"
      />

      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/90 px-4 py-3.5 backdrop-blur-xl sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 transition hover:bg-white/10"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" /> Admin Workspace
            </Link>
            <div>
              <h1 className="text-base font-semibold text-white sm:text-lg">
                Careers Admin Workflow (Phase 02)
              </h1>
              <p className="text-xs text-white/50">
                {adminEmail} ({adminRole}) · Mode: {mode === "supabase" ? "Supabase Private" : "Isolated Sandbox"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 transition hover:bg-white/10"
            >
              <RefreshCw aria-hidden="true" className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
            <Link
              href="/careers"
              className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-500/15 px-3.5 py-1.5 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/25"
            >
              <Eye aria-hidden="true" className="size-3.5" /> View /careers
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-3.5 text-sm text-amber-100"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-amber-300" />
          <p>
            {mode === "supabase"
              ? "Connected to Supabase private Careers schema and private CV bucket (60s signed links)."
              : "Isolated Phase 02 sandbox mode — fictional records and in-memory private CV placeholders only. Production migrations are proposed and unexecuted."}
          </p>
        </div>

        {loadError && (
          <div role="alert" className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {loadError}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-xl border border-teal-400/35 bg-teal-500/10 px-4 py-3 text-sm text-teal-100">
            {notice}
          </div>
        )}

        {/* Active Signed CV Link Banner */}
        {signedLink && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-300/40 bg-teal-950/60 px-4 py-3 text-sm text-teal-100"
          >
            <div className="flex items-center gap-2">
              <FileLock2 aria-hidden="true" className="size-4.5 text-teal-300" />
              <span>
                Short-lived link ready for <strong>{signedLink.safeFilename}</strong> (expires{" "}
                {new Date(signedLink.expiresAt).toLocaleTimeString()} · 60s TTL, admin re-verified).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={signedLink.url}
                download={signedLink.safeFilename}
                className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Download aria-hidden="true" className="size-3.5" /> Download CV
              </a>
              <button
                type="button"
                onClick={() => setSignedLink(null)}
                className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Inline Delete Confirmation */}
        {confirmDelete && (
          <div
            role="alertdialog"
            aria-label="Confirm deletion"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/45 bg-rose-950/60 px-4 py-3.5 text-sm text-rose-100"
          >
            <span>
              Confirm permanent {confirmDelete.type === "cv" ? "CV file purge" : "record deletion"} for{" "}
              <strong className="font-mono">{confirmDelete.ref}</strong>? This action is logged in Activity History.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleConfirmedDelete()}
                className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs text-white/85 hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Summary Cards */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Talent Pool</p>
            <p className="mt-2 text-2xl font-semibold text-white">{talent.length}</p>
            <p className="mt-1 text-xs text-teal-200">{shortlistedCount} shortlisted or active</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Client Requirements</p>
            <p className="mt-2 text-2xl font-semibold text-white">{requirements.length}</p>
            <p className="mt-1 text-xs text-amber-200">
              {requirements.filter((r) => r.status !== "Closed").length} open for ZA matching
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Active Assignments</p>
            <p className="mt-2 text-2xl font-semibold text-white">{assignments.length}</p>
            <p className="mt-1 text-xs text-white/55">ZA-controlled · {history.length} audit events</p>
          </div>
        </section>

        {/* Internal Matching / Assignment Bar */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Link2 aria-hidden="true" className="size-4 text-teal-300" /> Internal ZA-Controlled Matching &amp; Assignment
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <select
              aria-label="Select talent profile to assign"
              value={matchDraft.talentId}
              onChange={(e) => setMatchDraft((d) => ({ ...d, talentId: e.target.value }))}
              className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
            >
              <option value="">Select Talent Ref...</option>
              {talent.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.reference} — {t.fullName} ({ROLE_CATEGORY_LABELS[t.categoryKey]})
                </option>
              ))}
            </select>
            <select
              aria-label="Select client requirement to match"
              value={matchDraft.requirementId}
              onChange={(e) => setMatchDraft((d) => ({ ...d, requirementId: e.target.value }))}
              className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-amber-300"
            >
              <option value="">Select Requirement Ref...</option>
              {requirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reference} — {r.requiredRole}
                </option>
              ))}
            </select>
            <select
              aria-label="Assignment status"
              value={matchDraft.status}
              onChange={(e) => setMatchDraft((d) => ({ ...d, status: e.target.value as AssignmentStatus }))}
              className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
            >
              {ASSIGNMENT_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!matchDraft.talentId || !matchDraft.requirementId}
              onClick={() => void handleAssign()}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save Assignment
            </button>
          </div>
        </section>

        {/* Tabs */}
        <div role="tablist" aria-label="Admin careers views" className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "talent"}
            onClick={() => setTab("talent")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === "talent"
                ? "border border-teal-400/35 bg-teal-500/15 text-teal-200"
                : "border border-transparent text-white/65 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Users aria-hidden="true" className="size-4" /> Talent Pool ({talent.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "requirements"}
            onClick={() => setTab("requirements")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === "requirements"
                ? "border border-amber-300/40 bg-amber-300/15 text-amber-200"
                : "border border-transparent text-white/65 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Building2 aria-hidden="true" className="size-4" /> Client Requirements ({requirements.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === "history"
                ? "border border-sky-400/35 bg-sky-500/15 text-sky-200"
                : "border border-transparent text-white/65 hover:bg-white/5 hover:text-white"
            }`}
          >
            <History aria-hidden="true" className="size-4" /> Activity History ({history.length})
          </button>
        </div>

        {loading && talent.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-white/60">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Loading careers records...
          </div>
        ) : null}

        {/* Tab 1: Talent Pool */}
        {tab === "talent" && !loading && (
          <section className="space-y-4">
            <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                <input
                  type="search"
                  value={talentSearch}
                  onChange={(e) => setTalentSearch(e.target.value)}
                  placeholder="Search reference, name, qualifications, or skill..."
                  aria-label="Search talent pool"
                  className="w-full rounded-xl border border-white/15 bg-slate-900/90 py-2 pl-10 pr-4 text-sm text-white placeholder:text-white/40 outline-none focus:border-teal-400"
                />
              </div>
              <select
                aria-label="Filter talent by category"
                value={talentCategory}
                onChange={(e) => setTalentCategory(e.target.value as "All" | RoleCategoryKey)}
                className="rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-sm text-white outline-none focus:border-teal-400"
              >
                <option value="All">All Categories</option>
                {ROLE_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.title}</option>
                ))}
              </select>
              <select
                aria-label="Filter talent by status"
                value={talentStatus}
                onChange={(e) => setTalentStatus(e.target.value as "All" | TalentStatus)}
                className="rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-sm text-white outline-none focus:border-teal-400"
              >
                <option value="All">All Statuses</option>
                {TALENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.03]">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-[0.14em] text-white/50">
                    <th className="px-4 py-3 font-medium">Reference / Consent</th>
                    <th className="px-4 py-3 font-medium">Candidate</th>
                    <th className="px-4 py-3 font-medium">Qualifications &amp; Skills</th>
                    <th className="px-4 py-3 font-medium">Assignments</th>
                    <th className="px-4 py-3 font-medium">Private CV (60s)</th>
                    <th className="px-4 py-3 font-medium">Status / Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredTalent.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-white/50">
                        No Talent Pool entries match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredTalent.map((item) => {
                      const matches = assignmentsByTalent.get(item.id) ?? []
                      return (
                        <tr key={item.id} className="align-top hover:bg-white/[0.03]">
                          <td className="px-4 py-3.5">
                            <p className="font-mono text-xs text-teal-200">{item.reference}</p>
                            <p className="mt-1 flex items-center gap-1 text-[11px] text-white/50">
                              <Clock aria-hidden="true" className="size-3" /> Retain: {formatShortDate(item.retentionUntil)}
                            </p>
                            <p className="text-[11px] text-white/40">Consent: {formatShortDate(item.consentAt)}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-white">{item.fullName}</p>
                            <p className="text-xs text-white/50">{item.email}</p>
                            <p className="text-xs text-white/45">{item.mobile}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="text-xs font-semibold text-teal-200">
                              {ROLE_CATEGORY_LABELS[item.categoryKey]} · {item.experience}
                            </p>
                            <p className="text-xs text-slate-200">{item.qualifications}</p>
                            <p className="mt-0.5 text-[11px] text-white/55">{item.skills}</p>
                            <p className="mt-0.5 text-[11px] text-white/45">
                              {item.arrangements.join(", ")} · Avail: {item.availability}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {matches.length === 0 ? (
                              <span className="text-white/40">Unassigned</span>
                            ) : (
                              <div className="space-y-1">
                                {matches.map((m) => (
                                  <div key={m.id} className="rounded-lg border border-white/10 bg-slate-900/80 px-2 py-1">
                                    <span className="font-mono text-amber-200">{m.requirementRef}</span>{" "}
                                    <span className="text-white/60">({m.status})</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {item.hasCv ? (
                              <div className="space-y-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleIssueCvLink(item.id)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/35 bg-teal-500/15 px-2.5 py-1.5 font-medium text-teal-200 hover:bg-teal-500/25"
                                >
                                  <FileLock2 aria-hidden="true" className="size-3.5" /> Signed Link
                                </button>
                                <p className="max-w-[160px] truncate text-[11px] text-white/45">{item.cvSafeFilename}</p>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete({ type: "cv", id: item.id, ref: item.reference })}
                                  className="text-[11px] text-rose-300/80 hover:text-rose-200"
                                >
                                  Purge CV only
                                </button>
                              </div>
                            ) : (
                              <span className="text-white/40">CV Deleted</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col gap-2">
                              <select
                                aria-label={`Status for ${item.reference}`}
                                value={item.status}
                                onChange={(e) => void handleTalentStatus(item.id, e.target.value as TalentStatus)}
                                className={`rounded-full border px-3 py-1 text-xs font-medium outline-none ${TALENT_BADGE[item.status]}`}
                              >
                                {TALENT_STATUSES.map((s) => (
                                  <option key={s} value={s} className="bg-slate-900 text-white">
                                    {s}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete({ type: "talent", id: item.id, ref: item.reference })}
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
                              >
                                <Trash2 aria-hidden="true" className="size-3" /> Delete Record
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 2: Client Requirements */}
        {tab === "requirements" && !loading && (
          <section className="space-y-4">
            <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                <input
                  type="search"
                  value={reqSearch}
                  onChange={(e) => setReqSearch(e.target.value)}
                  placeholder="Search reference, company, role, or skill..."
                  aria-label="Search client requirements"
                  className="w-full rounded-xl border border-white/15 bg-slate-900/90 py-2 pl-10 pr-4 text-sm text-white placeholder:text-white/40 outline-none focus:border-amber-300"
                />
              </div>
              <select
                aria-label="Filter requirements by category"
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as "All" | RoleCategoryKey)}
                className="rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-sm text-white outline-none focus:border-amber-300"
              >
                <option value="All">All Categories</option>
                {ROLE_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.title}</option>
                ))}
              </select>
              <select
                aria-label="Filter requirements by status"
                value={reqStatus}
                onChange={(e) => setReqStatus(e.target.value as "All" | RequirementStatus)}
                className="rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-sm text-white outline-none focus:border-amber-300"
              >
                <option value="All">All Statuses</option>
                {REQUIREMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.03]">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-[0.14em] text-white/50">
                    <th className="px-4 py-3 font-medium">Reference / Retention</th>
                    <th className="px-4 py-3 font-medium">Private Client</th>
                    <th className="px-4 py-3 font-medium">Role &amp; Scope</th>
                    <th className="px-4 py-3 font-medium">Qty / Duration / Loc</th>
                    <th className="px-4 py-3 font-medium">Matched Talent</th>
                    <th className="px-4 py-3 font-medium">Status / Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredRequirements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-white/50">
                        No Client Requirements match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredRequirements.map((item) => {
                      const matches = assignmentsByReq.get(item.id) ?? []
                      return (
                        <tr key={item.id} className="align-top hover:bg-white/[0.03]">
                          <td className="px-4 py-3.5">
                            <p className="font-mono text-xs text-amber-200">{item.reference}</p>
                            <p className="mt-1 flex items-center gap-1 text-[11px] text-white/50">
                              <Clock aria-hidden="true" className="size-3" /> Retain: {formatShortDate(item.retentionUntil)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-white">{item.companyName}</p>
                            <p className="text-xs text-white/55">{item.contactPerson}</p>
                            <p className="text-[11px] text-white/45">{item.email} · {item.mobile}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="text-xs font-semibold text-teal-200">
                              {ROLE_CATEGORY_LABELS[item.categoryKey]} · {item.requiredRole}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-300">{item.skills}</p>
                            <p className="mt-0.5 text-[11px] text-white/50">{item.scope}</p>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-white/65">
                            <p>{item.headcount} professional(s)</p>
                            <p>{item.duration}</p>
                            <p className="text-white/50">{item.location}</p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {matches.length === 0 ? (
                              <span className="text-white/40">Unmatched</span>
                            ) : (
                              <div className="space-y-1">
                                {matches.map((m) => (
                                  <div key={m.id} className="rounded-lg border border-white/10 bg-slate-900/80 px-2 py-1">
                                    <span className="font-mono text-teal-200">{m.talentRef}</span>{" "}
                                    <span className="text-white/60">({m.status})</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col gap-2">
                              <select
                                aria-label={`Status for ${item.reference}`}
                                value={item.status}
                                onChange={(e) =>
                                  void handleRequirementStatus(item.id, e.target.value as RequirementStatus)
                                }
                                className={`rounded-full border px-3 py-1 text-xs font-medium outline-none ${REQ_BADGE[item.status]}`}
                              >
                                {REQUIREMENT_STATUSES.map((s) => (
                                  <option key={s} value={s} className="bg-slate-900 text-white">
                                    {s}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete({ type: "requirement", id: item.id, ref: item.reference })}
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
                              >
                                <Trash2 aria-hidden="true" className="size-3" /> Delete Record
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 3: Activity History */}
        {tab === "history" && !loading && (
          <section className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.03]">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-[0.14em] text-white/50">
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Entity / Ref</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Change</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-xs">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-white/50">
                      No activity history recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 text-white/55">{new Date(h.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <span className="uppercase text-white/45">{h.entityType}</span>{" "}
                        <span className="font-mono text-teal-200">{h.entityRef ?? "—"}</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-white">{h.action}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {h.fromValue || h.toValue ? (
                          <span>
                            {h.fromValue ?? "—"} → <strong className="text-white">{h.toValue ?? "—"}</strong>
                          </span>
                        ) : (
                          h.summary ?? "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-white/55">{h.actorEmail ?? "public-submit"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}

        {/* Governance Controls Panel */}
        <section className="rounded-2xl border border-teal-300/20 bg-teal-950/25 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-teal-200">
            <ShieldCheck aria-hidden="true" className="size-5" />
            <h2 className="text-base font-semibold text-white">
              ZA-Controlled Workflow &amp; Security Safeguards
            </h2>
          </div>
          <ul className="mt-4 grid gap-2.5 text-xs leading-relaxed text-slate-300 sm:grid-cols-2 sm:text-sm">
            {GOVERNANCE_CONTROLS.map((control) => (
              <li key={control} className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-300" />
                <span>{control}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
