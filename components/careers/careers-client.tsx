"use client"

import { useRef, useState } from "react"
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  FileText,
  Info,
  Layers,
  Loader2,
  Scale,
  ShieldCheck,
  Upload,
  UserPlus,
} from "lucide-react"
import {
  AVAILABILITY_OPTIONS,
  EXPERIENCE_LEVELS,
  ROLE_CATEGORIES,
  TALENT_ARRANGEMENTS,
  WORK_DURATIONS,
  clientRequirementPreviewSchema,
  talentPoolPreviewSchema,
  validateCvFile,
  type RoleCategory,
  type TalentArrangement,
} from "@/lib/careers/mock-data"

type ActiveTab = "talent" | "support"

type TalentReceipt = {
  reference: string | null
  duplicate: boolean
  profession: string
  arrangements: string
  fileName: string
  fileSize: string
  mode: string
  message: string
}

type SupportReceipt = {
  reference: string | null
  duplicate: boolean
  role: string
  headcount: number
  duration: string
  mode: string
  message: string
}

const fieldClass =
  "w-full rounded-xl border border-white/15 bg-slate-900/85 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-400/25 aria-[invalid=true]:border-rose-400"
const labelClass = "mb-1.5 block text-sm font-medium text-white/85"

const CATEGORY_STYLES: Record<
  RoleCategory["accent"],
  { ring: string; iconBg: string; icon: React.ComponentType<{ className?: string }> }
> = {
  teal: { ring: "hover:border-teal-300/45", iconBg: "border-teal-300/30 bg-teal-500/15 text-teal-200", icon: BookOpenCheck },
  navy: { ring: "hover:border-sky-300/40", iconBg: "border-sky-300/25 bg-slate-800 text-sky-200", icon: ShieldCheck },
  gold: { ring: "hover:border-amber-300/45", iconBg: "border-amber-300/30 bg-amber-300/15 text-amber-200", icon: Scale },
  emerald: { ring: "hover:border-emerald-300/45", iconBg: "border-emerald-300/30 bg-emerald-500/15 text-emerald-200", icon: BriefcaseBusiness },
  slate: { ring: "hover:border-white/30", iconBg: "border-white/15 bg-white/10 text-white/80", icon: Layers },
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `za-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`
}

export function CareersClient() {
  const formSectionRef = useRef<HTMLElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [activeTab, setActiveTab] = useState<ActiveTab>("talent")

  // Talent Pool state
  const [profession, setProfession] = useState("Accounting")
  const [arrangements, setArrangements] = useState<TalentArrangement[]>([])
  const [cvFile, setCvFile] = useState<File | null>(null)
  const [talentErrors, setTalentErrors] = useState<Record<string, string>>({})
  const [talentBannerError, setTalentBannerError] = useState<string | null>(null)
  const [talentSubmitting, setTalentSubmitting] = useState(false)
  const [talentReceipt, setTalentReceipt] = useState<TalentReceipt | null>(null)
  const [talentKey, setTalentKey] = useState<string>(() => makeIdempotencyKey())

  // Client Requirement state
  const [requiredRole, setRequiredRole] = useState("Accounting")
  const [supportErrors, setSupportErrors] = useState<Record<string, string>>({})
  const [supportBannerError, setSupportBannerError] = useState<string | null>(null)
  const [supportSubmitting, setSupportSubmitting] = useState(false)
  const [supportReceipt, setSupportReceipt] = useState<SupportReceipt | null>(null)
  const [supportKey, setSupportKey] = useState<string>(() => makeIdempotencyKey())

  function openFormForCategory(tab: ActiveTab, categoryTitle: string) {
    setActiveTab(tab)
    if (tab === "talent") {
      setTalentReceipt(null)
      setTalentBannerError(null)
      setProfession(categoryTitle)
      setTalentErrors((prev) => {
        const next = { ...prev }
        delete next.profession
        return next
      })
    } else {
      setSupportReceipt(null)
      setSupportBannerError(null)
      setRequiredRole(categoryTitle)
      setSupportErrors((prev) => {
        const next = { ...prev }
        delete next.requiredRole
        return next
      })
    }
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function toggleArrangement(option: TalentArrangement) {
    setArrangements((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option],
    )
    setTalentErrors((prev) => {
      const next = { ...prev }
      delete next.arrangements
      return next
    })
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    setCvFile(file)
    const err = validateCvFile(file)
    setTalentErrors((prev) => {
      const next = { ...prev }
      if (err) next.cvFile = err
      else delete next.cvFile
      return next
    })
  }

  async function handleTalentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (talentSubmitting) return
    setTalentBannerError(null)

    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const payload = {
      fullName: String(form.get("fullName") ?? ""),
      email: String(form.get("email") ?? ""),
      mobile: String(form.get("mobile") ?? ""),
      profession,
      qualifications: String(form.get("qualifications") ?? ""),
      skills: String(form.get("skills") ?? ""),
      experience: String(form.get("experience") ?? ""),
      arrangements,
      availability: String(form.get("availability") ?? ""),
      consent: form.get("consent") === "on",
      idempotencyKey: talentKey,
      website: String(form.get("website") ?? ""),
    }

    const parsed = talentPoolPreviewSchema.safeParse(payload)
    const nextErrors: Record<string, string> = {}
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form")
        nextErrors[key] ??= issue.message
      }
    }
    const fileError = validateCvFile(cvFile)
    if (fileError) nextErrors.cvFile = fileError

    if (Object.keys(nextErrors).length > 0 || !parsed.success || !cvFile) {
      setTalentErrors(nextErrors)
      return
    }

    setTalentErrors({})
    setTalentSubmitting(true)

    try {
      const multipart = new FormData()
      multipart.set("fullName", parsed.data.fullName)
      multipart.set("email", parsed.data.email)
      multipart.set("mobile", parsed.data.mobile)
      multipart.set("profession", parsed.data.profession)
      multipart.set("qualifications", parsed.data.qualifications)
      multipart.set("skills", parsed.data.skills)
      multipart.set("experience", parsed.data.experience)
      for (const arr of parsed.data.arrangements) multipart.append("arrangements", arr)
      multipart.set("availability", parsed.data.availability)
      multipart.set("consent", "true")
      multipart.set("idempotencyKey", talentKey)
      multipart.set("website", String(form.get("website") ?? ""))
      multipart.set("cvFile", cvFile)

      const res = await fetch("/api/careers/talent", {
        method: "POST",
        body: multipart,
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        duplicate?: boolean
        reference?: string | null
        mode?: string
        safeFilename?: string
        fileSizeBytes?: number
        message?: string
        fieldErrors?: Record<string, string>
      }

      if (!res.ok || !data.ok) {
        if (data.fieldErrors) setTalentErrors(data.fieldErrors)
        setTalentBannerError(data.message ?? "Unable to submit your enlistment right now. Please try again.")
        return
      }

      setTalentReceipt({
        reference: data.reference ?? null,
        duplicate: Boolean(data.duplicate),
        profession: parsed.data.profession,
        arrangements: parsed.data.arrangements.join(", "),
        fileName: data.safeFilename ?? cvFile.name,
        fileSize: formatSize(data.fileSizeBytes ?? cvFile.size),
        mode: data.mode ?? "sandbox",
        message: data.message ?? "Your enlistment has been recorded.",
      })

      formEl.reset()
      setArrangements([])
      setCvFile(null)
      setTalentKey(makeIdempotencyKey())
      if (fileInputRef.current) fileInputRef.current.value = ""
    } catch {
      setTalentBannerError("Network error while submitting. Please try again.")
    } finally {
      setTalentSubmitting(false)
    }
  }

  async function handleSupportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (supportSubmitting) return
    setSupportBannerError(null)

    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const rawCount = Number(form.get("headcount") ?? 0)
    const payload = {
      companyName: String(form.get("companyName") ?? ""),
      contactPerson: String(form.get("contactPerson") ?? ""),
      email: String(form.get("email") ?? ""),
      mobile: String(form.get("mobile") ?? ""),
      requiredRole,
      headcount: Number.isFinite(rawCount) ? rawCount : 0,
      duration: String(form.get("duration") ?? ""),
      location: String(form.get("location") ?? ""),
      skills: String(form.get("skills") ?? ""),
      scope: String(form.get("scope") ?? ""),
      consent: form.get("consent") === "on",
      idempotencyKey: supportKey,
      website: String(form.get("website") ?? ""),
    }

    const parsed = clientRequirementPreviewSchema.safeParse(payload)
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form")
        nextErrors[key] ??= issue.message
      }
      setSupportErrors(nextErrors)
      return
    }

    setSupportErrors({})
    setSupportSubmitting(true)

    try {
      const res = await fetch("/api/careers/requirements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        duplicate?: boolean
        reference?: string | null
        mode?: string
        message?: string
        fieldErrors?: Record<string, string>
      }

      if (!res.ok || !data.ok) {
        if (data.fieldErrors) setSupportErrors(data.fieldErrors)
        setSupportBannerError(data.message ?? "Unable to submit your requirement right now. Please try again.")
        return
      }

      setSupportReceipt({
        reference: data.reference ?? null,
        duplicate: Boolean(data.duplicate),
        role: parsed.data.requiredRole,
        headcount: parsed.data.headcount,
        duration: parsed.data.duration,
        mode: data.mode ?? "sandbox",
        message: data.message ?? "Your requirement has been recorded privately.",
      })

      formEl.reset()
      setSupportKey(makeIdempotencyKey())
    } catch {
      setSupportBannerError("Network error while submitting. Please try again.")
    } finally {
      setSupportSubmitting(false)
    }
  }

  return (
    <>
      {/* Phase 02 Isolated Sandbox Banner */}
      <div
        role="note"
        className="mx-auto mb-10 flex max-w-7xl items-start gap-3 rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-3.5 text-sm leading-relaxed text-amber-100 sm:px-5"
      >
        <Info aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-amber-300" />
        <p>
          <span className="font-semibold text-amber-200">Phase 02 Isolated Test Mode:</span> Submissions are validated
          server-side (including actual PDF/DOC/DOCX file-type inspection, duplicate checks, and rate limits) in an{" "}
          <span className="font-semibold">isolated local sandbox</span>. Real CV collection and production database writes
          are disabled pending Manager approval. Please submit fictional test records only. Enlistment is not a job
          guarantee.
        </p>
      </div>

      {/* Role Categories (No Client Names / Logos / Public Profiles) */}
      <section aria-labelledby="role-categories-heading" className="mx-auto max-w-7xl">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-200">Areas of Support</p>
          <h2 id="role-categories-heading" className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Professional Role Categories
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
            All enlistment, review, and assignment coordination are handled exclusively by Zahir &amp; Associate. No
            client details, applicant profiles, CVs, or commercial terms are displayed publicly.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ROLE_CATEGORIES.map((category) => {
            const style = CATEGORY_STYLES[category.accent]
            const Icon = style.icon
            return (
              <article
                key={category.key}
                className={`flex flex-col rounded-2xl border border-white/12 bg-white/[0.045] p-6 backdrop-blur-md transition hover:bg-white/[0.06] ${style.ring}`}
              >
                <span className={`inline-flex size-11 items-center justify-center rounded-2xl border ${style.iconBg}`}>
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-white">{category.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-300">{category.summary}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5 text-[11px] text-slate-200">
                  {category.typicalAreas.map((area) => (
                    <li
                      key={area}
                      className="rounded-full border border-white/12 bg-slate-950/60 px-2.5 py-1"
                    >
                      {area}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openFormForCategory("talent", category.title)}
                    className="flex-1 rounded-full bg-teal-600/90 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-500"
                  >
                    Join Talent Pool
                  </button>
                  <button
                    type="button"
                    onClick={() => openFormForCategory("support", category.title)}
                    className="flex-1 rounded-full border border-amber-200/35 bg-amber-300/10 px-3.5 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/20"
                  >
                    Request Support
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* Dual Forms Section */}
      <section
        id="careers-forms"
        ref={formSectionRef}
        aria-label="Talent Pool and Professional Support forms"
        className="mx-auto mt-16 max-w-4xl scroll-mt-28 rounded-3xl border border-teal-200/20 bg-gradient-to-br from-teal-950/45 via-slate-950/90 to-slate-950 p-5 shadow-2xl sm:p-9"
      >
        <div
          role="tablist"
          aria-label="Select application type"
          className="grid gap-2.5 rounded-2xl border border-white/10 bg-slate-950/70 p-2 sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            id="tab-talent"
            aria-selected={activeTab === "talent"}
            aria-controls="panel-talent"
            onClick={() => setActiveTab("talent")}
            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              activeTab === "talent"
                ? "bg-teal-600 text-white shadow-md"
                : "text-white/70 hover:bg-white/5 hover:text-white"
            }`}
          >
            <UserPlus aria-hidden="true" className="size-4 shrink-0" />
            Join Our Talent Pool
          </button>
          <button
            type="button"
            role="tab"
            id="tab-support"
            aria-selected={activeTab === "support"}
            aria-controls="panel-support"
            onClick={() => setActiveTab("support")}
            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              activeTab === "support"
                ? "bg-amber-300 text-slate-950 shadow-md"
                : "text-white/70 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Building2 aria-hidden="true" className="size-4 shrink-0" />
            Request Professional Support
          </button>
        </div>

        {/* Tab Panel 1: Join Our Talent Pool */}
        {activeTab === "talent" && (
          <div id="panel-talent" role="tabpanel" aria-labelledby="tab-talent" className="mt-7">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-white">Join Our Talent Pool</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Submit your qualifications, skills, availability, work preferences, and sample CV to Zahir &amp;
                Associate. All communication and selection remain solely with our office; enlistment is not a job
                guarantee.
              </p>
            </div>

            {talentReceipt ? (
              <div
                role="status"
                className="mt-7 flex flex-col items-center rounded-2xl border border-teal-400/35 bg-teal-500/10 px-6 py-10 text-center"
              >
                <CheckCircle2 aria-hidden="true" className="size-12 text-teal-300" />
                <h3 className="mt-4 text-xl font-semibold text-white">
                  {talentReceipt.duplicate ? "Duplicate Submission Detected" : "Talent Pool Entry Recorded"}
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-200">{talentReceipt.message}</p>
                <div className="mt-5 grid w-full max-w-md gap-2 rounded-xl border border-white/10 bg-slate-950/75 p-4 text-left text-xs text-slate-300 sm:text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Reference:</span>
                    <span className="font-mono font-semibold text-teal-200">
                      {talentReceipt.reference ?? "Already received within 24h"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Mode:</span>
                    <span className="font-medium capitalize text-amber-200">{talentReceipt.mode} (isolated)</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Category:</span>
                    <span className="truncate font-medium text-white">{talentReceipt.profession}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Preferences:</span>
                    <span className="truncate font-medium text-white">{talentReceipt.arrangements}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Sanitized CV:</span>
                    <span className="truncate font-medium text-white">
                      {talentReceipt.fileName} ({talentReceipt.fileSize})
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTalentReceipt(null)}
                  className="mt-6 rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  Submit Another Test Entry
                </button>
              </div>
            ) : (
              <form onSubmit={handleTalentSubmit} noValidate className="mt-7 space-y-5">
                {talentBannerError && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{talentBannerError}</span>
                  </div>
                )}

                {/* Honeypot */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="tp-website">Leave blank</label>
                  <input id="tp-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="tp-fullName" className={labelClass}>
                      Full Name <span className="text-teal-300">*</span>
                    </label>
                    <input id="tp-fullName" name="fullName" type="text" autoComplete="name" maxLength={120} placeholder="e.g., Fictional Test Candidate" aria-invalid={Boolean(talentErrors.fullName)} className={fieldClass} />
                    {talentErrors.fullName && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.fullName}</p>}
                  </div>

                  <div>
                    <label htmlFor="tp-email" className={labelClass}>
                      Email Address <span className="text-teal-300">*</span>
                    </label>
                    <input id="tp-email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="sample@example.invalid" aria-invalid={Boolean(talentErrors.email)} className={fieldClass} />
                    {talentErrors.email && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="tp-mobile" className={labelClass}>
                      Mobile Number <span className="text-teal-300">*</span>
                    </label>
                    <input id="tp-mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="01XXXXXXXXX or +8801XXXXXXXXX" aria-invalid={Boolean(talentErrors.mobile)} className={fieldClass} />
                    {talentErrors.mobile && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.mobile}</p>}
                  </div>

                  <div>
                    <label htmlFor="tp-profession" className={labelClass}>
                      Profession / Role Category <span className="text-teal-300">*</span>
                    </label>
                    <select id="tp-profession" value={profession} onChange={(e) => setProfession(e.target.value)} aria-invalid={Boolean(talentErrors.profession)} className={fieldClass}>
                      {ROLE_CATEGORIES.map((c) => (
                        <option key={c.key} value={c.title}>{c.title}</option>
                      ))}
                    </select>
                    {talentErrors.profession && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.profession}</p>}
                  </div>

                  <div>
                    <label htmlFor="tp-experience" className={labelClass}>
                      Experience <span className="text-teal-300">*</span>
                    </label>
                    <select id="tp-experience" name="experience" defaultValue="" aria-invalid={Boolean(talentErrors.experience)} className={fieldClass}>
                      <option value="" disabled>Select experience level</option>
                      {EXPERIENCE_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>{lvl}</option>
                      ))}
                    </select>
                    {talentErrors.experience && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.experience}</p>}
                  </div>

                  <div>
                    <label htmlFor="tp-availability" className={labelClass}>
                      Availability <span className="text-teal-300">*</span>
                    </label>
                    <select id="tp-availability" name="availability" defaultValue="" aria-invalid={Boolean(talentErrors.availability)} className={fieldClass}>
                      <option value="" disabled>Select availability</option>
                      {AVAILABILITY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                    {talentErrors.availability && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.availability}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="tp-qualifications" className={labelClass}>
                    Academic &amp; Professional Qualifications <span className="text-teal-300">*</span>
                  </label>
                  <input id="tp-qualifications" name="qualifications" type="text" maxLength={500} placeholder="e.g., BBA/MBA in Accounting, CA (Part-Qualified), CMA" aria-invalid={Boolean(talentErrors.qualifications)} className={fieldClass} />
                  {talentErrors.qualifications && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.qualifications}</p>}
                </div>

                <div>
                  <label htmlFor="tp-skills" className={labelClass}>
                    Key Skills <span className="text-teal-300">*</span>
                  </label>
                  <input id="tp-skills" name="skills" type="text" maxLength={500} placeholder="e.g., Bookkeeping, VAT registers, reconciliation, Excel" aria-invalid={Boolean(talentErrors.skills)} className={fieldClass} />
                  {talentErrors.skills && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.skills}</p>}
                </div>

                <fieldset>
                  <legend className={labelClass}>
                    Preferred Working Arrangement <span className="text-teal-300">*</span>
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {TALENT_ARRANGEMENTS.map((option) => {
                      const active = arrangements.includes(option)
                      return (
                        <label
                          key={option}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                            active
                              ? "border-teal-300/60 bg-teal-500/20 text-teal-100"
                              : "border-white/15 bg-slate-900/70 text-white/75 hover:border-white/30 hover:text-white"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleArrangement(option)}
                            className="size-3.5 accent-teal-500"
                          />
                          {option}
                        </label>
                      )
                    })}
                  </div>
                  {talentErrors.arrangements && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.arrangements}</p>}
                </fieldset>

                <div>
                  <label htmlFor="tp-cv" className={labelClass}>
                    CV Attachment (PDF, DOC, or DOCX · max 5 MB) <span className="text-teal-300">*</span>
                  </label>
                  <label
                    htmlFor="tp-cv"
                    className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition ${
                      talentErrors.cvFile
                        ? "border-rose-400/70 bg-rose-500/10"
                        : "border-teal-300/35 bg-slate-900/60 hover:border-teal-300/60 hover:bg-teal-950/30"
                    }`}
                  >
                    {cvFile ? (
                      <>
                        <FileText aria-hidden="true" className="size-7 text-teal-300" />
                        <span className="max-w-full truncate text-sm font-medium text-white">{cvFile.name}</span>
                        <span className="text-xs text-teal-200/80">
                          {formatSize(cvFile.size)} · Server checks actual file bytes on submit
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload aria-hidden="true" className="size-7 text-teal-300/90" />
                        <span className="text-sm font-medium text-white/90">Choose a fictional PDF, DOC, or DOCX file</span>
                        <span className="text-xs text-white/50">Do not attach a real personal CV during isolated testing</span>
                      </>
                    )}
                  </label>
                  <input
                    ref={fileInputRef}
                    id="tp-cv"
                    name="cvFile"
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    aria-invalid={Boolean(talentErrors.cvFile)}
                    className="sr-only"
                  />
                  {talentErrors.cvFile && (
                    <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-300">
                      <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>{talentErrors.cvFile}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-200">
                    <input name="consent" type="checkbox" aria-invalid={Boolean(talentErrors.consent)} className="mt-1 size-4 shrink-0 accent-teal-500" />
                    <span>
                      I consent to Zahir &amp; Associate recording this submission with a consent timestamp (365-day
                      retention policy, admin-deletable) and understand that enlistment is not a job guarantee.{" "}
                      <span className="text-teal-300">*</span>
                    </span>
                  </label>
                  {talentErrors.consent && <p role="alert" className="mt-1.5 text-xs text-rose-300">{talentErrors.consent}</p>}
                </div>

                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-white/50">Submit-only · rate-limited · private admin access only.</p>
                  <button
                    type="submit"
                    disabled={talentSubmitting}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-600 px-7 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {talentSubmitting ? (
                      <>
                        <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Validating &amp; Submitting...
                      </>
                    ) : (
                      <>
                        Submit to Talent Pool <ArrowRight aria-hidden="true" className="size-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Tab Panel 2: Request Professional Support */}
        {activeTab === "support" && (
          <div id="panel-support" role="tabpanel" aria-labelledby="tab-support" className="mt-7">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-white">Request Professional Support</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Share your business&apos;s support requirements privately with Zahir &amp; Associate. All screening,
                communication, and allocation are managed solely by our office.
              </p>
            </div>

            {supportReceipt ? (
              <div
                role="status"
                className="mt-7 flex flex-col items-center rounded-2xl border border-amber-300/35 bg-amber-300/10 px-6 py-10 text-center"
              >
                <CheckCircle2 aria-hidden="true" className="size-12 text-amber-300" />
                <h3 className="mt-4 text-xl font-semibold text-white">
                  {supportReceipt.duplicate ? "Duplicate Requirement Detected" : "Requirement Recorded Privately"}
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-200">{supportReceipt.message}</p>
                <div className="mt-5 grid w-full max-w-md gap-2 rounded-xl border border-white/10 bg-slate-950/75 p-4 text-left text-xs text-slate-300 sm:text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Reference:</span>
                    <span className="font-mono font-semibold text-amber-200">
                      {supportReceipt.reference ?? "Already received within 24h"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Mode:</span>
                    <span className="font-medium capitalize text-teal-200">{supportReceipt.mode} (isolated)</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Required Role:</span>
                    <span className="truncate font-medium text-white">{supportReceipt.role}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Professionals:</span>
                    <span className="font-medium text-white">{supportReceipt.headcount}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Duration:</span>
                    <span className="truncate font-medium text-white">{supportReceipt.duration}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSupportReceipt(null)}
                  className="mt-6 rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  Submit Another Test Requirement
                </button>
              </div>
            ) : (
              <form onSubmit={handleSupportSubmit} noValidate className="mt-7 space-y-5">
                {supportBannerError && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{supportBannerError}</span>
                  </div>
                )}

                {/* Honeypot */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="cr-website">Leave blank</label>
                  <input id="cr-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cr-companyName" className={labelClass}>
                      Company Name <span className="text-amber-200">*</span>
                    </label>
                    <input id="cr-companyName" name="companyName" type="text" autoComplete="organization" maxLength={160} placeholder="e.g., Fictional Business Ltd." aria-invalid={Boolean(supportErrors.companyName)} className={fieldClass} />
                    {supportErrors.companyName && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.companyName}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-contactPerson" className={labelClass}>
                      Contact Person <span className="text-amber-200">*</span>
                    </label>
                    <input id="cr-contactPerson" name="contactPerson" type="text" autoComplete="name" maxLength={120} placeholder="e.g., Fictional Contact" aria-invalid={Boolean(supportErrors.contactPerson)} className={fieldClass} />
                    {supportErrors.contactPerson && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.contactPerson}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-email" className={labelClass}>
                      Email Address <span className="text-amber-200">*</span>
                    </label>
                    <input id="cr-email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="contact@example.invalid" aria-invalid={Boolean(supportErrors.email)} className={fieldClass} />
                    {supportErrors.email && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-mobile" className={labelClass}>
                      Mobile Number <span className="text-amber-200">*</span>
                    </label>
                    <input id="cr-mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="01XXXXXXXXX or +8801XXXXXXXXX" aria-invalid={Boolean(supportErrors.mobile)} className={fieldClass} />
                    {supportErrors.mobile && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.mobile}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-requiredRole" className={labelClass}>
                      Required Role Category <span className="text-amber-200">*</span>
                    </label>
                    <select id="cr-requiredRole" value={requiredRole} onChange={(e) => setRequiredRole(e.target.value)} aria-invalid={Boolean(supportErrors.requiredRole)} className={fieldClass}>
                      {ROLE_CATEGORIES.map((c) => (
                        <option key={c.key} value={c.title}>{c.title}</option>
                      ))}
                    </select>
                    {supportErrors.requiredRole && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.requiredRole}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-headcount" className={labelClass}>
                      Number of Professionals <span className="text-amber-200">*</span>
                    </label>
                    <input id="cr-headcount" name="headcount" type="number" min={1} max={50} defaultValue={1} aria-invalid={Boolean(supportErrors.headcount)} className={fieldClass} />
                    {supportErrors.headcount && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.headcount}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-duration" className={labelClass}>
                      Work Duration <span className="text-amber-200">*</span>
                    </label>
                    <select id="cr-duration" name="duration" defaultValue="" aria-invalid={Boolean(supportErrors.duration)} className={fieldClass}>
                      <option value="" disabled>Select work duration</option>
                      {WORK_DURATIONS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    {supportErrors.duration && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.duration}</p>}
                  </div>

                  <div>
                    <label htmlFor="cr-location" className={labelClass}>
                      Location / Arrangement <span className="text-amber-200">*</span>
                    </label>
                    <input id="cr-location" name="location" type="text" maxLength={120} placeholder="e.g., Dhaka (Client-site), Hybrid, Remote" aria-invalid={Boolean(supportErrors.location)} className={fieldClass} />
                    {supportErrors.location && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.location}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="cr-skills" className={labelClass}>
                    Required Skills <span className="text-amber-200">*</span>
                  </label>
                  <input id="cr-skills" name="skills" type="text" maxLength={500} placeholder="e.g., Ledger upkeep, VAT documentation, internal audit checks" aria-invalid={Boolean(supportErrors.skills)} className={fieldClass} />
                  {supportErrors.skills && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.skills}</p>}
                </div>

                <div>
                  <label htmlFor="cr-scope" className={labelClass}>
                    Brief Scope <span className="text-amber-200">*</span>
                  </label>
                  <textarea id="cr-scope" name="scope" rows={3} maxLength={1500} placeholder="Summarize your requirement. Do not share confidential financial data here." aria-invalid={Boolean(supportErrors.scope)} className={`${fieldClass} resize-y`} />
                  {supportErrors.scope && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.scope}</p>}
                </div>

                <div>
                  <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-200">
                    <input name="consent" type="checkbox" aria-invalid={Boolean(supportErrors.consent)} className="mt-1 size-4 shrink-0 accent-amber-300" />
                    <span>
                      I consent to Zahir &amp; Associate recording this requirement privately (with a consent timestamp
                      and 365-day retention policy) for review and coordination. <span className="text-amber-200">*</span>
                    </span>
                  </label>
                  {supportErrors.consent && <p role="alert" className="mt-1.5 text-xs text-rose-300">{supportErrors.consent}</p>}
                </div>

                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-white/50">Submit-only · rate-limited · never shared publicly.</p>
                  <button
                    type="submit"
                    disabled={supportSubmitting}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-amber-300 px-7 py-3 text-sm font-semibold text-slate-950 shadow-lg transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {supportSubmitting ? (
                      <>
                        <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Submitting...
                      </>
                    ) : (
                      <>
                        Submit Support Request <ArrowRight aria-hidden="true" className="size-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </>
  )
}
