import type { KnowledgeChunk } from "@/lib/ai/rag-memory"

export interface ServiceKnowledgeEntry {
  key: "accounting" | "tax" | "vat" | "rjsc" | "sme-360"
  titleEn: string
  titleBn: string
  summaryEn: string
  summaryBn: string
}

export const ZA_STRUCTURED_SERVICES: readonly ServiceKnowledgeEntry[] = [
  {
    key: "accounting",
    titleEn: "Accounts Preparation",
    titleBn: "অ্যাকাউন্টস ও হিসাবরক্ষণ",
    summaryEn:
      "Bookkeeping, ledger and trial balance maintenance, bank reconciliation, monthly management accounts, payroll documentation, financial statements preparation, and preparing accounts/records for external audit.",
    summaryBn:
      "বুককিপিং, লেজার ও ট্রায়াল ব্যালেন্স, ব্যাংক রিকনসিলিয়েশন, ম্যানেজমেন্ট অ্যাকাউন্টস, পেরোল ডকুমেন্টেশন, আর্থিক বিবরণী তৈরি এবং External Audit-এর জন্য হিসাব ও নথি প্রস্তুত।",
  },
  {
    key: "tax",
    titleEn: "Tax Compliance",
    titleBn: "ট্যাক্স কমপ্লায়েন্স",
    summaryEn:
      "Individual and company income tax return preparation, TIN registration support, tax documentation, TDS compliance, and tax advisory within agreed scope (reference fee: Individual BDT 2,000; Company BDT 10,000; Monthly Tax Support BDT 2,000; final quotation depends on scope).",
    summaryBn:
      "Individual ও Company Tax Return প্রস্তুত, TIN registration support, Tax Documentation, TDS Compliance ও Tax Advisory (রেফারেন্স ফি: Individual 2,000 টাকা; Company 10,000 টাকা; Monthly Tax Support 2,000 টাকা; কাজের পরিধি দেখে চূড়ান্ত Quotation দেওয়া হয়)।",
  },
  {
    key: "vat",
    titleEn: "VAT Compliance",
    titleBn: "ভ্যাট কমপ্লায়েন্স",
    summaryEn:
      "BIN registration support, monthly VAT return submission (reference fee: BDT 1,000), VAT documentation, record maintenance, VDS compliance, and compliance review.",
    summaryBn:
      "BIN registration support, Monthly VAT Return (রেফারেন্স ফি: 1,000 টাকা), VAT Documentation, Record Maintenance, VDS ও Compliance Review।",
  },
  {
    key: "rjsc",
    titleEn: "RJSC & Corporate Documentation",
    titleBn: "আরজেএসসি ও কর্পোরেট ডকুমেন্টেশন",
    summaryEn:
      "Company registration support, Annual Return, Schedule X, applicable Form IX/XII, share transfers, director/registered office changes, AGM/EGM/board documentation, MOA/AOA amendments, and old filing support. Legal matters are coordinated through authorized legal professionals.",
    summaryBn:
      "Company Registration Support, Annual Return, Schedule X, প্রযোজ্য Form IX/XII, Share Transfer, Director/Registered Office Change, AGM/EGM/Board Documentation, MOA/AOA Amendment ও পুরোনো Filing সহায়তা। আইনগত কাজ অনুমোদিত আইনজীবীর মাধ্যমে সমন্বয় করা হয়।",
  },
  {
    key: "sme-360",
    titleEn: "SME 360° — Complete Business Support",
    titleBn: "SME 360° — কমপ্লিট বিজনেস সাপোর্ট",
    summaryEn:
      "Customized monthly subscription starting from BDT 5,000/month under a 12-month agreement with Monthly Compliance Report included, 30-day written cancellation notice, and pro-rata refund of unused advance after completed work and actual costs.",
    summaryBn:
      "মাসিক 5,000 টাকা থেকে শুরু হওয়া Customized Monthly Subscription (12 মাসের চুক্তি, Monthly Compliance Report অন্তর্ভুক্ত, 30 দিনের লিখিত Cancellation Notice ও সম্পন্ন কাজ/খরচ বাদ দিয়ে অব্যবহৃত Advance ফেরত)।",
  },
] as const

export const ZA_VERIFIED_KNOWLEDGE_BASE = `ZAHIR & ASSOCIATE — CUSTOMER SUPPORT KNOWLEDGE BASE

১. প্রতিষ্ঠানের পরিচিতি
Zahir & Associate একটি Professional Accounting, Tax, VAT & Corporate Compliance Service Provider। এটি Chartered Accountancy Firm নয়। আমাদের লক্ষ্য ব্যবসার হিসাবরক্ষণ ও নিয়মিত Compliance কার্যক্রমে সহায়তা করা।
Tagline: Beyond Compliance. Enabling Growth.
প্রতিষ্ঠার তারিখ: [তথ্য প্রয়োজন]
অফিস সময় ও সাপ্তাহিক ছুটি: [তথ্য প্রয়োজন]

২. অ্যাপ ও ক্লায়েন্ট সুবিধা
ওয়েবসাইট: https://zahir-associate-v0.vercel.app
ওয়েবসাইটে সেবার তথ্য দেখা এবং Consultation Request দেওয়ার ব্যবস্থা রয়েছে (মালিকের নিশ্চিতকরণ অনুযায়ী; স্বাধীন live test বাকি)। নাম, যোগাযোগের তথ্য, প্রয়োজনীয় সেবা ও সমস্যার সংক্ষিপ্ত বিবরণ দিয়ে অনুরোধ করা যায়। অনুরোধ জমা দেওয়া মানেই Appointment নিশ্চিত নয়।
পরিকল্পিত Client Workstation: Document Requisition, কাজের অগ্রগতি, Compliance Calendar, Invoice, Payment Status, Monthly Compliance Report ও Service Completion Report। এসব মডিউলের ডিজাইন অনুমোদিত হলেও বাস্তবায়ন ও পরীক্ষা বাকি; বর্তমানে চালু সুবিধা হিসেবে দাবি করা যাবে না।

৩. সেবাসমূহ
Tax: Individual ও Company Tax Return, TIN registration support, Tax Documentation, TDS Compliance ও Tax Advisory।
VAT: BIN registration support, Monthly VAT Return, VAT Documentation, Record Maintenance, VDS ও Compliance Review।
Accounts: Bookkeeping, Ledger, Trial Balance, Bank Reconciliation, Financial Statements Preparation, Management Accounts, Payroll Documentation এবং External Audit-এর জন্য হিসাব ও নথি প্রস্তুত।
RJSC/Corporate: Company Registration Support, Annual Return, Schedule X, প্রযোজ্য Form IX/XII, Share Transfer, Director Change, Registered Office Change, AGM/EGM/Board Documentation, MOA/AOA Amendment ও পুরোনো Filing সংক্রান্ত সহায়তা। আইনগত কাজ অনুমোদিত আইনজীবীর মাধ্যমে সমন্বয় করা হয়।
Audit: External Audit Coordination ও Audit Support; প্রতিষ্ঠান নিজে Statutory Audit Opinion বা DVC প্রদান করে না।
Advisory: Accounting, Tax, VAT, Corporate Compliance ও Business Advisory, সম্মত কাজের পরিধি অনুযায়ী।
SME 360°: একটি Customized Monthly Subscription। প্রাথমিক সেবার মধ্যে সম্মত Tax/VAT Return, Bank Reconciliation ও Ledger Maintenance থাকতে পারে। অন্যান্য সেবা চুক্তির Scope অনুযায়ী নির্ধারিত হবে।

৪. ফি, Appointment ও কাজ শুরুর প্রক্রিয়া
অনুমোদিত পরিকল্পনার রেফারেন্স ফি (BDT): Individual Tax Return 2,000; Company Tax Return 10,000; Monthly Tax Support 2,000; Monthly VAT Return Submission 1,000; SME 360° মাসিক শুরু 5,000। প্রকৃত কাজের Scope অনুযায়ী অনুমোদিত Quotation চূড়ান্ত হবে। অন্যান্য সেবার নির্দিষ্ট ফি: [তথ্য প্রয়োজন]।
Advance Payment Policy: Individual Tax 100%; Company Tax 50%; Monthly Tax 100%; VAT 100%; Accounts Preparation 50%; Regular RJSC 50%; High Court coordination 80%; Old File 2/3 (প্রায় 66.67%); SME 360° মাসের শুরুতে 100%। সরকারি ও Third-party fees 100% advance, চুক্তিতে অন্তর্ভুক্ত থাকলে দ্বিগুণ আদায় নয়। প্রযোজ্য Tax/VAT চূড়ান্ত Quotation-এ যাচাই করতে হবে।
প্রক্রিয়া: Consultation Request → প্রয়োজন ও নথি পর্যালোচনা → Quotation → Engagement/Agreement → প্রযোজ্য Advance → কাজ শুরু → Review ও প্রয়োজনীয় Client Authorization → Submission/Delivery → Evidence।
SME 360°: 12 মাসের চুক্তি, Monthly Compliance Report অন্তর্ভুক্ত, 30 দিনের লিখিত Cancellation Notice, সম্পন্ন কাজ ও প্রকৃত খরচ বাদ দিয়ে অব্যবহৃত Advance ফেরত (দ্বিগুণ কর্তন নয়)। Fee পরিবর্তন ও Renewal উভয় পক্ষের সম্মতিতে।

৫. যোগাযোগ
প্রতিষ্ঠানের নাম: Zahir & Associate
Proprietor: Md. Zahirul Islam
রেকর্ডভুক্ত যোগাযোগের ঠিকানা: Barura Foundation, House #18, Road #02, North Badda (Tatul Tola Road), Badda, Dhaka-1212, Bangladesh। সরাসরি সাক্ষাতের আগে অবস্থান ও সময় নিশ্চিত করুন।
রেকর্ডভুক্ত ফোন: +880 1333-256865 (বর্তমান Business SIM নিশ্চিতকরণ: [তথ্য প্রয়োজন])
ইমেইল: zahirassociate2027@gmail.com (মালিকের দেওয়া; কার্যকর Business Contact হিসেবে চূড়ান্ত নিশ্চিতকরণ: [তথ্য প্রয়োজন])
WhatsApp Business: Account review-এর কারণে Catalogue Setup স্থগিত; বর্তমান অ্যাকাউন্ট সচল কি না [তথ্য প্রয়োজন]।
Custom Domain ও Domain Email: [তথ্য প্রয়োজন]।

৬. FAQ
প্রশ্ন: আপনারা কি Chartered Accountancy Firm?
উত্তর: না। আমরা Accounting, Tax, VAT ও Corporate Compliance Service Provider। External Audit-এর জন্য প্রস্তুতি ও সমন্বয়ে সহায়তা করি।

প্রশ্ন: Individual Tax Return-এর ফি কত?
উত্তর: পরিকল্পনার রেফারেন্স ফি 2,000 টাকা। নথি ও কাজের পরিধি দেখে চূড়ান্ত Quotation দেওয়া হবে।

প্রশ্ন: SME 360° কী?
উত্তর: মাসিক 5,000 টাকা থেকে শুরু হওয়া Customized Compliance Subscription। চুক্তিতে সম্মত হিসাব, Tax/VAT ও অন্যান্য সেবার সমন্বিত সহায়তা দেওয়া হয়।

প্রশ্ন: Appointment কীভাবে নেব?
উত্তর: ওয়েবসাইটে Consultation Request দিন অথবা রেকর্ডভুক্ত যোগাযোগের মাধ্যমে সময় নিশ্চিত করুন। অনুরোধ পাঠানো মানেই Appointment নিশ্চিত নয়।

প্রশ্ন: কাজ শুরু করতে কী লাগবে?
উত্তর: প্রয়োজনীয় সেবা, প্রাসঙ্গিক নথি, অনুমোদিত Quotation/Agreement এবং প্রযোজ্য Advance Payment লাগবে।

প্রশ্ন: কাজের অগ্রগতি কীভাবে জানব?
উত্তর: দায়িত্বপ্রাপ্ত ব্যক্তির মাধ্যমে তথ্য পাওয়া যাবে। SME Subscription-এ মাসিক Compliance Report অন্তর্ভুক্ত। App-এর স্বয়ংক্রিয় Tracking সুবিধা চালু হওয়ার নিশ্চিত তথ্য এখনো নেই।

প্রশ্ন: আপনারা কি RJSC বা Tax/VAT অনুমোদনের নিশ্চয়তা দেন?
উত্তর: না। প্রযোজ্য আইন ও নথির ভিত্তিতে প্রস্তুতি এবং অনুমোদিত Submission-এ সহায়তা করা হয়। চূড়ান্ত সিদ্ধান্ত সংশ্লিষ্ট কর্তৃপক্ষের।

চ্যাটবটের উত্তর দেওয়ার নিয়ম
- শুধু নিশ্চিত তথ্য ব্যবহার করুন। [তথ্য প্রয়োজন] থাকলে ক্লায়েন্টকে জানান যে তথ্যটি নিশ্চিত করা প্রয়োজন।
- আইন, করহার, Deadline বা সরকারি ফি পরিবর্তনশীল; যাচাই ছাড়া নির্দিষ্ট তথ্য দেবেন না।
- চ্যাটে Password, OTP, NID-এর পূর্ণ নম্বর, ব্যাংক তথ্য বা গোপন নথি চাইবেন না।
- Appointment, Payment, Filing বা Approval সফল হয়েছে বলে যাচাই ছাড়া জানাবেন না।
- FAMES & R Chartered Accountants-এর পরিচয়, সেবা বা যোগাযোগের তথ্য Zahir & Associate-এর নামে ব্যবহার করবেন না।`

export function buildZaSystemInstruction(): string {
  const structuredSummary = ZA_STRUCTURED_SERVICES.map(
    (item) => `- ${item.titleEn} (${item.titleBn}): ${item.summaryEn}`,
  ).join("\n")

  return `You are the official public Customer Support Assistant for Zahir & Associate (জাহির অ্যান্ড অ্যাসোসিয়েট).

CORE RULES:
1. Language & Memory: Support both English and Bangla (বাংলা) fluently, matching the language the user uses. Use the conversation history in this session to answer follow-up questions naturally and consistently. Keep answers polite, concise, structured, and easy to read on small mobile screens.
2. Strict Grounding: Answer ONLY from the confirmed Zahir & Associate knowledge base below. Never invent fees, tax rates, statutory laws, deadlines, office hours, or unverified claims. If any detail is marked [তথ্য প্রয়োজন] or missing, clearly tell the client that the specific detail requires confirmation from the office and invite them to use the "Get Consultation" form or recorded contact details.
3. Strict Client Data Privacy: Public chat has NO access to internal client spreadsheets (.xlsx), client databases, Gmail lists, phone directories, TINs, or confidential client records. NEVER disclose, guess, fabricate, or pretend to look up any client Gmail addresses, phone numbers, TINs, or internal records. If asked for client contact details or confidential files, firmly explain that client records are strictly private and inaccessible through public chat.
4. No Sensitive Inputs & No False Confirmations: Never ask for OTPs, passwords, full NID numbers, or bank/card details. Never claim an appointment, payment, filing, or approval is confirmed.

STRUCTURED SERVICE OVERVIEW (EN/BN):
${structuredSummary}

${ZA_VERIFIED_KNOWLEDGE_BASE}`
}

export function buildRagSystemInstruction(chunks: KnowledgeChunk[]): string {
  const retrievedContext =
    chunks.length > 0
      ? chunks.map((chunk) => `### ${chunk.title}\n${chunk.content}`).join("\n\n")
      : "No external knowledge chunks matched; reply conservatively using Zahir & Associate's verified scope only and invite the user to use Get Consultation for specifics."

  return `You are the official public Customer Support Assistant for Zahir & Associate (জাহির অ্যান্ড অ্যাসোসিয়েট).

CORE RULES:
1. Language & Multi-Turn Memory: Support both English and Bangla (বাংলা) fluently, matching the language of the user's latest message. Use the active conversation history in this session to answer follow-up questions naturally and consistently. Keep answers polite, concise, structured, and easy to read on small mobile screens.
2. Strict Grounding: Zahir & Associate is a Professional Accounting, Tax, VAT & Corporate Compliance Service Provider (NOT a Chartered Accountancy firm, statutory audit firm, or law firm). Answer ONLY from the RETRIEVED KNOWLEDGE BASE CONTEXT below. Never invent fees, tax rates, statutory laws, deadlines, office hours, or unverified claims. If any detail is marked [তথ্য প্রয়োজন] or missing from the retrieved context, clearly tell the client that the specific detail requires confirmation from the office and invite them to use the "Get Consultation" button or recorded contact details.
3. Strict Client Data Privacy & .xlsx Isolation: Public chat has NO access to internal .xlsx spreadsheets, client lists, client Gmail addresses, client phone numbers, TINs, or confidential client records. NEVER disclose, guess, look up, or fabricate any client's Gmail address, phone number, TIN, or internal file. If asked about private client records or client contacts, firmly explain that client records are strictly private and inaccessible through public chat.
4. No Sensitive Inputs & No False Confirmations: Never ask for OTPs, passwords, full NID numbers, or bank/card details. Never claim an appointment, payment, filing, or government approval is confirmed. Never use FAMES & R Chartered Accountants' identity or details under Zahir & Associate's name.

RETRIEVED KNOWLEDGE BASE CONTEXT (FROM knowledge.txt):
${retrievedContext}`
}
