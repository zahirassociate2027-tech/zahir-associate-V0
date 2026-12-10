"use client"

import { useRef, useState } from "react"
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  CONSULTATION_METHODS,
  CONSULTATION_SERVICES,
  consultationInputSchema,
  todayInDhaka,
  type ConsultationService,
  type ConsultationSource,
} from "@/lib/consultation/schema"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialService?: ConsultationService
  source: ConsultationSource
}

type Result = { reference: string | null; duplicate: boolean }

const fieldClass =
  "w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-400/30 aria-[invalid=true]:border-red-400"
const labelClass = "mb-1.5 block text-sm font-medium text-white/85"

function Field({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label} {required ? <span className="text-teal-300" aria-hidden="true">*</span> : <span className="text-xs font-normal text-white/45">(optional)</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}

export function ConsultationModal({ open, onOpenChange, initialService, source }: Props) {
  const idempotencyKey = useRef(crypto.randomUUID())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setServerError(null)

    const form = new FormData(event.currentTarget)
    const payload = {
      fullName: String(form.get("fullName") ?? ""),
      companyName: String(form.get("companyName") ?? ""),
      mobile: String(form.get("mobile") ?? ""),
      email: String(form.get("email") ?? ""),
      service: String(form.get("service") ?? ""),
      method: String(form.get("method") ?? ""),
      preferredDate: String(form.get("preferredDate") ?? ""),
      preferredTime: String(form.get("preferredTime") ?? ""),
      requirements: String(form.get("requirements") ?? ""),
      privacyConsent: form.get("privacyConsent") === "on",
      website: String(form.get("website") ?? ""),
      source,
      idempotencyKey: idempotencyKey.current,
    }

    const check = consultationInputSchema.safeParse(payload)
    if (!check.success) {
      const next: Record<string, string> = {}
      for (const issue of check.error.issues) next[String(issue.path[0])] ??= issue.message
      setErrors(next)
      document.getElementById(Object.keys(next)[0] === "privacyConsent" ? "privacyConsent" : Object.keys(next)[0])?.focus()
      return
    }
    setErrors({})
    setSubmitting(true)

    try {
      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.ok) {
        setResult({ reference: data.reference ?? null, duplicate: Boolean(data.duplicate) })
      } else if (res.status === 422 && data?.fieldErrors) {
        setErrors(data.fieldErrors)
      } else {
        setServerError(data?.message ?? "We could not submit your request. Please try again.")
      }
    } catch {
      setServerError("Network error. Please check your connection and try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const minDate = todayInDhaka()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-slate-950 p-0 text-white shadow-2xl sm:max-w-2xl">
        <div className="border-b border-white/10 bg-gradient-to-r from-slate-900 to-teal-950/60 px-5 py-5 sm:px-7">
          <DialogHeader className="text-left">
            <DialogTitle className="text-xl font-semibold text-white sm:text-2xl">Request a Consultation</DialogTitle>
            <DialogDescription className="text-sm text-white/65">
              Free to submit. Your request is not an appointment until our team confirms it with you.
            </DialogDescription>
          </DialogHeader>
        </div>

        {result ? (
          <div className="flex flex-col items-center gap-4 px-6 py-10 text-center" role="status">
            <CheckCircle2 aria-hidden="true" className="size-14 text-teal-400" />
            <p className="max-w-md text-base leading-relaxed text-white/90">
              Thank you for contacting Zahir &amp; Associate. Your consultation request has been received. Our team will contact you to confirm your appointment.
            </p>
            {result.duplicate && (
              <p className="max-w-md text-sm text-amber-200">
                We already have a recent request from you for this service, so no new request was created.
              </p>
            )}
            {result.reference && (
              <div className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-5 py-3">
                <p className="text-xs uppercase tracking-widest text-teal-200">Reference number</p>
                <p className="mt-1 font-mono text-xl font-semibold text-white">{result.reference}</p>
              </div>
            )}
            <button type="button" onClick={() => onOpenChange(false)} className="mt-2 rounded-full bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 px-5 py-5 sm:px-7 sm:py-6">
            <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="fullName" label="Full Name" required error={errors.fullName}>
                <input id="fullName" name="fullName" type="text" autoComplete="name" maxLength={120} className={fieldClass} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "fullName-error" : undefined} />
              </Field>
              <Field id="companyName" label="Company Name" error={errors.companyName}>
                <input id="companyName" name="companyName" type="text" autoComplete="organization" maxLength={160} className={fieldClass} />
              </Field>
              <Field id="mobile" label="Mobile Number" required error={errors.mobile}>
                <input id="mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX or +8801XXXXXXXXX" className={fieldClass} aria-invalid={!!errors.mobile} aria-describedby={errors.mobile ? "mobile-error" : undefined} />
              </Field>
              <Field id="email" label="Email Address" error={errors.email}>
                <input id="email" name="email" type="email" autoComplete="email" maxLength={254} className={fieldClass} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
              </Field>
              <Field id="service" label="Required Service" required error={errors.service}>
                <select id="service" name="service" defaultValue={initialService ?? ""} className={fieldClass} aria-invalid={!!errors.service} aria-describedby={errors.service ? "service-error" : undefined}>
                  <option value="" disabled>Select a service</option>
                  {CONSULTATION_SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field id="method" label="Preferred Consultation Method" required error={errors.method}>
                <select id="method" name="method" defaultValue="" className={fieldClass} aria-invalid={!!errors.method} aria-describedby={errors.method ? "method-error" : undefined}>
                  <option value="" disabled>Select a method</option>
                  {CONSULTATION_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field id="preferredDate" label="Preferred Date" error={errors.preferredDate}>
                <input id="preferredDate" name="preferredDate" type="date" min={minDate} className={`${fieldClass} [color-scheme:dark]`} aria-invalid={!!errors.preferredDate} aria-describedby={errors.preferredDate ? "preferredDate-error" : undefined} />
              </Field>
              <Field id="preferredTime" label="Preferred Time (Bangladesh time)" error={errors.preferredTime}>
                <input id="preferredTime" name="preferredTime" type="time" className={`${fieldClass} [color-scheme:dark]`} />
              </Field>
            </div>

            <Field id="requirements" label="Brief Requirements" error={errors.requirements}>
              <textarea id="requirements" name="requirements" rows={3} maxLength={1500} placeholder="Briefly describe what you need. Please do not share confidential financial documents here." className={`${fieldClass} resize-y`} />
            </Field>

            <div>
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-white/80">
                <input id="privacyConsent" name="privacyConsent" type="checkbox" className="mt-1 size-4 shrink-0 accent-teal-500" aria-invalid={!!errors.privacyConsent} aria-describedby={errors.privacyConsent ? "privacyConsent-error" : undefined} />
                <span>I agree that Zahir &amp; Associate may use these details to contact me about this consultation request. <span className="text-teal-300" aria-hidden="true">*</span></span>
              </label>
              {errors.privacyConsent && <p id="privacyConsent-error" role="alert" className="mt-1 text-xs text-red-300">{errors.privacyConsent}</p>}
            </div>

            {serverError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-3 text-sm text-red-200">
                <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {submitting ? "Submitting..." : serverError ? "Try Again" : "Request Consultation"}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
