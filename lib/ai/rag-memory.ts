import "server-only"
import fs from "node:fs"
import path from "node:path"

export type KnowledgeChunk = {
  id: string
  title: string
  content: string
  isCoreRule: boolean
  normalizedText: string
  terms: Set<string>
}

export type ChatTurn = {
  role: "user" | "assistant"
  content: string
}

const STOP_WORDS = new Set([
  "the",
  "is",
  "are",
  "was",
  "were",
  "a",
  "an",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "for",
  "with",
  "your",
  "you",
  "we",
  "me",
  "my",
  "it",
  "this",
  "that",
  "what",
  "how",
  "who",
  "do",
  "does",
  "can",
  "please",
  "about",
  "tell",
  "কি",
  "কী",
  "কে",
  "কোন",
  "কত",
  "হয়",
  "এবং",
  "ও",
  "এর",
  "থেকে",
  "জন্য",
  "করতে",
  "আছে",
  "না",
])

const BILINGUAL_SYNONYMS: Record<string, string[]> = {
  tax: ["ট্যাক্স", "আয়কর", "tin", "tds", "return", "রিটার্ন", "2023", "withholding"],
  "ট্যাক্স": ["tax", "return", "tin", "tds", "রিটার্ন", "আয়কর"],
  "আয়কর": ["tax", "return", "রিটার্ন", "tin", "tds", "2023"],
  tin: ["tax", "টিন", "ই-টিন", "return", "রিটার্ন"],
  "টিন": ["tin", "tax", "return"],
  tds: ["withholding", "tax", "উৎসে", "ট্যাক্স"],
  vat: ["ভ্যাট", "bin", "vds", "return", "রিটার্ন", "mushak", "মূসক", "2012"],
  "ভ্যাট": ["vat", "bin", "vds", "return", "রিটার্ন", "mushak", "মূসক"],
  mushak: ["vat", "ভ্যাট", "মূসক", "bin", "vds", "6.3", "9.1", "6.6"],
  "মূসক": ["mushak", "vat", "ভ্যাট", "bin", "vds", "9.1", "6.3"],
  bin: ["vat", "ভ্যাট", "বিন", "mushak", "9.1"],
  "বিন": ["bin", "vat", "mushak"],
  vds: ["vat", "mushak", "6.6", "ভ্যাট"],
  accounting: ["accounts", "bookkeeping", "ledger", "অ্যাকাউন্টস", "হিসাব", "হিসাবরক্ষণ", "audit"],
  accounts: ["accounting", "bookkeeping", "ledger", "অ্যাকাউন্টস", "হিসাব", "হিসাবরক্ষণ"],
  "অ্যাকাউন্টস": ["accounts", "accounting", "bookkeeping", "হিসাব"],
  "হিসাব": ["accounts", "accounting", "bookkeeping"],
  rjsc: ["corporate", "company", "schedule", "agm", "egm", "moa", "aoa", "1994", "আরজেএসসি", "কোম্পানি", "রেজিস্ট্রেশন", "নিবন্ধন"],
  "আরজেএসসি": ["rjsc", "corporate", "company", "কোম্পানি", "নিবন্ধন"],
  "কোম্পানি": ["company", "rjsc", "corporate", "1994", "moa", "aoa", "নিবন্ধন"],
  company: ["rjsc", "corporate", "incorporation", "moa", "aoa", "1994", "কোম্পানি"],
  incorporation: ["company", "rjsc", "clearance", "moa", "aoa", "নিবন্ধন", "গঠন"],
  "নিবন্ধন": ["incorporation", "registration", "rjsc", "tin", "bin"],
  sme: ["360", "subscription", "monthly", "সাবস্ক্রিপশন", "প্যাকেজ", "মাসিক"],
  "360": ["sme", "subscription", "monthly", "প্যাকেজ"],
  "সাবস্ক্রিপশন": ["subscription", "sme", "360", "monthly"],
  fee: ["fees", "price", "cost", "quotation", "advance", "bdt", "ফি", "টাকা", "কোটেশন", "অ্যাডভান্স"],
  fees: ["fee", "price", "cost", "quotation", "advance", "bdt", "ফি", "টাকা"],
  price: ["fee", "fees", "cost", "bdt", "ফি", "টাকা"],
  "ফি": ["fee", "fees", "price", "quotation", "advance", "bdt", "টাকা"],
  "টাকা": ["bdt", "fee", "fees", "ফি"],
  advance: ["payment", "policy", "অ্যাডভান্স", "ফেরত", "refund"],
  "অ্যাডভান্স": ["advance", "payment", "policy", "ফেরত"],
  documents: ["checklist", "document", "onboarding", "কাগজপত্র", "নথি"],
  checklist: ["documents", "document", "onboarding", "কাগজপত্র", "নথি"],
  "কাগজপত্র": ["documents", "checklist", "onboarding", "নথি"],
  "নথি": ["documents", "checklist", "কাগজপত্র"],
  consultation: ["appointment", "book", "booking", "request", "onboarding", "কনসালটেশন", "অ্যাপয়েন্টমেন্ট", "অনুরোধ"],
  appointment: ["consultation", "request", "book", "অ্যাপয়েন্টমেন্ট", "কনসালটেশন"],
  "কনসালটেশন": ["consultation", "appointment", "request", "অনুরোধ"],
  contact: ["address", "phone", "email", "office", "whatsapp", "hours", "যোগাযোগ", "ঠিকানা", "ফোন", "ইমেইল", "অফিস", "সময়"],
  address: ["contact", "badda", "dhaka", "ঠিকানা", "যোগাযোগ"],
  phone: ["contact", "mobile", "ফোন", "যোগাযোগ"],
  email: ["contact", "gmail", "ইমেইল", "যোগাযোগ"],
  hours: ["office", "contact", "holidays", "সময়", "ছুটি"],
  "যোগাযোগ": ["contact", "address", "phone", "email", "ঠিকানা", "ফোন"],
  "ঠিকানা": ["address", "contact", "dhaka", "badda"],
  chartered: ["ca", "audit", "statutory", "চার্টার্ড", "অডিট"],
  ca: ["chartered", "audit", "চার্টার্ড"],
  audit: ["external", "statutory", "dvc", "অডিট", "accounts"],
  "অডিট": ["audit", "external", "accounts"],
}

let cachedPath: string | null = null
let cachedMtimeMs = -1
let cachedChunks: KnowledgeChunk[] = []

function tokenize(text: string): string[] {
  const normalized = text.toLowerCase().normalize("NFKC")
  const matches = normalized.match(/[a-z0-9]+|[\u0980-\u09FF]+/g) ?? []
  const tokens: string[] = []

  for (const token of matches) {
    if (token.length < 2 || STOP_WORDS.has(token)) continue
    tokens.push(token)

    // Light Bangla suffix stripping so inflected forms (e.g. ট্যাক্সের -> ট্যাক্স) still match.
    if (/^[\u0980-\u09FF]+$/.test(token) && token.length > 4) {
      for (const suffix of ["ের", "তে", "কে", "রা", "গুলো", "সমূহ", "য়ের"]) {
        if (token.endsWith(suffix) && token.length - suffix.length >= 2) {
          tokens.push(token.slice(0, -suffix.length))
        }
      }
    }
  }

  return tokens
}

function resolveKnowledgeFilePath(): string | null {
  const candidates = [
    path.join(process.cwd(), "knowledge.txt"),
    path.join(process.cwd(), "data", "knowledge.txt"),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

function splitLargeSection(title: string, body: string, baseIndex: number, isCoreRule: boolean): KnowledgeChunk[] {
  const fullText = body.trim()
  if (!fullText) return []

  if (fullText.length <= 1250) {
    const combined = title ? `${title}\n${fullText}` : fullText
    return [
      {
        id: `chunk-${baseIndex}`,
        title: title || `Section ${baseIndex + 1}`,
        content: combined,
        isCoreRule,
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
        id: `chunk-${baseIndex}-${subIndex++}`,
        title: title || `Section ${baseIndex + 1}`,
        content: combined,
        isCoreRule,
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
      id: `chunk-${baseIndex}-${subIndex}`,
      title: title || `Section ${baseIndex + 1}`,
      content: combined,
      isCoreRule,
      normalizedText: combined.toLowerCase().normalize("NFKC"),
      terms: new Set(tokenize(combined)),
    })
  }

  return chunks
}

function chunkKnowledgeText(rawText: string): KnowledgeChunk[] {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n")
  const sections: Array<{ title: string; lines: string[] }> = []
  let current: { title: string; lines: string[] } = { title: "Overview", lines: [] }

  const sectionHeaderRegex = /^(?:##+\s+.+|[১-৯]+\.\s+.+|চ্যাটবটের উত্তর দেওয়ার নিয়ম)$/

  for (const line of lines) {
    const trimmed = line.trim()
    if (sectionHeaderRegex.test(trimmed)) {
      if (current.lines.some((l) => l.trim().length > 0)) {
        sections.push(current)
      }
      current = { title: trimmed.replace(/^##+\s*/, ""), lines: [] }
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
      index === 0 ||
      /identity|overview|পরিচিতি|privacy|rules|নিয়ম/i.test(section.title)
    const body = section.lines.join("\n").trim()
    allChunks.push(...splitLargeSection(section.title, body, index, isCoreRule))
  })

  return allChunks
}

export function loadKnowledgeChunks(): { filePath: string | null; chunks: KnowledgeChunk[] } {
  const filePath = resolveKnowledgeFilePath()
  if (!filePath) {
    return { filePath: null, chunks: [] }
  }

  const stat = fs.statSync(filePath)
  if (cachedPath === filePath && cachedMtimeMs === stat.mtimeMs && cachedChunks.length > 0) {
    return { filePath, chunks: cachedChunks }
  }

  const raw = fs.readFileSync(filePath, "utf8")
  cachedPath = filePath
  cachedMtimeMs = stat.mtimeMs
  cachedChunks = chunkKnowledgeText(raw)

  return { filePath, chunks: cachedChunks }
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
): { filePath: string | null; chunks: KnowledgeChunk[]; retrievedIds: string[] } {
  const { filePath, chunks } = loadKnowledgeChunks()
  if (chunks.length === 0) {
    return { filePath, chunks: [], retrievedIds: [] }
  }

  const coreChunks = chunks.filter((c) => c.isCoreRule)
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
  for (const item of scored) {
    if (selected.length >= coreChunks.length + maxRetrieved) break
    if (item.score > 0) {
      selected.push(item.chunk)
    }
  }

  // If the user sent a general greeting with zero topic overlap, include top overview service chunks.
  if (selected.length === coreChunks.length) {
    selected.push(...candidateChunks.slice(0, Math.min(3, maxRetrieved)))
  }

  return {
    filePath,
    chunks: selected,
    retrievedIds: selected.map((c) => c.id),
  }
}
