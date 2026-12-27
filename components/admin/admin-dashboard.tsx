"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import useSWR, { mutate as globalMutate } from "swr"
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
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

type ConsultationResponse = {
  requests: Row[]
  summary: Record<string, number>
  admin?: { email: string; role: string }
}

type NavKey =
  | "dashboard"
  | "consultations"
  | "appointments"
  | "clients"
  | "reports"
  | "settings"

type AdminDashboardProps = {
  adminEmail: string
  adminName?: string | null
  adminRole?: string
}

const fetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

const fieldClass =
  "rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"

const NAV_ITEMS: {
  key: NavKey
  label: string
  icon: React.ComponentType<{ className?: string }>
  available: boolean
}[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, available: true },
  { key: "consultations", label: "Consultation Requests", icon: Inbox, available: true },
  { key: "appointments", label: "Appointments", icon: CalendarClock, available: false },
  { key: "clients", label: "Clients", icon: Users, available: false },
  { key: "reports", label: "Reports", icon: BarChart3, available: false },
  { key: "settings", label: "Settings", icon: Settings, available: false },
]

const STATUS_META: Record<
  string,
  {
    badge: string
    cardRing: string
    iconColor: string
    icon: React.ComponentType<{ className?: string }>
  }
> = {
  New: {
    badge: "border-teal-400/35 bg-teal-500/15 text-teal-200",
    cardRing: "hover:border-teal-400/40",
    iconColor: "text-teal-300",
    icon: Sparkles,
  },
  Contacted: {
    badge: "border-sky-400/35 bg-sky-500/15 text-sky-200",
    cardRing: "hover:border-sky-400/40",
    iconColor: "text-sky-300",
    icon: PhoneCall,
  },
  Scheduled: {
    badge: "border-amber-400/35 bg-amber-500/15 text-amber-200",
    cardRing: "hover:border-amber-400/40",
    iconColor: "text-amber-300",
    icon: Clock,
  },
  Completed: {
    badge: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
    cardRing: "hover:border-emerald-400/40",
    iconColor: "text-emerald-300",
    icon: CheckCircle2,
  },
  Converted: {
    badge: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
    cardRing: "hover:border-cyan-400/40",
    iconColor: "text-cyan-300",
    icon: ShieldCheck,
  },
  Cancelled: {
    badge: "border-rose-400/35 bg-rose-500/15 text-rose-200",
    cardRing: "hover:border-rose-400/40",
    iconColor: "text-rose-300",
    icon: XCircle,
  },
}

function fmt(date: string) {
  return new Date(date).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function formatRole(role?: string) {
  if (!role) return "Staff"
  return role.charAt(0).toUpperCase() + role.slice(1)
}

export function AdminDashboard({ adminEmail, adminName, adminRole }: AdminDashboardProps) {
  const [activeNav, setActiveNav] = useState<NavKey>("dashboard")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const [status, setStatus] = useState("")
  const [service, setService] = useState("")
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<string | null>(null)

  const params = new URLSearchParams()
  if (status) params.set("status", status)
  if (service) params.set("service", service)
  if (q.trim()) params.set("q", q.trim())
  const key = `/api/admin/consultations?${params}`

  const { data, error, isLoading, isValidating, mutate } = useSWR<ConsultationResponse>(key, fetcher, {
    refreshInterval: 30000,
  })

  const displayName = adminName?.trim() || "Zahir & Associate"
  const displayRole = formatRole(data?.admin?.role ?? adminRole)
  const totalSummaryCount = CONSULTATION_STATUSES.reduce((sum, s) => sum + (data?.summary?.[s] ?? 0), 0)
  const hasFilters = Boolean(status || service || q.trim())

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    setProfileOpen(false)
    setMobileNavOpen(false)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signOut()
      if (error) {
        await supabase.auth.signOut({ scope: "local" })
      }
    } catch {
      // Continue to server logout cleanup and redirect.
    } finally {
      try {
        await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" })
      } catch {
        // Ignore network errors and navigate to login.
      }
      window.location.assign("/admin/login")
    }
  }

  function resetFilters() {
    setQ("")
    setStatus("")
    setService("")
  }

  function handleSelectNav(next: NavKey) {
    setActiveNav(next)
    setMobileNavOpen(false)
  }

  const activeNavMeta = NAV_ITEMS.find((item) => item.key === activeNav) ?? NAV_ITEMS[0]

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.12),transparent_48%),radial-gradient(ellipse_at_bottom_left,rgba(15,118,110,0.08),transparent_45%)]"
      />

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="relative z-10 flex min-h-screen">
        {/* Left Sidebar */}
        <aside
          aria-label="Admin navigation"
          className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-white/10 bg-slate-950/95 backdrop-blur-xl transition-all duration-200 lg:sticky lg:top-0 lg:h-screen ${
            sidebarCollapsed ? "lg:w-20" : "lg:w-64"
          } ${mobileNavOpen ? "w-72 translate-x-0" : "w-72 -translate-x-full lg:translate-x-0"}`}
        >
          <div className={`flex min-h-16 items-start justify-between border-b border-white/10 px-4 py-3.5 ${sidebarCollapsed ? "lg:px-3" : ""}`}>
            <div className={`flex flex-col ${sidebarCollapsed ? "lg:mx-auto lg:items-center" : "items-start"}`}>
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-2 py-1 shadow-sm">
                <Image
                  src="/images/za-logo.png"
                  alt="Zahir & Associate logo"
                  width={56}
                  height={36}
                  priority
                  className={`object-contain ${sidebarCollapsed ? "h-9 w-14 lg:h-8 lg:w-11" : "h-9 w-14"}`}
                />
                <Image
                  src="/images/za-wordmark.png"
                  alt="Zahir & Associate"
                  width={116}
                  height={48}
                  priority
                  className={`h-11 w-28 object-contain ${sidebarCollapsed ? "lg:hidden" : ""}`}
                />
              </span>
              <p
                className={`mt-2 pl-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-teal-300/90 ${
                  sidebarCollapsed ? "lg:hidden" : ""
                }`}
              >
                ADMIN WORKSPACE
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close sidebar"
              className="mt-1 rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="size-5" />
            </button>
          </div>

          <nav className="scrollbar-hide flex-1 space-y-1 overflow-y-auto px-3 py-4">
            <p
              className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40 ${
                sidebarCollapsed ? "lg:hidden" : ""
              }`}
            >
              Workspace
            </p>
            {NAV_ITEMS.map(({ key: navKey, label, icon: Icon, available }) => {
              const active = activeNav === navKey
              return (
                <button
                  key={navKey}
                  type="button"
                  onClick={() => handleSelectNav(navKey)}
                  title={sidebarCollapsed ? label : undefined}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? "border border-teal-400/30 bg-teal-500/15 text-teal-200 shadow-sm shadow-teal-950/40"
                      : "border border-transparent text-white/70 hover:bg-white/[0.06] hover:text-white"
                  } ${sidebarCollapsed ? "lg:justify-center lg:px-2" : ""}`}
                >
                  <Icon
                    className={`size-4.5 shrink-0 ${
                      active ? "text-teal-300" : "text-white/55 group-hover:text-white/90"
                    }`}
                  />
                  <span className={`flex-1 truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>{label}</span>
                  {!available && (
                    <span
                      className={`rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-white/45 ${
                        sidebarCollapsed ? "lg:hidden" : ""
                      }`}
                    >
                      Soon
                    </span>
                  )}
                </button>
              )
            })}
            <Link
              href="/admin/careers"
              title={sidebarCollapsed ? "Careers (Preview)" : undefined}
              onClick={() => setMobileNavOpen(false)}
              className={`group flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left text-sm font-medium text-white/70 transition hover:bg-white/[0.06] hover:text-white ${
                sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
              }`}
            >
              <BriefcaseBusiness className="size-4.5 shrink-0 text-amber-200/85 group-hover:text-amber-200" />
              <span className={`flex-1 truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>Careers</span>
              <span
                className={`rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-0.5 text-[10px] font-medium text-amber-200 ${
                  sidebarCollapsed ? "lg:hidden" : ""
                }`}
              >
                Preview
              </span>
            </Link>
          </nav>

          <div className="border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title={sidebarCollapsed ? "Sign Out" : undefined}
              aria-label="Sign Out"
              className={`flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm font-medium text-white/75 transition hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-60 ${
                sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
              }`}
            >
              <LogOut className="size-4.5 shrink-0" />
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                {signingOut ? "Signing out..." : "Sign Out"}
              </span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 lg:hidden"
              >
                <Menu className="size-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/75 transition hover:bg-white/10 hover:text-white lg:inline-flex"
              >
                {sidebarCollapsed ? <PanelLeftOpen className="size-4.5" /> : <PanelLeftClose className="size-4.5" />}
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
                  {activeNavMeta.label}
                </h1>
                <p className="hidden truncate text-xs text-white/50 sm:block">
                  Zahir &amp; Associate · Admin Workspace
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {(activeNav === "dashboard" || activeNav === "consultations") && (
                <button
                  type="button"
                  onClick={() => mutate()}
                  disabled={isValidating}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition hover:border-teal-400/35 hover:bg-white/10 hover:text-white disabled:opacity-60"
                >
                  <RefreshCw className={`size-3.5 text-teal-300 ${isValidating ? "animate-spin" : ""}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  aria-expanded={profileOpen}
                  aria-haspopup="true"
                  className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 transition hover:border-teal-400/35 hover:bg-white/[0.08]"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 ring-1 ring-teal-400/40">
                    <Image
                      src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
                      alt="Zahir & Associate monogram"
                      width={40}
                      height={40}
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <div className="hidden text-left sm:block">
                    <p className="max-w-36 truncate text-xs font-semibold text-white">{displayName}</p>
                    <p className="text-[11px] text-teal-300/90">{displayRole}</p>
                  </div>
                </button>

                {profileOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setProfileOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-white/15 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl">
                      <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                        <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 ring-1 ring-teal-400/40">
                          <Image
                            src="/assets/aistudio/Interlocking_Navy_and_Teal_ZA_Monogram_255b54fe.png"
                            alt="Zahir & Associate monogram"
                            width={40}
                            height={40}
                            className="h-full w-full object-contain"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                          <p className="truncate text-xs text-white/55">{adminEmail}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-white/65">
                        <span>Access Role</span>
                        <span className="rounded-full border border-teal-400/30 bg-teal-500/15 px-2.5 py-0.5 font-medium text-teal-200">
                          {displayRole}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/85 transition hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-200"
                      >
                        <LogOut className="size-3.5" />
                        {signingOut ? "Signing out..." : "Sign Out"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="scrollbar-hide flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl space-y-6">
              {activeNav === "dashboard" || activeNav === "consultations" ? (
                <>
                  {activeNav === "dashboard" && (
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-slate-900/90 via-slate-900/70 to-teal-950/40 p-5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-300">
                          Overview
                        </p>
                        <h2 className="mt-1 text-xl font-semibold text-white">
                          Welcome back, {displayName}
                        </h2>
                        <p className="mt-1 text-sm text-white/60">
                          {totalSummaryCount} total consultation {totalSummaryCount === 1 ? "request" : "requests"} tracked across 6 workflow stages.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveNav("consultations")}
                        className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-500"
                      >
                        <Inbox className="size-4" />
                        Manage Requests
                      </button>
                    </section>
                  )}

                  {/* Six Consultation Status Cards */}
                  <section aria-label="Status summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                    {CONSULTATION_STATUSES.map((s) => {
                      const meta = STATUS_META[s] ?? STATUS_META.New
                      const StatusIcon = meta.icon
                      const isActiveFilter = status === s
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setStatus((prev) => (prev === s ? "" : s))}
                          className={`group rounded-2xl border p-4 text-left transition ${
                            isActiveFilter
                              ? "border-teal-400/60 bg-teal-500/15 shadow-lg shadow-teal-950/30"
                              : `border-white/10 bg-white/[0.03] hover:bg-white/[0.06] ${meta.cardRing}`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-white/65">{s}</span>
                            <StatusIcon className={`size-4 ${meta.iconColor}`} />
                          </div>
                          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
                            {data?.summary?.[s] ?? "-"}
                          </p>
                          <p className="mt-1 text-[11px] text-white/40">
                            {isActiveFilter ? "Active filter" : "Click to filter"}
                          </p>
                        </button>
                      )
                    })}
                  </section>

                  {/* Search & Filter Toolbar */}
                  <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                        <input
                          aria-label="Search consultations"
                          placeholder="Search by name, company, mobile, or reference..."
                          value={q}
                          onChange={(e) => setQ(e.target.value)}
                          className={`${fieldClass} w-full pl-10 pr-9`}
                        />
                        {q && (
                          <button
                            type="button"
                            onClick={() => setQ("")}
                            aria-label="Clear search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/45 hover:text-white"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-center">
                        <select
                          aria-label="Filter by status"
                          value={status}
                          onChange={(e) => setStatus(e.target.value)}
                          className={`${fieldClass} w-full lg:w-44`}
                        >
                          <option value="">All statuses</option>
                          {CONSULTATION_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by service"
                          value={service}
                          onChange={(e) => setService(e.target.value)}
                          className={`${fieldClass} w-full lg:w-52`}
                        >
                          <option value="">All services</option>
                          {CONSULTATION_SERVICES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>

                        {hasFilters && (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white/80 transition hover:border-teal-400/40 hover:text-white"
                          >
                            <X className="size-3.5" />
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-white/50">
                      <span>
                        {isLoading
                          ? "Loading consultation requests..."
                          : `Showing ${data?.requests.length ?? 0} consultation ${(data?.requests.length ?? 0) === 1 ? "request" : "requests"}`}
                      </span>
                      <span>Auto-refreshes every 30s · Asia/Dhaka time</span>
                    </div>
                  </section>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                    >
                      Could not load consultation requests. Please refresh and try again.
                    </div>
                  )}

                  {/* Desktop Table */}
                  <section className="hidden overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] md:block">
                    <div className="scrollbar-hide overflow-x-auto">
                      <table className="w-full min-w-[860px] text-left text-sm">
                        <thead className="border-b border-white/10 bg-white/[0.04] text-xs uppercase tracking-wider text-white/55">
                          <tr>
                            <th scope="col" className="px-4 py-3.5 font-medium">Reference</th>
                            <th scope="col" className="px-4 py-3.5 font-medium">Client</th>
                            <th scope="col" className="px-4 py-3.5 font-medium">Service</th>
                            <th scope="col" className="px-4 py-3.5 font-medium">Mobile</th>
                            <th scope="col" className="px-4 py-3.5 font-medium">Preferred</th>
                            <th scope="col" className="px-4 py-3.5 font-medium">Status</th>
                            <th scope="col" className="px-4 py-3.5 font-medium">Received</th>
                            <th scope="col" className="px-4 py-3.5 text-right font-medium">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {isLoading && (
                            <tr>
                              <td colSpan={8} className="px-4 py-10 text-center text-white/55">
                                Loading consultation requests...
                              </td>
                            </tr>
                          )}
                          {!isLoading && data?.requests.length === 0 && (
                            <tr>
                              <td colSpan={8} className="px-4 py-10 text-center text-white/55">
                                No consultation requests match your filters.
                              </td>
                            </tr>
                          )}
                          {data?.requests.map((r) => {
                            const badgeStyle = STATUS_META[r.status]?.badge ?? STATUS_META.New.badge
                            return (
                              <tr key={r.id} className="transition-colors hover:bg-white/[0.04]">
                                <td className="px-4 py-3.5 font-mono text-xs font-semibold text-teal-300">
                                  <button
                                    type="button"
                                    onClick={() => setSelected(r.id)}
                                    className="underline-offset-4 hover:underline"
                                  >
                                    {r.request_ref}
                                  </button>
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="font-medium text-white">{r.full_name}</p>
                                  {r.company_name && (
                                    <p className="mt-0.5 text-xs text-white/50">{r.company_name}</p>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-white/85">{r.service}</td>
                                <td className="px-4 py-3.5 font-mono text-xs text-white/80">{r.mobile_number}</td>
                                <td className="px-4 py-3.5 text-xs text-white/70">
                                  {r.preferred_date || "—"}
                                </td>
                                <td className="px-4 py-3.5">
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
                                  >
                                    {r.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 text-xs text-white/65">{fmt(r.created_at)}</td>
                                <td className="px-4 py-3.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setSelected(r.id)}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-teal-200 transition hover:bg-teal-500/20 hover:text-white"
                                  >
                                    <Eye className="size-3.5" />
                                    View Details
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Mobile Card List */}
                  <section className="space-y-3 md:hidden" aria-label="Consultation requests list">
                    {isLoading && (
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-sm text-white/55">
                        Loading consultation requests...
                      </div>
                    )}
                    {!isLoading && data?.requests.length === 0 && (
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-sm text-white/55">
                        No consultation requests match your filters.
                      </div>
                    )}
                    {data?.requests.map((r) => {
                      const badgeStyle = STATUS_META[r.status]?.badge ?? STATUS_META.New.badge
                      return (
                        <article
                          key={r.id}
                          className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-mono text-xs font-semibold text-teal-300">{r.request_ref}</p>
                              <h3 className="mt-1 text-base font-semibold text-white">{r.full_name}</h3>
                              {r.company_name && (
                                <p className="text-xs text-white/55">{r.company_name}</p>
                              )}
                            </div>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
                            >
                              {r.status}
                            </span>
                          </div>

                          <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs">
                            <div>
                              <dt className="text-white/45">Service</dt>
                              <dd className="mt-0.5 text-white/85">{r.service}</dd>
                            </div>
                            <div>
                              <dt className="text-white/45">Mobile</dt>
                              <dd className="mt-0.5 font-mono text-white/85">{r.mobile_number}</dd>
                            </div>
                            <div>
                              <dt className="text-white/45">Preferred Date</dt>
                              <dd className="mt-0.5 text-white/75">{r.preferred_date || "—"}</dd>
                            </div>
                            <div>
                              <dt className="text-white/45">Received</dt>
                              <dd className="mt-0.5 text-white/75">{fmt(r.created_at)}</dd>
                            </div>
                          </dl>

                          <button
                            type="button"
                            onClick={() => setSelected(r.id)}
                            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/35 bg-teal-500/15 py-2.5 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/25 hover:text-white"
                          >
                            <Eye className="size-3.5" />
                            View Details
                          </button>
                        </article>
                      )
                    })}
                  </section>
                </>
              ) : (
                <ComingSoonPanel title={activeNavMeta.label} icon={activeNavMeta.icon} onBack={() => setActiveNav("consultations")} />
              )}
            </div>
          </main>
        </div>
      </div>

      {selected && <DetailPanel id={selected} onClose={() => setSelected(null)} listKey={key} />}
    </div>
  )
}

function ComingSoonPanel({
  title,
  icon: Icon,
  onBack,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  onBack: () => void
}) {
  return (
    <section className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-500/15 text-teal-300">
        <Icon className="size-7" />
      </div>
      <span className="mt-5 inline-flex items-center rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
        Coming Soon
      </span>
      <h2 className="mt-4 text-2xl font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-white/60">
        This module is not yet active in the workspace. Use Consultation Requests to review and manage client inquiries.
      </p>
      <button
        type="button"
        onClick={onBack}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500"
      >
        <Inbox className="size-4" />
        Go to Consultation Requests
      </button>
    </section>
  )
}

function DetailPanel({ id, onClose, listKey }: { id: string; onClose: () => void; listKey: string }) {
  const url = `/api/admin/consultations/${id}`
  const { data, mutate } = useSWR<{
    request: Detail
    history: {
      id: string
      from_status: string | null
      to_status: string
      changed_by_email: string | null
      created_at: string
    }[]
  }>(url, fetcher)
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
  const badgeStyle = r ? STATUS_META[r.status]?.badge ?? STATUS_META.New.badge : ""

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Request details"
    >
      <div className="scrollbar-hide h-full w-full max-w-lg overflow-y-auto border-l border-white/15 bg-slate-950 p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-lg font-semibold text-white">
              {r?.request_ref ?? "Loading..."}
            </h2>
            {r && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
              >
                {r.status}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X className="size-3.5" />
            Close
          </button>
        </div>

        {!r && (
          <div className="py-12 text-center text-sm text-white/55">Loading request details...</div>
        )}

        {r && (
          <>
            <dl className="mb-6 grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm">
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
                  <dd className="whitespace-pre-wrap break-words text-white/90">{v || "-"}</dd>
                </div>
              ))}
            </dl>

            <form
              key={`${r.id}-${r.status}-${r.assigned_staff ?? ""}-${r.internal_remarks ?? ""}`}
              onSubmit={save}
              className="flex flex-col gap-3.5 border-t border-white/10 pt-5"
            >
              <label className="text-sm font-medium text-white/85">
                Status
                <select name="status" defaultValue={r.status} className={`${fieldClass} mt-1.5 w-full`}>
                  {CONSULTATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-white/85">
                Assigned staff
                <input
                  name="assignedStaff"
                  defaultValue={r.assigned_staff ?? ""}
                  maxLength={120}
                  placeholder="Staff member name"
                  className={`${fieldClass} mt-1.5 w-full`}
                />
              </label>

              <label className="text-sm font-medium text-white/85">
                Internal remarks
                <textarea
                  name="internalRemarks"
                  defaultValue={r.internal_remarks ?? ""}
                  rows={4}
                  maxLength={2000}
                  placeholder="Add follow-up notes for internal team..."
                  className={`${fieldClass} mt-1.5 w-full resize-y`}
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="mt-1 rounded-full bg-teal-600 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
              {message && (
                <p role="status" className="text-sm text-teal-200">
                  {message}
                </p>
              )}
            </form>

            {data.history.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-5">
                <h3 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-white">
                  <MessageSquareText className="size-4 text-teal-300" />
                  Status history
                </h3>
                <ul className="space-y-2 text-xs text-white/65">
                  {data.history.map((h) => (
                    <li key={h.id} className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                      <span className="text-white/85">{fmt(h.created_at)}:</span>{" "}
                      {h.from_status ?? "New"} → {h.to_status}
                      {h.changed_by_email ? ` by ${h.changed_by_email}` : ""}
                    </li>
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
