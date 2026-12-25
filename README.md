Zahir & Associate — Corporate Website
Official public-facing website for Zahir & Associate (ZA), an accounting, tax, VAT and corporate compliance service provider in Bangladesh. This repository is separate from FAMES & R Chartered Accountants and from ZA's internal Business Manager and Student Management applications.
- Website: https://zahir-associate-v0.vercel.app/
- Repository: https://github.com/zahirassociate2027-tech/zahir-associate-V0
- Hosting: Vercel
Features
- Responsive homepage and service navigation (desktop and mobile).
- SME 360° customized monthly compliance subscription; no published fixed price.
- Bilingual English/Bangla customer-support chatbot with Gemini primary and Groq fallback, retrieval from verified public knowledge, timeouts and privacy guardrails.
- Consultation request form with validation, consent and duplicate-submission protection.
- Protected administration workspace for authorized staff; not a public feature.
Technology
Next.js 15.5.31 (App Router), React 19, TypeScript, Tailwind CSS, Zod 4, Supabase, Gemini and Groq. The pnpm and Bun lockfiles are committed; use a frozen lockfile for reproducible installation.
Local development
Use a supported Node.js release compatible with the project (the release candidate was independently tested with Node.js 24 and pnpm 10.30.3).
git clone https://github.com/zahirassociate2027-tech/zahir-associate-V0.git
cd zahir-associate-V0
pnpm install --frozen-lockfile
pnpm dev
Open http://localhost:3000. For environment variables, create a local .env.local file containing only authorized test credentials. Never commit it.
Environment variables (names only)
Variable	Purpose	Exposure
GEMINI_API_KEY	Primary chatbot provider	Server only
GROQ_API_KEY	Fallback chatbot provider	Server only
GROQ_MODEL	Optional fallback model override	Server only
NEXT_PUBLIC_SUPABASE_URL	Supabase project URL	Public configuration
NEXT_PUBLIC_SUPABASE_ANON_KEY	Supabase public client key	Public configuration; rely on RLS
SUPABASE_URL	Optional server-side Supabase URL	Server configuration
SUPABASE_SERVICE_ROLE_KEY	Restricted server administration	Server only
RATE_LIMIT_SALT	Rate-limiting secret	Server only
Configure separate authorized values for Vercel Preview and Production. Never expose API keys, service-role credentials, passwords, OTPs or personal data; do not copy Production credentials into unapproved test environments.
Verification
pnpm exec tsc --noEmit
pnpm build
pnpm audit
Release candidate independently checked on 26 December 2026: TypeScript passed, production build passed, package audit returned zero reported vulnerabilities at the time of checking, and five local chatbot smoke tests passed with no AI credentials. These results do not guarantee future security or live provider availability.

Before final acceptance test desktop/mobile navigation, chatbot bilingual response and scope/privacy refusals, consultation validation, and admin authentication. Test real Gemini/Groq and database submissions only with authorized test credentials. Confirm the knowledge files are packaged with the chatbot API.
Release & maintenance
- Use a separate review branch for proposed changes and review its diff before merging.
- Test the Vercel Preview before approving Production promotion. Do not place source archives, internal documents, AI Studio logs or credentials in public/.
- Preserve the approved design and public service wording. Review dependency advisories regularly; rerun type checks, build and functional tests after changes.
- Maintain data/knowledge.txt and data/laws/ as verified public reference material only. Legal and tax rates, deadlines and procedures may change; direct case-specific requests to Get Consultation.
- Never include internal client files, pricing schedules, confidential records, signed documents or other firm identities in the public chatbot context.
Ownership
Zahir & Associate. Repository access, releases and production configuration remain subject to owner approval.
