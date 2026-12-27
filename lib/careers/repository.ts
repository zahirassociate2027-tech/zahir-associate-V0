import "server-only"
import { randomUUID } from "crypto"
import { createServiceClient } from "@/lib/supabase/admin"
import {
  CONSENT_VERSION,
  DEFAULT_RETENTION_DAYS,
  categoryKeyFromLabel,
  type AssignmentStatus,
  type RequirementStatus,
  type RoleCategoryKey,
  type TalentArrangement,
  type TalentStatus,
} from "./mock-data"
import { MOCK_CLIENT_REQUIREMENTS, MOCK_TALENT_POOL } from "./admin-mock-data"
import { createSignedCvToken, logCareerEvent, verifySignedCvToken, type VerifiedCv } from "./security"

export type CareerBackendMode = "sandbox" | "supabase"

export type CareerTalentRecord = {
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
  arrangements: TalentArrangement[]
  availability: string
  consentAccepted: boolean
  consentAt: string
  consentVersion: string
  retentionUntil: string
  cvSafeFilename: string | null
  cvMimeType: string | null
  cvSizeBytes: number | null
  cvDeletedAt: string | null
  cvStoragePath: string | null
  status: TalentStatus
  internalNotes: string | null
  createdAt: string
  updatedAt: string
  isSample: boolean
}

export type CareerRequirementRecord = {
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

export type CareerAssignmentRecord = {
  id: string
  talentId: string
  talentRef: string
  requirementId: string
  requirementRef: string
  status: AssignmentStatus
  notes: string | null
  assignedByEmail: string | null
  createdAt: string
  updatedAt: string
}

export type CareerHistoryRecord = {
  id: string
  entityType: "talent" | "requirement" | "assignment" | "cv" | "retention"
  entityId: string | null
  entityRef: string | null
  action: string
  fromValue: string | null
  toValue: string | null
  summary: string | null
  actorEmail: string | null
  createdAt: string
}

type AdminActor = { userId: string; email: string }

type SandboxState = {
  seqTalent: number
  seqReq: number
  talent: Array<CareerTalentRecord & { idempotencyKey: string; ipHash: string; deletedAt: string | null }>
  requirements: Array<CareerRequirementRecord & { idempotencyKey: string; ipHash: string; deletedAt: string | null }>
  assignments: CareerAssignmentRecord[]
  history: CareerHistoryRecord[]
  cvBlobs: Map<string, { bytes: Buffer; mime: string; safeFilename: string }>
}

function makeSamplePdfBuffer(reference: string): Buffer {
  // Minimal valid PDF document containing strictly fictional placeholder text.
  const body = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] >> endobj\n%% Fictional Sandbox Sample ${reference}\n%%EOF\n`
  return Buffer.from(body, "utf8")
}

function retentionIso(days = DEFAULT_RETENTION_DAYS): string {
  return new Date(Date.now() + days * 86_400_000).toISOString()
}

function makeInitialSandbox(): SandboxState {
  const now = new Date().toISOString()
  const cvBlobs = new Map<string, { bytes: Buffer; mime: string; safeFilename: string }>()

  const talent = MOCK_TALENT_POOL.map((item, idx) => {
    const id = `sbx-tp-${String(idx + 1).padStart(2, "0")}`
    const safeName = `sample-cv-${String.fromCharCode(97 + idx)}.pdf`
    const storagePath = `sandbox/talent/${id}/${safeName}`
    const buf = makeSamplePdfBuffer(item.reference)
    cvBlobs.set(storagePath, { bytes: buf, mime: "application/pdf", safeFilename: safeName })

    return {
      id,
      reference: item.reference,
      fullName: item.fullName,
      email: item.email,
      mobile: item.mobile,
      categoryKey: item.categoryKey,
      profession: item.profession,
      qualifications: idx % 2 === 0 ? "BBA / MBA (Accounting) — Fictional" : "CA Part-Qualified / B.Com — Fictional",
      skills: item.skills,
      experience: item.experience,
      arrangements: item.arrangements,
      availability: item.availability,
      consentAccepted: true,
      consentAt: now,
      consentVersion: CONSENT_VERSION,
      retentionUntil: retentionIso(DEFAULT_RETENTION_DAYS),
      cvSafeFilename: safeName,
      cvMimeType: "application/pdf",
      cvSizeBytes: buf.length,
      cvDeletedAt: null,
      cvStoragePath: storagePath,
      status: item.status,
      internalNotes: "Fictional Phase 02 isolated test record.",
      idempotencyKey: `seed-tp-key-${item.id}-000000`,
      ipHash: "seed-sandbox-hash",
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      isSample: true,
    }
  })

  const requirements = MOCK_CLIENT_REQUIREMENTS.map((item, idx) => ({
    id: `sbx-cr-${String(idx + 1).padStart(2, "0")}`,
    reference: item.reference,
    companyName: item.companyName,
    contactPerson: item.contactPerson,
    email: item.email,
    mobile: item.mobile,
    categoryKey: item.categoryKey,
    requiredRole: item.requiredRole,
    headcount: item.headcount,
    duration: item.duration,
    location: item.location,
    skills: item.skills,
    scope: item.scope,
    consentAccepted: true,
    consentAt: now,
    consentVersion: CONSENT_VERSION,
    retentionUntil: retentionIso(DEFAULT_RETENTION_DAYS),
    status: item.status,
    internalNotes: "Fictional Phase 02 isolated client requirement.",
    idempotencyKey: `seed-cr-key-${item.id}-000000`,
    ipHash: "seed-sandbox-hash",
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    isSample: true,
  }))

  const assignments: CareerAssignmentRecord[] = [
    {
      id: "sbx-asg-01",
      talentId: "sbx-tp-05",
      talentRef: "ZA-TP-MOCK-105",
      requirementId: "sbx-cr-01",
      requirementRef: "ZA-CR-MOCK-201",
      status: "Assigned",
      notes: "Fictional assigned example managed by ZA.",
      assignedByEmail: "admin@example.invalid",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sbx-asg-02",
      talentId: "sbx-tp-03",
      talentRef: "ZA-TP-MOCK-103",
      requirementId: "sbx-cr-02",
      requirementRef: "ZA-CR-MOCK-202",
      status: "Interview",
      notes: "Fictional ZA interview coordination.",
      assignedByEmail: "admin@example.invalid",
      createdAt: now,
      updatedAt: now,
    },
  ]

  const history: CareerHistoryRecord[] = [
    {
      id: "sbx-hist-01",
      entityType: "assignment",
      entityId: "sbx-asg-01",
      entityRef: "ZA-TP-MOCK-105 ↔ ZA-CR-MOCK-201",
      action: "assignment_updated",
      fromValue: null,
      toValue: "Assigned",
      summary: "Seeded fictional ZA-controlled assignment.",
      actorEmail: "admin@example.invalid",
      createdAt: now,
    },
  ]

  return { seqTalent: 10, seqReq: 10, talent, requirements, assignments, history, cvBlobs }
}

// Keep singleton across Next.js route invocations within the same dev/test process.
const globalForCareers = globalThis as typeof globalThis & { __zaCareersSandbox?: SandboxState }

function getSandbox(): SandboxState {
  if (!globalForCareers.__zaCareersSandbox) {
    globalForCareers.__zaCareersSandbox = makeInitialSandbox()
  }
  return globalForCareers.__zaCareersSandbox
}

export function _resetCareersSandboxForTest(): void {
  globalForCareers.__zaCareersSandbox = makeInitialSandbox()
}

export function getCareersBackendMode(): CareerBackendMode {
  if (
    process.env.CAREERS_BACKEND === "supabase" &&
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return "supabase"
  }
  return "sandbox"
}

function makeReference(prefix: "ZA-TP" | "ZA-CR", seq: number): string {
  const d = new Date()
  const yy = String(d.getUTCFullYear()).slice(-2)
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0")
  const dd = String(d.getUTCDate()).padStart(2, "0")
  return `${prefix}-SBX-${yy}${mm}${dd}-${String(seq).padStart(4, "0")}`
}

function pushHistory(
  state: SandboxState,
  entry: Omit<CareerHistoryRecord, "id" | "createdAt">,
): void {
  state.history.unshift({
    id: `sbx-h-${randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  })
  if (state.history.length > 250) state.history.length = 250
}

export type SubmitTalentInput = {
  idempotencyKey: string
  fullName: string
  email: string
  mobile: string
  profession: string
  qualifications: string
  skills: string
  experience: string
  arrangements: TalentArrangement[]
  availability: string
  ipHash: string
  cv: VerifiedCv & { ok: true }
  cvBuffer: Buffer
}

export type SubmitRequirementInput = {
  idempotencyKey: string
  companyName: string
  contactPerson: string
  email: string
  mobile: string
  requiredRole: string
  headcount: number
  duration: string
  location: string
  skills: string
  scope: string
  ipHash: string
}

export type SubmitResult =
  | { ok: true; duplicate: boolean; reference: string | null; mode: CareerBackendMode; consentAt: string }
  | { ok: false; code: "rate_limited" | "storage_error" | "db_error"; message: string }

export async function submitTalentRecord(input: SubmitTalentInput): Promise<SubmitResult> {
  const mode = getCareersBackendMode()
  const categoryKey = categoryKeyFromLabel(input.profession)
  const storagePath = `${mode}/talent/${randomUUID()}/${input.cv.safeFilename}`
  const consentAt = new Date().toISOString()

  if (mode === "supabase") {
    const db = createServiceClient()
    const { error: uploadErr } = await db.storage
      .from("career-cvs-private")
      .upload(storagePath, input.cvBuffer, {
        contentType: input.cv.detectedMime,
        upsert: false,
      })
    if (uploadErr) {
      logCareerEvent("talent_cv_upload_failed")
      return { ok: false, code: "storage_error", message: "Could not store your CV securely. Please try again." }
    }

    const { data, error } = await db.rpc("submit_career_talent", {
      p_idempotency_key: input.idempotencyKey,
      p_full_name: input.fullName,
      p_email: input.email,
      p_mobile: input.mobile,
      p_category_key: categoryKey,
      p_profession: input.profession,
      p_qualifications: input.qualifications,
      p_skills: input.skills,
      p_experience: input.experience,
      p_arrangements: input.arrangements,
      p_availability: input.availability,
      p_consent_version: CONSENT_VERSION,
      p_cv_storage_path: storagePath,
      p_cv_safe_filename: input.cv.safeFilename,
      p_cv_mime_type: input.cv.detectedMime,
      p_cv_size_bytes: input.cv.sizeBytes,
      p_cv_sha256: input.cv.sha256,
      p_ip_hash: input.ipHash,
    })

    if (error?.code === "RL001") {
      await db.storage.from("career-cvs-private").remove([storagePath])
      return { ok: false, code: "rate_limited", message: "Too many submissions. Please wait a few minutes." }
    }
    const row = Array.isArray(data) ? data[0] : data
    if (error || !row) {
      await db.storage.from("career-cvs-private").remove([storagePath])
      logCareerEvent("talent_submit_db_failed")
      return { ok: false, code: "db_error", message: "Could not save your enlistment right now. Please try again." }
    }
    if (row.out_duplicate) {
      await db.storage.from("career-cvs-private").remove([storagePath])
    }
    return { ok: true, duplicate: Boolean(row.out_duplicate), reference: row.out_ref ?? null, mode, consentAt }
  }

  // Isolated sandbox mode (no DB writes, no public disk writes)
  const state = getSandbox()
  const existingByKey = state.talent.find((t) => t.idempotencyKey === input.idempotencyKey)
  if (existingByKey) {
    return { ok: true, duplicate: true, reference: existingByKey.reference, mode, consentAt: existingByKey.consentAt }
  }

  const cutoff = Date.now() - 24 * 60 * 60 * 1000
  const recentDupe = state.talent.find(
    (t) =>
      !t.deletedAt &&
      t.status !== "Closed" &&
      t.email.toLowerCase() === input.email.toLowerCase() &&
      t.categoryKey === categoryKey &&
      new Date(t.createdAt).getTime() > cutoff,
  )
  if (recentDupe) {
    // Never disclose an existing submitter's reference on a 24h email+category match.
    return { ok: true, duplicate: true, reference: null, mode, consentAt }
  }

  state.seqTalent += 1
  const id = `sbx-tp-${randomUUID().slice(0, 8)}`
  const reference = makeReference("ZA-TP", state.seqTalent)
  state.cvBlobs.set(storagePath, {
    bytes: input.cvBuffer,
    mime: input.cv.detectedMime,
    safeFilename: input.cv.safeFilename,
  })

  state.talent.unshift({
    id,
    reference,
    fullName: input.fullName,
    email: input.email,
    mobile: input.mobile,
    categoryKey,
    profession: input.profession,
    qualifications: input.qualifications,
    skills: input.skills,
    experience: input.experience,
    arrangements: input.arrangements,
    availability: input.availability,
    consentAccepted: true,
    consentAt,
    consentVersion: CONSENT_VERSION,
    retentionUntil: retentionIso(DEFAULT_RETENTION_DAYS),
    cvSafeFilename: input.cv.safeFilename,
    cvMimeType: input.cv.detectedMime,
    cvSizeBytes: input.cv.sizeBytes,
    cvDeletedAt: null,
    cvStoragePath: storagePath,
    status: "Received",
    internalNotes: null,
    idempotencyKey: input.idempotencyKey,
    ipHash: input.ipHash,
    deletedAt: null,
    createdAt: consentAt,
    updatedAt: consentAt,
    isSample: true,
  })

  pushHistory(state, {
    entityType: "talent",
    entityId: id,
    entityRef: reference,
    action: "submitted",
    fromValue: null,
    toValue: "Received",
    summary: "Talent Pool sandbox submission validated with consent timestamp.",
    actorEmail: null,
  })

  logCareerEvent("talent_submitted_sandbox", { categoryKey, sizeBytes: input.cv.sizeBytes })
  return { ok: true, duplicate: false, reference, mode, consentAt }
}

export async function submitRequirementRecord(input: SubmitRequirementInput): Promise<SubmitResult> {
  const mode = getCareersBackendMode()
  const categoryKey = categoryKeyFromLabel(input.requiredRole)
  const consentAt = new Date().toISOString()

  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db.rpc("submit_career_requirement", {
      p_idempotency_key: input.idempotencyKey,
      p_company_name: input.companyName,
      p_contact_person: input.contactPerson,
      p_email: input.email,
      p_mobile: input.mobile,
      p_category_key: categoryKey,
      p_required_role: input.requiredRole,
      p_headcount: input.headcount,
      p_duration: input.duration,
      p_location: input.location,
      p_skills: input.skills,
      p_scope: input.scope,
      p_consent_version: CONSENT_VERSION,
      p_ip_hash: input.ipHash,
    })

    if (error?.code === "RL001") {
      return { ok: false, code: "rate_limited", message: "Too many submissions. Please wait a few minutes." }
    }
    const row = Array.isArray(data) ? data[0] : data
    if (error || !row) {
      logCareerEvent("requirement_submit_db_failed")
      return { ok: false, code: "db_error", message: "Could not save your request right now. Please try again." }
    }
    return { ok: true, duplicate: Boolean(row.out_duplicate), reference: row.out_ref ?? null, mode, consentAt }
  }

  const state = getSandbox()
  const existingByKey = state.requirements.find((r) => r.idempotencyKey === input.idempotencyKey)
  if (existingByKey) {
    return { ok: true, duplicate: true, reference: existingByKey.reference, mode, consentAt: existingByKey.consentAt }
  }

  const cutoff = Date.now() - 24 * 60 * 60 * 1000
  const recentDupe = state.requirements.find(
    (r) =>
      !r.deletedAt &&
      r.status !== "Closed" &&
      r.email.toLowerCase() === input.email.toLowerCase() &&
      r.requiredRole.toLowerCase() === input.requiredRole.toLowerCase() &&
      new Date(r.createdAt).getTime() > cutoff,
  )
  if (recentDupe) {
    return { ok: true, duplicate: true, reference: null, mode, consentAt }
  }

  state.seqReq += 1
  const id = `sbx-cr-${randomUUID().slice(0, 8)}`
  const reference = makeReference("ZA-CR", state.seqReq)

  state.requirements.unshift({
    id,
    reference,
    companyName: input.companyName,
    contactPerson: input.contactPerson,
    email: input.email,
    mobile: input.mobile,
    categoryKey,
    requiredRole: input.requiredRole,
    headcount: input.headcount,
    duration: input.duration,
    location: input.location,
    skills: input.skills,
    scope: input.scope,
    consentAccepted: true,
    consentAt,
    consentVersion: CONSENT_VERSION,
    retentionUntil: retentionIso(DEFAULT_RETENTION_DAYS),
    status: "New",
    internalNotes: null,
    idempotencyKey: input.idempotencyKey,
    ipHash: input.ipHash,
    deletedAt: null,
    createdAt: consentAt,
    updatedAt: consentAt,
    isSample: true,
  })

  pushHistory(state, {
    entityType: "requirement",
    entityId: id,
    entityRef: reference,
    action: "submitted",
    fromValue: null,
    toValue: "New",
    summary: "Client Requirement sandbox submission validated with consent timestamp.",
    actorEmail: null,
  })

  logCareerEvent("requirement_submitted_sandbox", { categoryKey, headcount: input.headcount })
  return { ok: true, duplicate: false, reference, mode, consentAt }
}

export async function listAdminCareerData(): Promise<{
  mode: CareerBackendMode
  talent: CareerTalentRecord[]
  requirements: CareerRequirementRecord[]
  assignments: CareerAssignmentRecord[]
  history: CareerHistoryRecord[]
  retentionDays: number
}> {
  const mode = getCareersBackendMode()
  if (mode === "supabase") {
    const db = createServiceClient()
    const [tRes, rRes, aRes, hRes] = await Promise.all([
      db
        .from("career_talent_profiles")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("career_client_requirements")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200),
      db.from("career_assignments").select("*").order("updated_at", { ascending: false }).limit(300),
      db.from("career_activity_history").select("*").order("created_at", { ascending: false }).limit(200),
    ])
    if (tRes.error || rRes.error || aRes.error || hRes.error) {
      throw new Error("Failed to query careers data from Supabase.")
    }

    const talent: CareerTalentRecord[] = (tRes.data ?? []).map((row) => ({
      id: row.id,
      reference: row.reference,
      fullName: row.full_name,
      email: row.email,
      mobile: row.mobile,
      categoryKey: row.category_key,
      profession: row.profession,
      qualifications: row.qualifications,
      skills: row.skills,
      experience: row.experience,
      arrangements: row.arrangements,
      availability: row.availability,
      consentAccepted: row.consent_accepted,
      consentAt: row.consent_at,
      consentVersion: row.consent_version,
      retentionUntil: row.retention_until,
      cvSafeFilename: row.cv_safe_filename,
      cvMimeType: row.cv_mime_type,
      cvSizeBytes: row.cv_size_bytes,
      cvDeletedAt: row.cv_deleted_at,
      cvStoragePath: row.cv_storage_path,
      status: row.status,
      internalNotes: row.internal_notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isSample: false,
    }))
    const talentRefById = new Map(talent.map((t) => [t.id, t.reference]))

    const requirements: CareerRequirementRecord[] = (rRes.data ?? []).map((row) => ({
      id: row.id,
      reference: row.reference,
      companyName: row.company_name,
      contactPerson: row.contact_person,
      email: row.email,
      mobile: row.mobile,
      categoryKey: row.category_key,
      requiredRole: row.required_role,
      headcount: row.headcount,
      duration: row.duration,
      location: row.location,
      skills: row.skills,
      scope: row.scope,
      consentAccepted: row.consent_accepted,
      consentAt: row.consent_at,
      consentVersion: row.consent_version,
      retentionUntil: row.retention_until,
      status: row.status,
      internalNotes: row.internal_notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isSample: false,
    }))
    const reqRefById = new Map(requirements.map((r) => [r.id, r.reference]))

    const assignments: CareerAssignmentRecord[] = (aRes.data ?? []).map((row) => ({
      id: row.id,
      talentId: row.talent_id,
      talentRef: talentRefById.get(row.talent_id) ?? row.talent_id,
      requirementId: row.requirement_id,
      requirementRef: reqRefById.get(row.requirement_id) ?? row.requirement_id,
      status: row.status,
      notes: row.notes,
      assignedByEmail: row.assigned_by_email,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))

    const history: CareerHistoryRecord[] = (hRes.data ?? []).map((row) => ({
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      entityRef: row.entity_ref,
      action: row.action,
      fromValue: row.from_value,
      toValue: row.to_value,
      summary: row.summary,
      actorEmail: row.actor_email,
      createdAt: row.created_at,
    }))

    return { mode, talent, requirements, assignments, history, retentionDays: DEFAULT_RETENTION_DAYS }
  }

  const state = getSandbox()
  return {
    mode,
    talent: state.talent
      .filter((t) => !t.deletedAt)
      .map(({ idempotencyKey: _i, ipHash: _ip, deletedAt: _d, ...rest }) => rest),
    requirements: state.requirements
      .filter((r) => !r.deletedAt)
      .map(({ idempotencyKey: _i, ipHash: _ip, deletedAt: _d, ...rest }) => rest),
    assignments: [...state.assignments],
    history: [...state.history],
    retentionDays: DEFAULT_RETENTION_DAYS,
  }
}

export async function updateTalentRecord(
  id: string,
  patch: { status?: TalentStatus; internalNotes?: string | null },
  actor: AdminActor,
): Promise<{ ok: true; record: CareerTalentRecord } | { ok: false; code: "not_found" | "db_error" }> {
  const mode = getCareersBackendMode()
  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db.rpc("admin_update_career_talent", {
      p_id: id,
      p_status: patch.status ?? null,
      p_internal_notes: patch.internalNotes ?? null,
      p_actor: actor.userId,
    })
    if (error?.code === "P0002") return { ok: false, code: "not_found" }
    if (error || !data) return { ok: false, code: "db_error" }
    return {
      ok: true,
      record: {
        id: data.id,
        reference: data.reference,
        fullName: data.full_name,
        email: data.email,
        mobile: data.mobile,
        categoryKey: data.category_key,
        profession: data.profession,
        qualifications: data.qualifications,
        skills: data.skills,
        experience: data.experience,
        arrangements: data.arrangements,
        availability: data.availability,
        consentAccepted: data.consent_accepted,
        consentAt: data.consent_at,
        consentVersion: data.consent_version,
        retentionUntil: data.retention_until,
        cvSafeFilename: data.cv_safe_filename,
        cvMimeType: data.cv_mime_type,
        cvSizeBytes: data.cv_size_bytes,
        cvDeletedAt: data.cv_deleted_at,
        cvStoragePath: data.cv_storage_path,
        status: data.status,
        internalNotes: data.internal_notes,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        isSample: false,
      },
    }
  }

  const state = getSandbox()
  const target = state.talent.find((t) => t.id === id && !t.deletedAt)
  if (!target) return { ok: false, code: "not_found" }

  const prevStatus = target.status
  if (patch.status && patch.status !== prevStatus) {
    target.status = patch.status
    pushHistory(state, {
      entityType: "talent",
      entityId: target.id,
      entityRef: target.reference,
      action: "status_changed",
      fromValue: prevStatus,
      toValue: patch.status,
      summary: "Admin updated Talent Pool status.",
      actorEmail: actor.email,
    })
  }
  if (patch.internalNotes !== undefined) {
    target.internalNotes = patch.internalNotes
  }
  target.updatedAt = new Date().toISOString()

  const { idempotencyKey: _i, ipHash: _ip, deletedAt: _d, ...publicView } = target
  return { ok: true, record: publicView }
}

export async function updateRequirementRecord(
  id: string,
  patch: { status?: RequirementStatus; internalNotes?: string | null },
  actor: AdminActor,
): Promise<{ ok: true; record: CareerRequirementRecord } | { ok: false; code: "not_found" | "db_error" }> {
  const mode = getCareersBackendMode()
  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db.rpc("admin_update_career_requirement", {
      p_id: id,
      p_status: patch.status ?? null,
      p_internal_notes: patch.internalNotes ?? null,
      p_actor: actor.userId,
    })
    if (error?.code === "P0002") return { ok: false, code: "not_found" }
    if (error || !data) return { ok: false, code: "db_error" }
    return {
      ok: true,
      record: {
        id: data.id,
        reference: data.reference,
        companyName: data.company_name,
        contactPerson: data.contact_person,
        email: data.email,
        mobile: data.mobile,
        categoryKey: data.category_key,
        requiredRole: data.required_role,
        headcount: data.headcount,
        duration: data.duration,
        location: data.location,
        skills: data.skills,
        scope: data.scope,
        consentAccepted: data.consent_accepted,
        consentAt: data.consent_at,
        consentVersion: data.consent_version,
        retentionUntil: data.retention_until,
        status: data.status,
        internalNotes: data.internal_notes,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        isSample: false,
      },
    }
  }

  const state = getSandbox()
  const target = state.requirements.find((r) => r.id === id && !r.deletedAt)
  if (!target) return { ok: false, code: "not_found" }

  const prevStatus = target.status
  if (patch.status && patch.status !== prevStatus) {
    target.status = patch.status
    pushHistory(state, {
      entityType: "requirement",
      entityId: target.id,
      entityRef: target.reference,
      action: "status_changed",
      fromValue: prevStatus,
      toValue: patch.status,
      summary: "Admin updated Client Requirement status.",
      actorEmail: actor.email,
    })
  }
  if (patch.internalNotes !== undefined) {
    target.internalNotes = patch.internalNotes
  }
  target.updatedAt = new Date().toISOString()

  const { idempotencyKey: _i, ipHash: _ip, deletedAt: _d, ...publicView } = target
  return { ok: true, record: publicView }
}

export async function upsertCareerAssignment(
  input: { talentId: string; requirementId: string; status: AssignmentStatus; notes?: string | null },
  actor: AdminActor,
): Promise<{ ok: true; assignment: CareerAssignmentRecord } | { ok: false; code: "not_found" | "db_error" }> {
  const mode = getCareersBackendMode()
  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db.rpc("admin_upsert_career_assignment", {
      p_talent_id: input.talentId,
      p_requirement_id: input.requirementId,
      p_status: input.status,
      p_notes: input.notes ?? null,
      p_actor: actor.userId,
    })
    if (error?.code === "P0002") return { ok: false, code: "not_found" }
    if (error || !data) return { ok: false, code: "db_error" }

    const [tRes, rRes] = await Promise.all([
      db.from("career_talent_profiles").select("reference").eq("id", input.talentId).maybeSingle(),
      db.from("career_client_requirements").select("reference").eq("id", input.requirementId).maybeSingle(),
    ])
    return {
      ok: true,
      assignment: {
        id: data.id,
        talentId: data.talent_id,
        talentRef: tRes.data?.reference ?? input.talentId,
        requirementId: data.requirement_id,
        requirementRef: rRes.data?.reference ?? input.requirementId,
        status: data.status,
        notes: data.notes,
        assignedByEmail: data.assigned_by_email,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    }
  }

  const state = getSandbox()
  const talent = state.talent.find((t) => t.id === input.talentId && !t.deletedAt)
  const req = state.requirements.find((r) => r.id === input.requirementId && !r.deletedAt)
  if (!talent || !req) return { ok: false, code: "not_found" }

  const now = new Date().toISOString()
  let existing = state.assignments.find(
    (a) => a.talentId === talent.id && a.requirementId === req.id,
  )
  const fromStatus = existing?.status ?? null

  if (existing) {
    existing.status = input.status
    existing.notes = input.notes ?? existing.notes
    existing.assignedByEmail = actor.email
    existing.updatedAt = now
  } else {
    existing = {
      id: `sbx-asg-${randomUUID().slice(0, 8)}`,
      talentId: talent.id,
      talentRef: talent.reference,
      requirementId: req.id,
      requirementRef: req.reference,
      status: input.status,
      notes: input.notes ?? null,
      assignedByEmail: actor.email,
      createdAt: now,
      updatedAt: now,
    }
    state.assignments.unshift(existing)
  }

  pushHistory(state, {
    entityType: "assignment",
    entityId: existing.id,
    entityRef: `${talent.reference} ↔ ${req.reference}`,
    action: "assignment_updated",
    fromValue: fromStatus,
    toValue: input.status,
    summary: "ZA-controlled matching/assignment updated.",
    actorEmail: actor.email,
  })

  return { ok: true, assignment: { ...existing } }
}

export async function issueSignedCvLink(
  talentId: string,
  actor: AdminActor,
  ttlSeconds = 60,
): Promise<
  | { ok: true; url: string; expiresAt: string; safeFilename: string; mode: CareerBackendMode }
  | { ok: false; code: "not_found" | "cv_deleted" | "storage_error" }
> {
  const mode = getCareersBackendMode()
  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db
      .from("career_talent_profiles")
      .select("id, reference, cv_storage_path, cv_safe_filename, cv_deleted_at")
      .eq("id", talentId)
      .is("deleted_at", null)
      .maybeSingle()
    if (error || !data) return { ok: false, code: "not_found" }
    if (data.cv_deleted_at || !data.cv_storage_path) return { ok: false, code: "cv_deleted" }

    const { data: signed, error: signErr } = await db.storage
      .from("career-cvs-private")
      .createSignedUrl(data.cv_storage_path, ttlSeconds, { download: data.cv_safe_filename })
    if (signErr || !signed?.signedUrl) return { ok: false, code: "storage_error" }

    await db.from("career_activity_history").insert({
      entity_type: "cv",
      entity_id: data.id,
      entity_ref: data.reference,
      action: "cv_signed_link_issued",
      summary: `Issued ${ttlSeconds}s private signed CV URL.`,
      actor_id: actor.userId,
      actor_email: actor.email,
    })

    return { ok: true, url: signed.signedUrl, expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(), safeFilename: data.cv_safe_filename, mode }
  }

  const state = getSandbox()
  const target = state.talent.find((t) => t.id === talentId && !t.deletedAt)
  if (!target) return { ok: false, code: "not_found" }
  if (target.cvDeletedAt || !target.cvStoragePath || !state.cvBlobs.has(target.cvStoragePath)) {
    return { ok: false, code: "cv_deleted" }
  }

  const { token, expiresAt } = createSignedCvToken(target.id, target.cvStoragePath, ttlSeconds)
  pushHistory(state, {
    entityType: "cv",
    entityId: target.id,
    entityRef: target.reference,
    action: "cv_signed_link_issued",
    fromValue: null,
    toValue: `${ttlSeconds}s TTL`,
    summary: "Short-lived signed CV link issued to authorized admin.",
    actorEmail: actor.email,
  })
  logCareerEvent("cv_signed_link_issued_sandbox", { ttlSeconds })

  return {
    ok: true,
    url: `/api/admin/careers/cv?token=${encodeURIComponent(token)}`,
    expiresAt,
    safeFilename: target.cvSafeFilename ?? "candidate-cv.pdf",
    mode,
  }
}

export async function resolveSignedCvBlob(
  token: string,
): Promise<
  | { ok: true; bytes: Buffer; mime: string; safeFilename: string }
  | { ok: false; code: "invalid" | "expired" | "not_found" }
> {
  const verified = verifySignedCvToken(token)
  if (!verified.ok) return { ok: false, code: verified.reason }

  const state = getSandbox()
  const target = state.talent.find((t) => t.id === verified.payload.talentId && !t.deletedAt)
  if (!target || target.cvDeletedAt || target.cvStoragePath !== verified.payload.storagePath) {
    return { ok: false, code: "not_found" }
  }
  const blob = state.cvBlobs.get(verified.payload.storagePath)
  if (!blob) return { ok: false, code: "not_found" }
  return { ok: true, ...blob }
}

export async function deleteTalentRecord(
  id: string,
  actor: AdminActor,
  options: { cvOnly?: boolean } = {},
): Promise<{ ok: true; cvRemoved: boolean } | { ok: false; code: "not_found" | "db_error" }> {
  const mode = getCareersBackendMode()
  const now = new Date().toISOString()

  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db
      .from("career_talent_profiles")
      .select("id, reference, cv_storage_path, cv_deleted_at")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle()
    if (error || !data) return { ok: false, code: "not_found" }

    let cvRemoved = false
    if (data.cv_storage_path && !data.cv_deleted_at) {
      const { error: remErr } = await db.storage.from("career-cvs-private").remove([data.cv_storage_path])
      cvRemoved = !remErr
    }

    if (options.cvOnly) {
      await db
        .from("career_talent_profiles")
        .update({ cv_deleted_at: now })
        .eq("id", id)
    } else {
      await db
        .from("career_talent_profiles")
        .update({ deleted_at: now, cv_deleted_at: now, internal_notes: "[REDACTED ON DELETE]" })
        .eq("id", id)
      await db.from("career_assignments").delete().eq("talent_id", id)
    }

    await db.from("career_activity_history").insert({
      entity_type: options.cvOnly ? "cv" : "retention",
      entity_id: id,
      entity_ref: data.reference,
      action: options.cvOnly ? "cv_deleted" : "talent_deleted",
      summary: options.cvOnly ? "Private CV deleted from storage." : "Talent record soft-deleted and CV purged.",
      actor_id: actor.userId,
      actor_email: actor.email,
    })

    return { ok: true, cvRemoved }
  }

  const state = getSandbox()
  const target = state.talent.find((t) => t.id === id && !t.deletedAt)
  if (!target) return { ok: false, code: "not_found" }

  let cvRemoved = false
  if (target.cvStoragePath && state.cvBlobs.has(target.cvStoragePath)) {
    state.cvBlobs.delete(target.cvStoragePath)
    cvRemoved = true
  }
  target.cvDeletedAt = now
  target.cvStoragePath = null
  target.updatedAt = now

  if (!options.cvOnly) {
    target.deletedAt = now
    state.assignments = state.assignments.filter((a) => a.talentId !== target.id)
  }

  pushHistory(state, {
    entityType: options.cvOnly ? "cv" : "retention",
    entityId: target.id,
    entityRef: target.reference,
    action: options.cvOnly ? "cv_deleted" : "talent_deleted",
    fromValue: "Active",
    toValue: options.cvOnly ? "CV Purged" : "Deleted",
    summary: options.cvOnly ? "Private CV bytes deleted." : "Talent record deleted and private CV purged.",
    actorEmail: actor.email,
  })
  logCareerEvent(options.cvOnly ? "cv_deleted_sandbox" : "talent_deleted_sandbox", { cvRemoved })

  return { ok: true, cvRemoved }
}

export async function deleteRequirementRecord(
  id: string,
  actor: AdminActor,
): Promise<{ ok: true } | { ok: false; code: "not_found" | "db_error" }> {
  const mode = getCareersBackendMode()
  const now = new Date().toISOString()

  if (mode === "supabase") {
    const db = createServiceClient()
    const { data, error } = await db
      .from("career_client_requirements")
      .select("id, reference")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle()
    if (error || !data) return { ok: false, code: "not_found" }

    await db
      .from("career_client_requirements")
      .update({ deleted_at: now, internal_notes: "[REDACTED ON DELETE]" })
      .eq("id", id)
    await db.from("career_assignments").delete().eq("requirement_id", id)
    await db.from("career_activity_history").insert({
      entity_type: "retention",
      entity_id: id,
      entity_ref: data.reference,
      action: "requirement_deleted",
      summary: "Client requirement deleted per retention/admin control.",
      actor_id: actor.userId,
      actor_email: actor.email,
    })
    return { ok: true }
  }

  const state = getSandbox()
  const target = state.requirements.find((r) => r.id === id && !r.deletedAt)
  if (!target) return { ok: false, code: "not_found" }

  target.deletedAt = now
  target.updatedAt = now
  state.assignments = state.assignments.filter((a) => a.requirementId !== target.id)

  pushHistory(state, {
    entityType: "retention",
    entityId: target.id,
    entityRef: target.reference,
    action: "requirement_deleted",
    fromValue: "Active",
    toValue: "Deleted",
    summary: "Client requirement deleted per retention/admin control.",
    actorEmail: actor.email,
  })
  logCareerEvent("requirement_deleted_sandbox")
  return { ok: true }
}
