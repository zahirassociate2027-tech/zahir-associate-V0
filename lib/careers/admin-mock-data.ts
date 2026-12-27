import type {
  RequirementStatus,
  RoleCategoryKey,
  TalentArrangement,
  TalentStatus,
} from "./mock-data"

export type TalentPoolMock = {
  id: string
  reference: string
  fullName: string
  email: string
  mobile: string
  profession: string
  categoryKey: RoleCategoryKey
  skills: string
  experience: string
  arrangements: TalentArrangement[]
  availability: string
  cvMetadata: string
  status: TalentStatus
  assignedRequirementRef: string | null
  consentRecorded: boolean
  isSample: true
}

export type ClientRequirementMock = {
  id: string
  reference: string
  companyName: string
  contactPerson: string
  email: string
  mobile: string
  requiredRole: string
  categoryKey: RoleCategoryKey
  headcount: number
  duration: string
  location: string
  skills: string
  scope: string
  status: RequirementStatus
  matchedTalentRef: string | null
  isSample: true
}

/**
 * PHASE 01 FICTIONAL DATA — ADMIN PREVIEW ONLY.
 * Kept isolated from /lib/careers/mock-data.ts so public /careers never
 * imports or bundles mock candidate or client records. Zero CV URLs.
 */
export const MOCK_TALENT_POOL: TalentPoolMock[] = [
  {
    id: "tp-mock-01",
    reference: "ZA-TP-MOCK-101",
    fullName: "Fictional Candidate A",
    email: "candidate.a@example.invalid",
    mobile: "+880 1XXX-000101",
    profession: "Accounts Executive",
    categoryKey: "accounting",
    skills: "Bookkeeping, Bank Reconciliation, Tally, Excel",
    experience: "3–5 years",
    arrangements: ["Full-time", "Client-site"],
    availability: "Immediate",
    cvMetadata: "sample-cv-a.pdf (245 KB · not stored)",
    status: "Received",
    assignedRequirementRef: null,
    consentRecorded: true,
    isSample: true,
  },
  {
    id: "tp-mock-02",
    reference: "ZA-TP-MOCK-102",
    fullName: "Fictional Candidate B",
    email: "candidate.b@example.invalid",
    mobile: "+880 1XXX-000102",
    profession: "VAT & Tax Specialist",
    categoryKey: "tax-vat",
    skills: "Mushak Records, TDS/VDS, Tax Return Prep",
    experience: "5–8 years",
    arrangements: ["Part-time", "Short-term / Project", "Remote"],
    availability: "Within 2 weeks",
    cvMetadata: "sample-cv-b.docx (310 KB · not stored)",
    status: "Shortlisted",
    assignedRequirementRef: null,
    consentRecorded: true,
    isSample: true,
  },
  {
    id: "tp-mock-03",
    reference: "ZA-TP-MOCK-103",
    fullName: "Fictional Candidate C",
    email: "candidate.c@example.invalid",
    mobile: "+880 1XXX-000103",
    profession: "Internal Audit Officer",
    categoryKey: "internal-audit",
    skills: "Internal Controls, Voucher Audit, Stock Check",
    experience: "3–5 years",
    arrangements: ["Short-term / Project", "Client-site"],
    availability: "Within 1 month",
    cvMetadata: "sample-cv-c.pdf (402 KB · not stored)",
    status: "Interview",
    assignedRequirementRef: "ZA-CR-MOCK-202",
    consentRecorded: true,
    isSample: true,
  },
  {
    id: "tp-mock-04",
    reference: "ZA-TP-MOCK-104",
    fullName: "Fictional Candidate D",
    email: "candidate.d@example.invalid",
    mobile: "+880 1XXX-000104",
    profession: "Corporate Compliance Associate",
    categoryKey: "corporate-compliance",
    skills: "AGM Minutes, Share Registers, RJSC Documentation",
    experience: "1–3 years",
    arrangements: ["Full-time", "Remote"],
    availability: "Immediate",
    cvMetadata: "sample-cv-d.doc (196 KB · not stored)",
    status: "Offered",
    assignedRequirementRef: "ZA-CR-MOCK-203",
    consentRecorded: true,
    isSample: true,
  },
  {
    id: "tp-mock-05",
    reference: "ZA-TP-MOCK-105",
    fullName: "Fictional Candidate E",
    email: "candidate.e@example.invalid",
    mobile: "+880 1XXX-000105",
    profession: "Payroll & Finance Support",
    categoryKey: "other",
    skills: "Payroll Sheets, ERP Entry, Document Filing",
    experience: "1–3 years",
    arrangements: ["Part-time", "Remote"],
    availability: "By project / flexible",
    cvMetadata: "sample-cv-e.pdf (260 KB · not stored)",
    status: "Assigned",
    assignedRequirementRef: "ZA-CR-MOCK-201",
    consentRecorded: true,
    isSample: true,
  },
  {
    id: "tp-mock-06",
    reference: "ZA-TP-MOCK-106",
    fullName: "Fictional Candidate F",
    email: "candidate.f@example.invalid",
    mobile: "+880 1XXX-000106",
    profession: "Junior Bookkeeper",
    categoryKey: "accounting",
    skills: "Cashbook, Invoice Entry, Excel",
    experience: "0–1 years",
    arrangements: ["Full-time"],
    availability: "Immediate",
    cvMetadata: "sample-cv-f.pdf (180 KB · not stored)",
    status: "Closed",
    assignedRequirementRef: null,
    consentRecorded: true,
    isSample: true,
  },
]

/**
 * PHASE 01 FICTIONAL CLIENT REQUIREMENTS — ADMIN PREVIEW ONLY.
 * Never imported or exposed on public /careers page.
 */
export const MOCK_CLIENT_REQUIREMENTS: ClientRequirementMock[] = [
  {
    id: "cr-mock-01",
    reference: "ZA-CR-MOCK-201",
    companyName: "Fictional Business One Ltd.",
    contactPerson: "Sample Contact One",
    email: "contact1@example.invalid",
    mobile: "+880 1XXX-000201",
    requiredRole: "Payroll & Accounts Support",
    categoryKey: "other",
    headcount: 1,
    duration: "3–6 months",
    location: "Remote / Dhaka",
    skills: "Payroll sheets, basic accounting entries, Excel",
    scope: "Fictional preview requirement for monthly payroll documentation and routine entry support.",
    status: "Assigned",
    matchedTalentRef: "ZA-TP-MOCK-105",
    isSample: true,
  },
  {
    id: "cr-mock-02",
    reference: "ZA-CR-MOCK-202",
    companyName: "Fictional Business Two Corp.",
    contactPerson: "Sample Contact Two",
    email: "contact2@example.invalid",
    mobile: "+880 1XXX-000202",
    requiredRole: "Internal Audit Officer",
    categoryKey: "internal-audit",
    headcount: 2,
    duration: "Short-term / Project",
    location: "Dhaka (Client-site)",
    skills: "Voucher verification, inventory check, control review",
    scope: "Fictional preview requirement for quarterly stock and payment voucher verification.",
    status: "Matching",
    matchedTalentRef: "ZA-TP-MOCK-103",
    isSample: true,
  },
  {
    id: "cr-mock-03",
    reference: "ZA-CR-MOCK-203",
    companyName: "Fictional Business Three Pvt.",
    contactPerson: "Sample Contact Three",
    email: "contact3@example.invalid",
    mobile: "+880 1XXX-000203",
    requiredRole: "Corporate Compliance Associate",
    categoryKey: "corporate-compliance",
    headcount: 1,
    duration: "6–12 months",
    location: "Hybrid, Dhaka",
    skills: "Minutes drafting, statutory register upkeep, routine filing prep",
    scope: "Fictional preview requirement for maintaining board records and compliance calendars.",
    status: "Proposed",
    matchedTalentRef: "ZA-TP-MOCK-104",
    isSample: true,
  },
  {
    id: "cr-mock-04",
    reference: "ZA-CR-MOCK-204",
    companyName: "Fictional Business Four Trading",
    contactPerson: "Sample Contact Four",
    email: "contact4@example.invalid",
    mobile: "+880 1XXX-000204",
    requiredRole: "VAT & Tax Support Executive",
    categoryKey: "tax-vat",
    headcount: 1,
    duration: "Ongoing / Full-time",
    location: "Chattogram (Client-site)",
    skills: "VAT registers, TDS tracking, monthly documentation",
    scope: "Fictional preview requirement for ongoing routine tax and VAT record coordination.",
    status: "New",
    matchedTalentRef: null,
    isSample: true,
  },
]
