# Personal Expense & Double-Entry Accounting Dashboard

A production-ready Next.js 14 (App Router) application for tracking personal
expenses using **real double-entry bookkeeping**, with three ways to add a
transaction — voice, natural-language text, and a manual form — all backed
by one shared accounting engine and Supabase.

## 1. What it does

- Tracks income, expenses, and transfers across multiple accounts (cash,
  bank, UPI, credit card, debit card, wallet).
- Every transaction creates a **balanced journal entry** (total debits =
  total credits), enforced atomically in the database.
- Dashboard shows today/week/month spending, remaining budget, top
  category, daily and category charts, and recent transactions.
- Add a transaction by:
  - 🎙️ **Voice** — browser speech-to-text → parser → confirmation → save
  - ✏️ **Text** — type naturally ("Paid 1200 for groceries yesterday using
    UPI") → parser → confirmation → save
  - **+ Manual form** — full accounting form with live journal preview
- Transactions page: search, filter (date range, category, account,
  amount), edit, delete, duplicate.
- Budgets: overall monthly budget or per-category budgets, with progress
  bars and over-budget warnings.
- Reports: monthly/daily/category/account spending, highest spending day,
  average daily spend, transaction count.
- Receipts: upload to a private Supabase Storage bucket, linked to a
  transaction.
- Full authentication (sign up, log in, log out, protected routes) with
  Supabase Auth, and Row Level Security so each user only ever sees their
  own data.

## 2. Technology stack

- Next.js 14 (App Router) + React 18 + TypeScript
- Tailwind CSS
- Supabase: Postgres, Auth, Storage, Row Level Security
- Recharts for charts
- Browser Web Speech API for voice-to-text (no paid speech API required)
- A dependency-free rule-based natural-language parser (`lib/parser`), with
  an **optional** server-side AI refinement step if you add an
  `ANTHROPIC_API_KEY` — the app works fully without it.

## 3. Project structure

```
app/               Next.js App Router pages (dashboard, transactions,
                    reports, budgets, settings, login, signup, api/parse)
components/        UI, dashboard, transactions, voice, charts, forms
lib/
  supabase/        Browser client, server client, auth middleware helper
  accounting/      The ONE accounting engine (types + engine.ts) used by
                    voice, text, and manual entry alike
  parser/          Rule-based natural-language parser
  hooks/           Shared data-fetching hook
  utils/           Formatting and date helpers
supabase/migrations/
  0001_initial_schema.sql        Tables, indexes, triggers, RLS, storage
  0002_transaction_functions.sql Atomic double-entry SQL functions
```

## 4. Set up Supabase

1. Create a project at https://supabase.com.
2. In the Supabase Dashboard, go to **SQL Editor** → paste the contents of
   `supabase/migrations/0001_initial_schema.sql` → **Run**.
3. Then paste and run `supabase/migrations/0002_transaction_functions.sql`.
4. Go to **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / publishable key** → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. Go to **Authentication → Providers** and make sure **Email** is enabled
   (it is by default). Under **Authentication → URL Configuration**, add
   your deployed site URL (and `http://localhost:3000` for local dev) to
   the Redirect URLs list, so email confirmation links work.
6. Storage: the migration already creates a **private** `receipts` bucket
   with policies so users can only read/write their own files — no manual
   Storage setup is required.

## 5. Environment variables

Create `.env.local` (for local dev) from `.env.example`:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR-ANON-KEY
```

Optional (server-side only, never exposed to the browser):

```
ANTHROPIC_API_KEY=sk-ant-...
```

If set, `app/api/parse/route.ts` uses it to refine natural-language parsing
for ambiguous sentences. If not set, the built-in rule-based parser handles
everything and the app works exactly the same, just with slightly simpler
extraction on unusual phrasing.

Never commit `.env.local` or any file containing real keys — `.gitignore`
already excludes them.

## 6. Run locally (optional)

```
npm install
npm run dev
```

Open http://localhost:3000.

## 7. Push to GitHub

1. Create a new empty repository on GitHub (no README/gitignore, to avoid
   conflicts).
2. On your machine or via GitHub's web uploader, add all these files to
   the repository root — **not** inside a subfolder. The repo root must
   directly contain `package.json`, `app/`, `components/`, `lib/`, etc.
3. Commit and push to the `main` branch.

## 8. Deploy to Vercel

1. Go to https://vercel.com → **Add New → Project** → import your GitHub
   repository.
2. Vercel will auto-detect **Next.js** (Root Directory should be left as
   the repository root — do not change it).
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `ANTHROPIC_API_KEY` (optional)
4. Click **Deploy**. Vercel runs `npm install` and `npm run build`
   automatically — both have been verified to succeed.
5. Once deployed, go back to Supabase → **Authentication → URL
   Configuration** and add your `https://your-app.vercel.app` domain to
   the allowed Redirect URLs (needed for signup confirmation emails and
   OAuth-style callbacks).

## 9. How voice entry works

Tapping **🎙️ Add by Voice** uses the browser's built-in `SpeechRecognition`
API (best supported in Chrome/Edge) to convert speech to text client-side —
no audio is uploaded anywhere. The resulting text is sent to the same
parser used by text entry, then shown on a confirmation screen with the
exact journal entry (debit/credit lines) before anything is saved. If the
browser doesn't support speech recognition, a message suggests using
Add by Text instead.

## 10. How text entry works

Typed sentences like *"I bought a pizza for ₹25 using UPI"* are sent to
`POST /api/parse`, which runs the rule-based parser (extracting amount,
description, merchant, category guess, payment-account hint, and date) and
optionally refines the result with an LLM if `ANTHROPIC_API_KEY` is set.
The result is shown on the same confirmation screen as voice entry. If a
payment account can't be determined, the confirmation screen asks you to
pick one before you can save.

## 11. Double-entry accounting model

Every save (from any of the three entry methods) calls one Postgres
function, `create_transaction_with_journal`, which atomically:
1. Inserts the `transactions` row.
2. Inserts a `journal_entries` header row.
3. Inserts two `journal_entry_lines` rows (always exactly one debit and
   one credit, for the same amount).
4. Updates the affected account balance(s).

Editing calls `update_transaction_with_journal` (delete + recreate inside
one transaction) and deleting calls `delete_transaction_with_journal`,
which reverses the balance effect before removing the row. Because this
all lives in the database, it's impossible for the app to save an
unbalanced entry or leave account balances out of sync, no matter which
UI path triggered the save.

## Database tables created

`profiles`, `accounts`, `categories`, `tags`, `transactions`,
`transaction_tags`, `journal_entries`, `journal_entry_lines`, `budgets`,
`receipts` — plus the `receipts` Storage bucket.

## Environment variables required

- `NEXT_PUBLIC_SUPABASE_URL` (required)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (required)
- `ANTHROPIC_API_KEY` (optional — improves natural-language parsing;
  the app is fully functional without it)

## Manual steps you need to take

1. Run the two SQL migration files in the Supabase SQL Editor (Section 4).
2. Copy your Supabase URL/key into Vercel's Environment Variables.
3. Add your production domain to Supabase's Auth Redirect URLs.
4. (Optional) Add `ANTHROPIC_API_KEY` if you want AI-refined parsing.
