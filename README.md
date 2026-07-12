# GrowEasy AI CSV Importer

An AI-powered CSV importer built as a Next.js 15 full-stack application. Upload any CSV file with arbitrary column names (Facebook lead exports, Google Ads, manual spreadsheets, real-estate CRM exports) and the system uses **Gemini 2.5 Flash** to map the columns into a fixed CRM schema.

---

## Features

- **Drag-and-drop CSV upload** with 5MB size limit (client + server validated)
- **AI column mapping** — any CSV format → fixed 15-field CRM schema
- **Hard business rules enforced**:
  - `crm_status` only accepts: `GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`, `BAD_LEAD`, `SALE_DONE`
  - `data_source` only accepts: `leads_on_demand`, `meridian_tower`, `eden_park`, `varah_swamy`, `sarjapur_plots`
  - Dates normalized to ISO 8601
  - Multiple emails/phones → first used in field, rest appended to `crm_note`
  - Records with no email AND no phone are skipped (with reason)
- **Batched AI processing** — 25 rows/batch, 8 concurrent, with exponential-backoff retry
- **Zod validation** of every AI-returned record (safeParse — bad records skip, rest continue)
- **3-step wizard UI** with progress indicator, preview table, and results breakdown

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router, Turbopack) |
| Language | TypeScript (strict mode) |
| UI | shadcn/ui + Tailwind CSS |
| File Upload | react-dropzone |
| CSV Parsing | papaparse |
| Schema Validation | zod |
| AI | Google Gemini 2.5 Flash (`@google/genai`) |
| Toasts | Sonner |

---

## Setup

### Prerequisites

- Node.js **≥ 20.9.0**
- A **Gemini API key** from [aistudio.google.com](https://aistudio.google.com)
  - Use a project with **billing NOT enabled** — the free tier requires no billing
  - Free tier: ~10–15 requests/minute

### 1. Clone and install

```bash
git clone <repo-url>
cd growease-assignment
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

> **Important**: `.env.local` is in `.gitignore` — never commit it.

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 4. Build for production

```bash
npm run build
npm start
```

---

## Deployment (Vercel)

1. Push to GitHub
2. Import the repo in [vercel.com](https://vercel.com)
3. Set environment variable `GEMINI_API_KEY` in the Vercel project settings
4. Deploy — no build configuration needed (Next.js auto-detected)

> The extract route has `export const maxDuration = 60` to prevent serverless timeouts on large CSVs.

---

## Project Structure

```
app/
├── api/
│   └── import/
│       ├── parse/route.ts       # CSV upload → raw JSON rows (no AI)
│       └── extract/route.ts     # Batched AI mapping → CRM JSON
├── page.tsx                     # 4-step wizard (client component)
└── layout.tsx
components/
├── upload/
│   ├── dropzone.tsx             # react-dropzone with 5MB validation
│   └── upload-step.tsx          # Step 1 — upload + sample CSV link
├── preview/
│   └── preview-table.tsx        # Step 2 — raw data preview (no AI here)
└── results/
    ├── results-table.tsx        # Step 3 — imported + skipped records
    └── import-summary.tsx       # Count cards
lib/
├── csv/parse.ts                 # papaparse wrapper
├── csv/validate.ts              # CSV sanity checks
├── ai/
│   ├── prompt.ts                # System prompt + few-shot examples
│   ├── extract.ts               # Batch + concurrency + retry
│   └── schema.ts                # Zod schema for CRM record + AI envelope
├── crm/constants.ts             # crm_status + data_source enums
├── api/response.ts              # apiSuccess / apiError helpers
└── types.ts                     # Shared TypeScript types
public/
└── sample-lead-export.csv       # Sample CSV for testing
```

---

## Known Limitations

- **CSVs are capped at 200 rows per import** due to serverless function timeout constraints on the free tier. The extract API route runs within Vercel's 60-second maximum function duration (`maxDuration = 60`); processing more than ~200 rows with AI extraction risks hitting this hard timeout and returning a 504 `FUNCTION_INVOCATION_TIMEOUT`.

- **A production version** would move AI extraction to a background job queue (e.g. [Vercel Queues](https://vercel.com/docs/functions/queues), [Inngest](https://www.inngest.com/), or a Redis-backed worker) with the frontend polling a status endpoint, rather than blocking the HTTP request. This would remove the row cap entirely and support arbitrarily large CSVs.

- **Free-tier Gemini API rate limits** (~10–15 requests/minute) are mitigated by the exponential-backoff retry logic, but extremely large batches of concurrent requests may still encounter 429 errors.

---

## CRM Schema

| Field | Type | Notes |
|-------|------|-------|
| `created_at` | string | ISO 8601 — `new Date(x)` must not return Invalid Date |
| `name` | string | Full name |
| `email` | string | First email only; extras → `crm_note` |
| `country_code` | string | Digits only, no `+` prefix |
| `mobile_without_country_code` | string | Digits only, no country code |
| `company` | string | Company/org name |
| `city` | string | |
| `state` | string | |
| `country` | string | Full country name |
| `lead_owner` | string | Assigned sales rep |
| `crm_status` | enum | `GOOD_LEAD_FOLLOW_UP` \| `DID_NOT_CONNECT` \| `BAD_LEAD` \| `SALE_DONE` |
| `crm_note` | string | Catch-all: extra emails, phones, remarks. `\n`-separated, no raw newlines |
| `data_source` | enum | `leads_on_demand` \| `meridian_tower` \| `eden_park` \| `varah_swamy` \| `sarjapur_plots` |
| `possession_time` | string | e.g. "immediate", "6 months" |
| `description` | string | General lead description |
