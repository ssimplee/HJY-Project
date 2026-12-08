# PassDown (HackRift)

Free school uniforms, shared fairly. Verified students only, families who need it most go first, and AI takes the slow sorting work off hub staff.

- **Specs:** [`docs/requirements.md`](docs/requirements.md) · [`docs/design-specs.md`](docs/design-specs.md) · [`docs/task.md`](docs/task.md) (tick tasks there as you finish them)
- **Stack:** Next.js 16 (App Router, TypeScript) · Tailwind v4 + shadcn/ui-style components · Supabase (Postgres, Auth, Storage) · Gemini

> Concept demo. Not affiliated with, or endorsed by, the schools shown.

---

## 1. First-time setup (each teammate)

**Install:** Node.js **22.18+**, Git, **Docker Desktop** (Windows: enable WSL 2). Docker is only needed for the database.

```bash
git clone https://github.com/ssimplee/HJY-Project.git
cd HJY-Project
npm install
cp .env.example .env.local  # Windows PowerShell: Copy-Item .env.example .env.local

npm run db:start            # starts local Supabase in Docker, prints URL + keys
```

Copy from the `db:start` output into `.env.local`:

| `.env.local` | from `npx supabase status` |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | API URL (`http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key (or "Publishable key") |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (or "Secret key") |
| `GEMINI_API_KEY` | your own key from Google AI Studio (optional until you work on scanning or chatbot) |

Then:

```bash
npm run db:reset    # applies migrations + seed, then creates the staff account
npm run dev         # http://localhost:3000
```

| Try | How |
|---|---|
| Family flow | `/login` → any `name@students.edu.sg` → any 6-digit code → pick a demo persona on `/verify` → `/home` |
| Staff | `/staff/login` → `staff@hub.demo` / value of `DEMO_USER_PASSWORD` |
| Database UI | Supabase Studio at http://127.0.0.1:54323 |

## 2. Commands

| Command | What it does |
|---|---|
| `npm run dev` | App on http://localhost:3000 |
| `npm run build` | Production build (also type-checks) |
| `npm run typecheck` | TypeScript only |
| `npm test` | Unit tests (Node's built-in test runner, no extra deps) |
| `npm run test:db` | Database / RLS tests with pgTAP against local Supabase |
| `npm run test:db:plain` | Same tests on a throwaway plain Postgres (no Docker; needs Postgres binaries, Linux/macOS) |
| `npm run db:start` / `db:stop` | Start / stop local Supabase |
| `npm run db:reset` | Rebuild the local DB from migrations + seed, then seed users |
| `npm run seed:users` | (Re)create `staff@hub.demo` |
| `npm run demo:reset` | Restore the demo scenario (waitlisted general family for the "priority family first" moment). Local only; for the cloud demo project run (PowerShell) `$env:ALLOW_REMOTE_DEMO_RESET="true"; node --env-file=.env.cloud scripts/demo-reset.ts` |
| `npm run seed:users:cloud` | Create the staff account in the **cloud** project (reads `.env.cloud`) |
| `npm run scan:test` | Try Gemini on photos in `scripts/photos/<item>/1.jpg, 2.jpg` (see the script header) |

**Before every push:** `npm test && npm run test:db && npm run build`.

## 3. How we work

- **Branches:** short-lived `feature/<thing>` branches → PR into `main`. `main` must always build.
- **Database changes only via migrations.** Never create or edit tables in the Supabase dashboard.
  ```bash
  npx supabase migration new add_something   # creates supabase/migrations/<timestamp>_add_something.sql
  npm run db:reset                           # apply locally, then add/adjust tests in supabase/tests/
  ```
  Everyone pulls and runs `npm run db:reset` to get the same database.
- **Security rules (RLS):** families can only *read* their own data. Anything that sets priority, creates requests or reserves items runs on the server (`createSupabaseAdmin()` or a `security definer` function). Every new table needs RLS + a test in `supabase/tests/`.
- **Secrets:** only in `.env.local` (git-ignored). `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` are server-only: never prefix them with `NEXT_PUBLIC_` or import `lib/supabase/server.ts` in client components.
- **No AI for show:** AI is used only for scanning donations and the status chatbot (requirements §3.1).
- **Privacy:** never photograph children. If the AI flags a person or a name tag, the item can only be confirmed after a retake that passes the AI check again (enforced in the database); flagged photos are deleted on retake or reject.
- **Mocks are labelled:** school sign-in and Singpass are proof-of-concept screens with a badge (`<PocBadge />`).
- **Domain constants** in `lib/domain.ts` must match the Postgres enums; `npm test` fails if they drift.

## 4. Project structure

```
app/
  page.tsx                 landing
  login/                   mock school SSO (+ signOut action)
  verify/                  mock Singpass, persona picker
  (family)/                bottom-tab shell: home, children/new, request, requests/[id], catalogue, faq, help (chatbot)
  api/chat/                status chatbot endpoint (Gemini + read-only lookups under the family's session)
  staff/login/             staff sign-in
  staff/(console)/         sidebar shell: dashboard, scan, review/[id], inventory (+ [id] edit/remove),
                           packing, handover, gaps
components/                ui primitives, ItemPhotos, notification bell, chat session
lib/
  domain.ts                shared enums/types (match the DB)
  mock/{sso,personas}.ts   pure mock rules (unit-tested)
  ai/                      scan (Gemini vision) + chat (prompt, tools)
  review.ts children.ts sizes.ts presets.ts   pure validation / sizing / caps (unit-tested)
  requests.ts              server-side request creation + allocation
  supabase/server.ts       server client, admin client, getSessionProfile()
proxy.ts                   session refresh + signed-out redirects (Next 16 "proxy", formerly middleware)
supabase/
  migrations/              schema, RLS, storage, allocation, Day 3/4 ops, stock edits, privacy guard
  seed.sql                 5 real schools, demo hub, 28 days of demo donations
  tests/*.test.sql         pgTAP tests (RLS, allocation, Day 3/4, stock edits, privacy, seed sanity)
scripts/                   seed-users.ts, scan-test.ts, demo-reset.ts
tests/unit/                node:test unit tests
tests/db/                  plain-Postgres runner for the pgTAP tests
docs/                      requirements, design specs, task list
```

## 5. Deploying (cloud Supabase + Vercel)

Vercel builds **`main`** as the live site; every other branch gets a preview link.

**First time**
1. Supabase dashboard → Database → Extensions: enable **pg_cron** (lets reservations expire automatically; without it, use the staff "Run expiry now" button).
2. Push the database (same migrations as local) and the demo seed:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote --include-seed   # --remote: the CLI targets your LOCAL database by default
   ```
3. Create `.env.cloud` (git-ignored) with the cloud URL + keys, a **strong** `DEMO_USER_PASSWORD`, then `npm run seed:users:cloud`.
4. Vercel → Add New → Project → import the repo; add every variable from `.env.cloud` (plus `GEMINI_API_KEY`, `GEMINI_MODEL`, `DEMO_MODE=true`) under Environment Variables; deploy.
5. Supabase → Authentication → URL Configuration: set **Site URL** to the Vercel URL.

**Every update after that**
- Code: merge into `main` → Vercel redeploys automatically.
- Database: if the merge added files in `supabase/migrations/`, run `npx supabase db push --remote` (Vercel never touches the database).
- Changed a Vercel environment variable? Redeploy (Deployments → ⋯ → Redeploy).

## 6. Troubleshooting

- **`db:start` fails:** Docker Desktop must be running. On Windows check WSL 2 is enabled.
- **"Supabase isn't set up yet" / "Is Supabase running?":** the app runs without a database (landing + login screens work). Start Supabase (`npm run db:start`) and copy the keys from `npx supabase status` into `.env.local`, then restart `npm run dev`.
- **"An Application Control policy has blocked this file" (Windows):** Smart App Control is blocking Next.js's compiler. Turn it off in Windows Security → App & browser control → Smart App Control, or develop inside WSL.
- **"permission denied for table …" on the cloud project:** newer Supabase cloud projects don't grant table access by default. Migration `*_api_role_grants.sql` does it; make sure you ran `npx supabase db push --remote`. New tables in later migrations get access automatically.
- **Gemini 404 "model … is no longer available":** Google retired that model. Set `GEMINI_MODEL` in `.env.local` to the one the error suggests (default is `gemini-3.5-flash-lite`).
- **`npm warn install-scripts` / `supabase` command not found:** newer npm blocks package install scripts until approved. Run `npm install-scripts approve supabase` (the Supabase CLI downloads its program in that script), then `npm install` again.
- **"running scripts is disabled" when typing `npm` (PowerShell):** run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
- **Postgres version warning on `db:start`:** set `major_version` in `supabase/config.jsonc` to the cloud project's version (Dashboard → Settings → Infrastructure).
- **Icons fail to import after a `lucide-react` upgrade:** icon names occasionally change; pick the new name at lucide.dev.
