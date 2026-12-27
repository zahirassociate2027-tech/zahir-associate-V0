# Zahir & Associate

Official web application for **Zahir & Associate** (*Beyond Compliance. Enabling Growth.*), a professional accounting, tax, VAT, and corporate compliance service provider in Bangladesh.

> **Important Notice:** Zahir & Associate is **not** a Chartered Accountancy (CA) firm, statutory audit firm (does not issue Statutory Audit Opinions or DVCs), or law firm. External statutory audits and specialized legal matters are coordinated with authorized professionals.

---

## Key Features

- **Public Website:** Responsive landing page featuring Hero animated service highlights, Accounting, Tax Compliance, VAT Compliance, RJSC & Corporate Documentation, About Us, Contact, and dedicated **SME 360°** page (`/sme-360`).
- **SME 360° Pricing Policy:** Offered as a **customized monthly subscription under a proposed 12-month service agreement** with **no published fixed rate**. Tailored quotations are provided after reviewing business size, transaction volume, and compliance scope.
- **Consultation Request Flow:** Modal booking form (`Get Consultation`) with Zod validation, Bangladesh mobile normalization, honeypot protection, duplicate submission prevention (`idempotencyKey`), and Supabase persistence (`/api/consultations`).
- **Bilingual Support Chatbot (`EN / বাংলা`):**
  - Compact round floating launcher (`components/chat/support-chat-widget.tsx`) hidden on `/admin/*`.
  - Server-side `/api/chat` route with **Gemini primary** (`gemini-4-hydrogen` via `@google/genai` Interactions API) and **automatic Groq fallback** (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`).
  - Strict **26-second total wall-clock budget** (`maxDuration = 30`), `10 s` Gemini timeout, `7 s` per-model Groq timeout with per-model error handling, and `28 s` client abort timeout.
  - **Plain-text reply formatting** (`lib/ai/format-reply.ts`) on both server and client so raw Markdown (`**`, `###`, `__`, backticks) never appears directly in chat messages.
  - **RAG Knowledge Base** loading `data/knowledge.txt` and `data/laws/*.txt` (bundled via `outputFileTracingIncludes` in `next.config.mjs`), with automatic fallback to embedded verified public knowledge (`lib/ai/knowledge.ts`) if external files are unavailable.
  - **Privacy & Scope Guardrails:** Deterministically declines requests for private client records (`.xlsx`, client emails/phones/TINs), internal pricing schedules, and unrelated off-topic questions.
- **Admin Area (`/admin`):** Supabase-authenticated admin routes for consultation management (`/api/admin/consultations/[id]`), logout (`/api/admin/logout`), and isolated admin-only `.xlsx` schema validation (`/api/admin/clients`).

---

## Tech Stack

- **Framework:** Next.js `15.5.31` (App Router, `output: "standalone"`), React `19`, TypeScript `5`
- **Styling:** Tailwind CSS `4`, PostCSS `8.5.35` (pinned via `overrides` and `pnpm.overrides`), `lucide-react`, `motion`
- **Validation & Data:** Zod `4.6.7`, Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **AI Providers (server-side only):** `@google/genai` (Gemini) + Groq Chat Completions API (fallback)

---

## Project Structure

```text
app/
  api/
    chat/route.ts                     # Bilingual RAG chatbot endpoint (26s budget + fallback)
    consultations/route.ts            # Consultation submission endpoint
    admin/                            # Auth-protected admin API routes
  sme-360/page.tsx                    # SME 360° service overview page
  layout.tsx / page.tsx               # App layout and landing page
components/
  chat/support-chat-widget.tsx        # Floating round ZA chat widget (EN / বাংলা)
  consultation/                       # Consultation provider & modal form
  hero-section.tsx / RotatingText.tsx # Hero section & rotating service text
  glassmorphism-nav.tsx               # Desktop & mobile navigation
data/
  knowledge.txt                       # Verified public bilingual knowledge base
  laws/                               # General statutory reference notes (EN / বাংলা)
lib/
  ai/
    format-reply.ts                   # Shared plain-text reply sanitizer
    gemini.ts                         # Server-side API key reader & timeout-configured client
    knowledge.ts                      # Embedded public knowledge fallback & prompt rules
    rag-memory.ts                     # Disk + laws loader, bilingual retrieval & guardrails
  admin/auth.ts                       # Admin session verification
  clients/xlsx-schema.ts              # Admin-only private workbook schema
  consultation/schema.ts              # Consultation Zod v4 validation schema
  supabase/                           # Browser, server (async cookies), and admin clients
```

---

## Environment Variables

Configure these server-side variables locally in `.env.local` (never commit secrets) and in **Vercel → Settings → Environment Variables** (`Production` / `Preview`):

| Variable | Required | Scope | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes (or Groq) | Server | Primary provider for `/api/chat` *(aliases: `GOOGLE_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`)* |
| `GROQ_API_KEY` | Recommended | Server | Automatic fallback provider for `/api/chat` |
| `GROQ_MODEL` | Optional | Server | Overrides default first Groq fallback model |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Public | Supabase project URL for auth & consultations |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public | Supabase public anon key |
| `SUPABASE_URL` | Optional | Server | Fallback URL for server admin client |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server | Admin-only Supabase service role key |
| `RATE_LIMIT_SALT` | Yes | Server | Random salt (min 32 characters) for hashing client IPs |
| `NEXT_DIST_DIR` | Optional | Build | Custom Next.js build directory override (defaults to `.next`) |

See `.env.example` for the blank template.

---

## Local Development & Verification

```bash
# Install dependencies (choose pnpm or npm/bun)
pnpm install --frozen-lockfile

# Copy environment template and fill in local values
cp .env.example .env.local

# Run development server (http://localhost:3000)
pnpm dev

# Type check & production build
pnpm lint
pnpm build
```

---

## Legal & Data Disclaimer

- Statutory reference notes under `data/laws/` and `data/knowledge.txt` (`Income Tax Act 2023`, `VAT & Supplementary Duty Act 2012`, `Companies Act 1994`) are **general informational baselines only** and not formal legal or tax advice. Rates, thresholds, exemptions, PSR requirements, Mushak forms, and RJSC procedures change via Finance Acts/Ordinances, NBR SROs, and RJSC circulars.
- Public chat **never** accesses internal client `.xlsx` files, client emails, phone numbers, TINs, or internal pricing schedules.

---

## Pre-Launch Checklist

- [ ] Verify all required environment variables are configured in Vercel (**Preview** & **Production**).
- [ ] Confirm details marked `[তথ্য প্রয়োজন]` in `data/knowledge.txt` (founding date, office hours/weekly holidays, active Business SIM/WhatsApp status) before publishing them.
- [ ] Remove any temporary export archive inside `public/downloads/` before pushing to a public repository or deploying to production.
- [ ] Run final smoke tests for desktop/mobile layout, hero text rotation, chatbot EN/বাংলা replies, plain-text formatting, and consultation submission on the Preview URL before merging to `main`.

---

## Contact

- **Firm:** Zahir & Associate (Proprietor: Md. Zahirul Islam)
- **Email:** `zahirassociate2027@gmail.com`
- **Website (Preview):** `https://zahir-associate-v0.vercel.app`