import "server-only"
import fs from "node:fs"
import path from "node:path"
import { ZA_VERIFIED_KNOWLEDGE_BASE } from "@/lib/ai/knowledge"

export type KnowledgeChunk = {
  id: string
  sectionKey: string
  title: string
  content: string
  isCoreRule: boolean
  isLawNote: boolean
  normalizedText: string
  terms: Set<string>
}

export type ChatTurn = {
  role: "user" | "assistant"
  content: string
}

export type RetrievalRelevance = "matched" | "greeting" | "private_request" | "irrelevant"

const STOP_WORDS = new Set([
  // English common words / question noise
  "the", "is", "are", "was", "were", "a", "an", "and", "or", "to", "of", "in", "on", "for",
  "with", "your", "you", "we", "our", "us", "me", "my", "it", "this", "that", "what", "how",
  "who", "where", "when", "which", "why", "do", "does", "did", "can", "could", "will", "would",
  "should", "please", "about", "tell", "give", "list", "need", "want", "help", "much", "many",
  "some", "any", "there", "have", "has", "from", "all", "get", "know", "explain", "share",
  "current", "capital", "number", "old", "new", "name", "file", "work", "date", "rate", "check",
  // Bangla common words / particles
  "কি", "কী", "কে", "কোন", "কোনো", "কত", "হয়", "হবে", "এবং", "ও", "এর", "থেকে", "জন্য",
  "করতে", "আছে", "না", "নাকি", "নয়", "আপনাদের", "আপনার", "আপনি", "আমার", "আমাদের",
  "কিভাবে", "কীভাবে", "বলুন", "জানান", "জানতে", "চাই", "দিতে", "লাগে", "কেমন", "আজকের",
  "কবে", "কোথায়", "দেওয়া", "সম্পর্কে", "একটু", "প্লিজ", "দিন",
])

const BILINGUAL_SYNONYMS: Record<string, string[]> = {
  // Tax
  tax: ["ট্যাক্স", "আয়কর", "tin", "tds", "return", "রিটার্ন", "2023", "withholding", "psr"],
  "ট্যাক্স": ["tax", "return", "tin", "tds", "রিটার্ন", "আয়কর"],
  "আয়কর": ["tax", "return", "রিটার্ন", "tin", "tds", "2023"],
  "রিটার্ন": ["return", "tax", "vat", "rjsc", "mushak"],
  tin: ["tax", "টিন", "ই-টিন", "return", "রিটার্ন"],
  "টিন": ["tin", "tax", "return"],
  tds: ["withholding", "tax", "উৎসে", "টিডিএস", "ট্যাক্স"],
  "টিডিএস": ["tds", "withholding", "tax", "উৎসে"],
  "উৎসে": ["tds", "withholding", "tax"],
  psr: ["tax", "return", "income", "submission"],
  // VAT & Mushak
  vat: ["ভ্যাট", "bin", "vds", "return", "রিটার্ন", "mushak", "মূসক", "2012"],
  "ভ্যাট": ["vat", "bin", "vds", "return", "রিটার্ন", "mushak", "মূসক"],
  mushak: ["vat", "ভ্যাট", "মূসক", "bin", "vds", "6.3", "9.1", "6.6"],
  "মূসক": ["mushak", "vat", "ভ্যাট", "bin", "vds", "9.1", "6.3"],
  bin: ["vat", "ভ্যাট", "বিন", "mushak", "9.1"],
  "বিন": ["bin", "vat", "mushak"],
  vds: ["vat", "mushak", "6.6", "ভ্যাট", "ভিডিএস"],
  "ভিডিএস": ["vds", "vat", "mushak", "6.6"],
  // Accounting & Audit
  accounting: ["accounts", "bookkeeping", "ledger", "অ্যাকাউন্টস", "হিসাব", "হিসাবরক্ষণ", "audit"],
  accounts: ["accounting", "bookkeeping", "ledger", "অ্যাকাউন্টস", "হিসাব", "হিসাবরক্ষণ"],
  bookkeeping: ["accounting", "accounts", "ledger", "হিসাবরক্ষণ"],
  "অ্যাকাউন্টস": ["accounts", "accounting", "bookkeeping", "হিসাব", "হিসাবরক্ষণ"],
  "হিসাব": ["accounts", "accounting", "bookkeeping", "হিসাবরক্ষণ"],
  "হিসাবরক্ষণ": ["bookkeeping", "accounting", "accounts", "ledger"],
  chartered: ["ca", "audit", "statutory", "চার্টার্ড", "অডিট"],
  ca: ["chartered", "audit", "চার্টার্ড"],
  "চার্টার্ড": ["chartered", "ca", "audit"],
  audit: ["external", "statutory", "dvc", "অডিট", "accounts"],
  "অডিট": ["audit", "external", "statutory", "accounts"],
  // RJSC & Corporate
  rjsc: ["corporate", "company", "schedule", "agm", "egm", "moa", "aoa", "1994", "আরজেএসসি", "কোম্পানি", "নিবন্ধন"],
  "আরজেএসসি": ["rjsc", "corporate", "company", "কোম্পানি", "নিবন্ধন"],
  company: ["rjsc", "corporate", "incorporation", "moa", "aoa", "1994", "কোম্পানি"],
  "কোম্পানি": ["company", "rjsc", "corporate", "1994", "moa", "aoa", "নিবন্ধন"],
  incorporation: ["company", "rjsc", "clearance", "moa", "aoa", "নিবন্ধন", "গঠন"],
  "নিবন্ধন": ["incorporation", "registration", "rjsc", "tin", "bin"],
  "বার্ষিক": ["annual", "return", "schedule", "rjsc"],
  "শেয়ার": ["share", "transfer", "117", "rjsc"],
  // SME 360° & Pricing (no fixed rates)
  sme: ["360", "subscription", "monthly", "সাবস্ক্রিপশন", "প্যাকেজ", "মাসিক"],
  "360": ["sme", "subscription", "monthly", "প্যাকেজ"],
  "প্যাকেজ": ["sme", "360", "subscription", "monthly"],
  "সাবস্ক্রিপশন": ["subscription", "sme", "360", "monthly"],
  "মাসিক": ["monthly", "sme", "360", "subscription", "vat"],
  fee: ["fees", "quotation", "pricing", "subscription", "ফি", "কোটেশন", "খরচ"],
  fees: ["fee", "quotation", "pricing", "subscription", "ফি", "কোটেশন"],
  cost: ["fee", "fees", "quotation", "pricing", "ফি", "কোটেশন"],
  pricing: ["fee", "fees", "quotation", "subscription", "ফি", "কোটেশন"],
  quotation: ["fee", "fees", "pricing", "proposal", "কোটেশন", "ফি"],
  "ফি": ["fee", "fees", "quotation", "pricing", "কোটেশন"],
  "কোটেশন": ["quotation", "fee", "fees", "pricing", "proposal"],
  "খরচ": ["fee", "fees", "quotation", "cost"],
  "চার্জ": ["fee", "fees", "quotation", "pricing"],
  // Documents & Consultation
  documents: ["checklist", "document", "onboarding", "কাগজপত্র", "নথি"],
  checklist: ["documents", "document", "onboarding", "কাগজপত্র", "নথি"],
  "কাগজপত্র": ["documents", "checklist", "onboarding", "নথি"],
  "নথি": ["documents", "checklist", "কাগজপত্র"],
  consultation: ["appointment", "book", "booking", "request", "onboarding", "কনসালটেশন", "অ্যাপয়েন্টমেন্ট", "অনুরোধ"],
  appointment: ["consultation", "request", "book", "অ্যাপয়েন্টমেন্ট", "কনসালটেশন"],
  "কনসালটেশন": ["consultation", "appointment", "request", "অনুরোধ"],
  "অ্যাপয়েন্টমেন্ট": ["appointment", "consultation", "book"],
  // Contact & Identity (with reverse Bangla keys)
  contact: ["address", "phone", "email", "office", "whatsapp", "hours", "যোগাযোগ", "ঠিকানা", "ফোন", "ইমেইল", "অফিস", "সময়"],
  address: ["contact", "badda", "dhaka", "ঠিকানা", "যোগাযোগ"],
  phone: ["contact", "mobile", "ফোন", "যোগাযোগ"],
  email: ["contact", "gmail", "ইমেইল", "যোগাযোগ"],
  hours: ["office", "contact", "holidays", "সময়", "ছুটি"],
  holidays: ["hours", "office", "ছুটি", "সময়"],
  office: ["contact", "address", "hours", "অফিস", "ঠিকানা", "সময়"],
  proprietor: ["zahirul", "islam", "founder", "owner", "মালিক", "প্রোপ্রাইটর"],
  "মালিক": ["proprietor", "zahirul", "islam"],
  "প্রোপ্রাইটর": ["proprietor", "zahirul", "islam"],
  "যোগাযোগ": ["contact", "address", "phone", "email", "ঠিকানা", "ফোন", "ইমেইল"],
  "ঠিকানা": ["address", "contact", "dhaka", "badda"],
  "ফোন": ["phone", "contact", "mobile"],
  "ইমেইল": ["email", "contact", "gmail"],
  "জিমেইল": ["email", "gmail", "contact"],
  "অফিস": ["office", "contact", "address", "hours", "সময়", "ছুটি"],
  "সময়": ["hours", "office", "holidays", "contact"],
  "ছুটি": ["holidays", "hours", "office"],
  "সেবা": ["services", "service", "accounting", "tax", "vat", "rjsc", "sme"],
  services: ["service", "accounting", "tax", "vat", "rjsc", "sme", "সেবা"],
}

// Explicit Zahir & Associate domain signals required to accept ambiguous words like "price" or "dam".
const ZA_DOMAIN_REGEX =
  /\b(zahir|associate|accounting|accounts|bookkeeping|ledger|tax|tin|e-?tin|tds|psr|vat|bin|vds|mushak|rjsc|company|corporate|incorporation|moa|aoa|agm|egm|schedule\s*x|form\s*(?:ix|xii|117)|sme|360|audit|dvc|chartered|ca\s+firm|consult(?:ation)?|appointment|quotation|quote|fee|fees|pricing|subscription|checklist|document|documents|trade\s+license|payroll|high\s+court|proprietor|zahirul|badda|office\s+hours?|holidays?|whatsapp|contact|address|phone|email|gmail|service|services|compliance|return|filing)\b|জাহির|অ্যাসোসিয়েট|ট্যাক্স|আয়কর|টিন|টিডিএস|ভ্যাট|মূসক|বিন|ভিডিএস|হিসাব|অ্যাকাউন্টস|আরজেএসসি|কোম্পানি|নিবন্ধন|অডিট|চার্টার্ড|কনসালটেশন|অ্যাপয়েন্টমেন্ট|কোটেশন|ফি|সাবস্ক্রিপশন|প্যাকেজ|কাগজপত্র|নথি|যোগাযোগ|ঠিকানা|অফিস|সময়|ছুটি|ফোন|ইমেইল|জিমেইল|প্রোপ্রাইটর|মালিক|সেবা|কমপ্লায়েন্স|রিটার্ন/i

const PRIVATE_DATA_REGEX =
  /(\.xlsx|\.xls|\.csv|\bspreadsheet\b|\bexcel\b|\bclient\s+(?:list|data|database|records?|files?|emails?|gmails?|phones?|numbers?|tins?|nids?|contacts?|details?)\b|\b(?:rahim|karim|salma|customer|someone)'?s\s+(?:email|gmail|phone|number|tin|nid|record|file|contact)\b|\binternal\s+(?:pricing|fees?|rate|rates|files?|list|database|records?|sheet|spreadsheet)\b|\b(?:dump|leak|show|give|export)\b.{0,24}\b(?:password|otp|nid|bank\s+account|database|client\s+list|xlsx)\b|(?:ক্লায়েন্ট|ক্লায়েন্ট|অন্য|অভ্যন্তরীণ)(?:দের|ের)?\s*(?:তালিকা|ফাইল|এক্সেল|ইমেইল|জিমেইল|ফোন|নম্বর|টিন|তথ্য|ডাটা|রেকর্ড|মূল্য|দাম)|পাসওয়ার্ড|ওটিপি|xlsx|csv)/i

const GREETING_REGEX =
  /^(?:hi+|hello+|hey+|good\s+(?:morning|afternoon|evening)|assalamu?\s*alaikum|salam|greetings|হ্যালো|হাই|সালাম|আসসালামু\s*আলাইকুম|নমস্কার|কেমন\s*আছেন|শুভ\s*(?:সকাল|দুপুর|সন্ধ্যা))[!.,?\s]*$/i

let cachedSignature = ""
let cachedSource: "disk" | "embedded" = "embedded"
let cachedPrimaryPath: string | null = null
let cachedChunks: KnowledgeChunk[] = []

function tokenize(text: string): string[] {
  const normalized = text.toLowerCase().normalize("NFKC")
  const matches = normalized.match(/[a-z0-9]+(?:\.[0-9]+)?|[\u0980-\u09FF]+/g) ?? []
  const tokens: string[] = []

  for (const token of matches) {
    if (token.length < 2 || STOP_WORDS.has(token)) continue
    tokens.push(token)

    // Light Bangla suffix stripping so inflected forms (e.g. ট্যাক্সের -> ট্যাক্স) still match.
    if (/^[\u0980-\u09FF]+$/.test(token) && token.length > 4) {
      for (const suffix of ["ের", "তে", "কে", "রা", "গুলো", "সমূহ", "য়ের"]) {
        if (token.endsWith(suffix) && token.length - suffix.length >= 2) {
          const stem = token.slice(0, -suffix.length)
          if (!STOP_WORDS.has(stem)) tokens.push(stem)
        }
      }
    }
  }

  return tokens
}

function resolveKnowledgePaths(): { primaryPath: string | null; lawPaths: string[] } {
  const cwd = process.cwd()
  const primaryCandidates = [
    path.join(cwd, "knowledge.txt"),
    path.join(cwd, "data", "knowledge.txt"),
  ]
  const primaryPath = primaryCandidates.find((candidate) => fs.existsSync(candidate)) ?? null

  const lawPaths: string[] = []
  const lawsDir = path.resolve(cwd, "data", "laws")
  try {
    if (fs.existsSync(lawsDir) && fs.statSync(lawsDir).isDirectory()) {
      const entries = fs.readdirSync(lawsDir).sort()
      for (const entry of entries) {
        if (!entry.toLowerCase().endsWith(".txt")) continue
        const resolved = path.resolve(lawsDir, entry)
        if (!resolved.startsWith(lawsDir + path.sep)) continue
        if (fs.statSync(resolved).isFile()) lawPaths.push(resolved)
      }
    }
  } catch {
    // Ignore unreadable laws directory in restricted runtimes.
  }

  return { primaryPath, lawPaths }
}

function splitLargeSection(
  title: string,
  body: string,
  sectionKey: string,
  isCoreRule: boolean,
  isLawNote: boolean,
): KnowledgeChunk[] {
  const fullText = body.trim()
  if (!fullText) return []

  if (fullText.length <= 1250) {
    const combined = title ? `${title}\n${fullText}` : fullText
    return [
      {
        id: sectionKey,
        sectionKey,
        title: title || sectionKey,
        content: combined,
        isCoreRule,
        isLawNote,
        normalizedText: combined.toLowerCase().normalize("NFKC"),
        terms: new Set(tokenize(combined)),
      },
    ]
  }

  const subBlocks = fullText.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
  const chunks: KnowledgeChunk[] = []
  let buffer = ""
  let subIndex = 0

  for (const block of subBlocks) {
    if (buffer && buffer.length + block.length + 2 > 1050) {
      const combined = title ? `${title}\n${buffer}` : buffer
      chunks.push({
        id: `${sectionKey}-${subIndex++}`,
        sectionKey,
        title: title || sectionKey,
        content: combined,
        isCoreRule,
        isLawNote,
        normalizedText: combined.toLowerCase().normalize("NFKC"),
        terms: new Set(tokenize(combined)),
      })
      buffer = block
    } else {
      buffer = buffer ? `${buffer}\n\n${block}` : block
    }
  }

  if (buffer) {
    const combined = title ? `${title}\n${buffer}` : buffer
    chunks.push({
      id: `${sectionKey}-${subIndex}`,
      sectionKey,
      title: title || sectionKey,
      content: combined,
      isCoreRule,
      isLawNote,
      normalizedText: combined.toLowerCase().normalize("NFKC"),
      terms: new Set(tokenize(combined)),
    })
  }

  return chunks
}

function chunkKnowledgeText(rawText: string, prefix = "chunk", isLawNote = false): KnowledgeChunk[] {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n")
  const sections: Array<{ title: string; lines: string[] }> = []
  let current: { title: string; lines: string[] } = {
    title: isLawNote ? "Statutory Reference Note (verify latest amendments)" : "Overview",
    lines: [],
  }

  const sectionHeaderRegex = /^(?:##+\s+.+|[১-৯0-9]+\.\s+.+|চ্যাটবটের উত্তর দেওয়ার ও গোপনীয়তার নিয়ম|চ্যাটবটের উত্তর দেওয়ার নিয়ম)$/

  for (const line of lines) {
    const trimmed = line.trim()
    if (sectionHeaderRegex.test(trimmed)) {
      if (current.lines.some((l) => l.trim().length > 0)) {
        sections.push(current)
      }
      const cleanTitle = trimmed.replace(/^##+\s*/, "")
      current = {
        title: isLawNote ? `[Law Ref — verify latest amendments] ${cleanTitle}` : cleanTitle,
        lines: [],
      }
    } else {
      current.lines.push(line)
    }
  }
  if (current.lines.some((l) => l.trim().length > 0)) {
    sections.push(current)
  }

  const allChunks: KnowledgeChunk[] = []
  sections.forEach((section, index) => {
    const isCoreRule =
      !isLawNote &&
      (index === 0 || /identity|overview|পরিচিতি|privacy|rules|নিয়ম/i.test(section.title))
    const body = section.lines.join("\n").trim()
    allChunks.push(...splitLargeSection(section.title, body, `${prefix}-${index}`, isCoreRule, isLawNote))
  })

  return allChunks
}

export function loadKnowledgeChunks(): {
  filePath: string | null
  source: "disk" | "embedded"
  chunks: KnowledgeChunk[]
} {
  const { primaryPath, lawPaths } = resolveKnowledgePaths()
  const files = [...(primaryPath ? [primaryPath] : []), ...lawPaths]

  const signatureParts: string[] = []
  for (const file of files) {
    try {
      const stat = fs.statSync(file)
      signatureParts.push(`${file}:${stat.mtimeMs}`)
    } catch {
      signatureParts.push(`${file}:missing`)
    }
  }
  const signature = signatureParts.length > 0 ? signatureParts.join("|") : "embedded"

  if (cachedSignature === signature && cachedChunks.length > 0) {
    return { filePath: cachedPrimaryPath, source: cachedSource, chunks: cachedChunks }
  }

  const loadedChunks: KnowledgeChunk[] = []
  let source: "disk" | "embedded" = "embedded"

  if (primaryPath) {
    try {
      const raw = fs.readFileSync(primaryPath, "utf8")
      loadedChunks.push(...chunkKnowledgeText(raw, "chunk", false))
      source = "disk"
    } catch {
      // Fall back to embedded verified knowledge below.
    }
  }

  if (loadedChunks.length === 0) {
    loadedChunks.push(...chunkKnowledgeText(ZA_VERIFIED_KNOWLEDGE_BASE, "embedded", false))
    source = "embedded"
  }

  for (const lawPath of lawPaths) {
    try {
      const rawLaw = fs.readFileSync(lawPath, "utf8")
      const base = path.basename(lawPath, ".txt").replace(/[^a-z0-9_-]/gi, "")
      loadedChunks.push(...chunkKnowledgeText(rawLaw, `law-${base}`, true))
    } catch {
      // Ignore unreadable statutory reference file.
    }
  }

  cachedSignature = signature
  cachedSource = source
  cachedPrimaryPath = primaryPath
  cachedChunks = loadedChunks

  return { filePath: primaryPath, source, chunks: loadedChunks }
}

export function isBanglaText(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text)
}

export function isPrivateClientDataRequest(text: string): boolean {
  const normalized = text.normalize("NFKC").trim()
  if (!normalized) return false
  return PRIVATE_DATA_REGEX.test(normalized)
}

export function isSimpleGreeting(text: string): boolean {
  const normalized = text.normalize("NFKC").trim()
  return GREETING_REGEX.test(normalized)
}

export function buildPolicyGuardrailReply(
  kind: "private_request" | "irrelevant",
  latestUserMessage: string,
): string {
  const bn = isBanglaText(latestUserMessage)

  if (kind === "private_request") {
    return bn
      ? "দুঃখিত, এই পাবলিক চ্যাটে কোনো ক্লায়েন্টের ব্যক্তিগত তথ্য, .xlsx ফাইল, ইমেইল, ফোন নম্বর, TIN অথবা অভ্যন্তরীণ প্রাইসিং/রেট তালিকা প্রকাশ করা হয় না এবং এতে আমাদের কোনো অ্যাক্সেস নেই। আপনার নিজের প্রয়োজন বা কাস্টম কোটেশনের জন্য অনুগ্রহ করে \"Get Consultation\" বাটনে ক্লিক করুন।"
      : "I'm sorry, this public chat has no access to internal .xlsx files, private client records (emails, phone numbers, TINs, or client lists), or internal pricing schedules. For help with your own business or a customized quotation, please use \"Get Consultation\"."
  }

  return bn
    ? "আমি শুধু Zahir & Associate-এর Accounting, Tax, VAT, RJSC/Corporate Compliance এবং SME 360° সেবা সম্পর্কিত সাধারণ প্রশ্নের উত্তর দিতে পারি। এই বিষয়ে আমি সহায়তা করতে পারছি না। আপনার ব্যবসার কমপ্লায়েন্স বা সেবা সম্পর্কে কিছু জানতে চাইলে জিজ্ঞাসা করুন, অথবা নির্দিষ্ট পরামর্শের জন্য \"Get Consultation\" ব্যবহার করুন।"
    : "I can only assist with Zahir & Associate's Accounting, Tax, VAT, RJSC/Corporate Compliance, and SME 360° services in Bangladesh. I'm unable to answer unrelated topics. Please feel free to ask about our services, or use \"Get Consultation\" for tailored support."
}

function expandWeightedTerms(messages: ChatTurn[]): Map<string, number> {
  const weighted = new Map<string, number>()
  const recent = messages.slice(-6)
  const latestIndex = recent.length - 1

  const addWeight = (term: string, weight: number) => {
    const prev = weighted.get(term) ?? 0
    if (weight > prev) weighted.set(term, weight)
  }

  recent.forEach((msg, index) => {
    const baseWeight = index === latestIndex ? 3 : msg.role === "user" ? 1.5 : 0.75
    const tokens = tokenize(msg.content)

    for (const token of tokens) {
      addWeight(token, baseWeight)
      const synonyms = BILINGUAL_SYNONYMS[token]
      if (synonyms) {
        for (const syn of synonyms) {
          addWeight(syn, baseWeight * 0.75)
        }
      }
    }
  })

  return weighted
}

export function retrieveKnowledgeChunks(
  messages: ChatTurn[],
  maxRetrieved = 5,
): {
  filePath: string | null
  source: "disk" | "embedded"
  relevance: RetrievalRelevance
  chunks: KnowledgeChunk[]
  retrievedIds: string[]
} {
  const { filePath, source, chunks } = loadKnowledgeChunks()
  const latestUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? ""
  const coreChunks = chunks.filter((c) => c.isCoreRule)

  if (isPrivateClientDataRequest(latestUser)) {
    return {
      filePath,
      source,
      relevance: "private_request",
      chunks: coreChunks,
      retrievedIds: coreChunks.map((c) => c.id),
    }
  }

  if (isSimpleGreeting(latestUser)) {
    const overviewChunks = chunks.filter((c) => !c.isCoreRule && !c.isLawNote).slice(0, 2)
    const selected = [...coreChunks, ...overviewChunks]
    return {
      filePath,
      source,
      relevance: "greeting",
      chunks: selected,
      retrievedIds: selected.map((c) => c.id),
    }
  }

  const hasDomainSignal = ZA_DOMAIN_REGEX.test(latestUser.normalize("NFKC"))
  if (!hasDomainSignal) {
    // Allow follow-up questions in an active multi-turn ZA conversation only if prior user turn was ZA-related.
    const priorUserMessages = messages.slice(0, -1).filter((m) => m.role === "user")
    const hasPriorDomainTurn = priorUserMessages.some((m) =>
      ZA_DOMAIN_REGEX.test(m.content.normalize("NFKC")),
    )
    const isShortFollowUp = hasPriorDomainTurn && latestUser.trim().length <= 80 && !/\b(weather|bitcoin|crypto|gold|mars|cricket|football|movie|song|recipe)\b|আবহাওয়া|সোনার|বিটকয়েন|ক্রিকেট|ফুটবল|সিনেমা/i.test(latestUser)

    if (!isShortFollowUp) {
      return {
        filePath,
        source,
        relevance: "irrelevant",
        chunks: coreChunks,
        retrievedIds: coreChunks.map((c) => c.id),
      }
    }
  }

  const candidateChunks = chunks.filter((c) => !c.isCoreRule)
  const weightedTerms = expandWeightedTerms(messages)

  const scored = candidateChunks.map((chunk) => {
    let score = 0
    const titleLower = chunk.title.toLowerCase().normalize("NFKC")

    for (const [term, weight] of weightedTerms.entries()) {
      if (chunk.terms.has(term)) {
        score += weight * 2
      } else if (chunk.normalizedText.includes(term)) {
        score += weight
      }
      if (titleLower.includes(term)) {
        score += weight * 1.5
      }
    }

    return { chunk, score }
  })

  scored.sort((a, b) => b.score - a.score)

  const selected: KnowledgeChunk[] = [...coreChunks]
  const sectionCounts = new Map<string, number>()

  // First pass: diversify across sections (at most 2 chunks per section).
  for (const item of scored) {
    if (selected.length >= coreChunks.length + maxRetrieved) break
    if (item.score <= 0) continue
    const count = sectionCounts.get(item.chunk.sectionKey) ?? 0
    if (count >= 2) continue
    selected.push(item.chunk)
    sectionCounts.set(item.chunk.sectionKey, count + 1)
  }

  // Second pass: fill remaining slots only with positively scored chunks.
  if (selected.length < coreChunks.length + maxRetrieved) {
    const selectedIds = new Set(selected.map((c) => c.id))
    for (const item of scored) {
      if (selected.length >= coreChunks.length + maxRetrieved) break
      if (item.score <= 0 || selectedIds.has(item.chunk.id)) continue
      selected.push(item.chunk)
      selectedIds.add(item.chunk.id)
    }
  }

  const relevance: RetrievalRelevance =
    selected.length > coreChunks.length ? "matched" : "irrelevant"

  return {
    filePath,
    source,
    relevance,
    chunks: selected,
    retrievedIds: selected.map((c) => c.id),
  }
}
