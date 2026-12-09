# design-specs.md: UniShare (working name)

Companion to `requirements.md` (FR/NFR IDs are referenced below). Draft v0.2.

---

## 1. Architecture

```
┌──────────────────────── Next.js (App Router, Vercel) ────────────────────────┐
│                                                                              │
│  Family UI (/app/(family))        Hub staff UI (/app/staff)                  │
│  mobile-first                     tablet/laptop-first                        │
│          │                                 │                                 │
│          └────────────► Route Handlers / Server Actions ◄──┘                 │
│              /api/scan   /api/allocate   /api/handover                       │
│              /api/chat                                                       │
│                                   │            │                             │
└───────────────────────────────────┼────────────┼─────────────────────────────┘
                                    │            │
                     ┌──────────────▼──┐   ┌─────▼───────────────────────┐
                     │  Gemini API      │   │  Supabase                    │
                     │  - vision: scan  │   │  Postgres + RLS + pg_cron    │
                     │  - text: status  │   │  Storage (private bucket)    │
                     │    chatbot       │   │  Auth (seeded demo users)    │
                     └──────────────────┘   │  Realtime (inventory, notifs)│
                                            └──────────────────────────────┘
```

**Key principles**
- **AI only where it does real work** (requirements §3.1): the scan and the status chatbot. Everything else is forms and fixed rules.
- AI suggests, staff confirm (scan review), and rules decide (allocation, priority, wait times).
- The Gemini key is used only on the server.
- Mocked integrations go through `/lib/mock/` so they can be swapped for real ones later.

## 2. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router, TypeScript) | Server Actions for mutations; `proxy.ts` (formerly middleware) refreshes sessions |
| UI | Tailwind + shadcn/ui | `lucide-react` icons |
| DB / Auth / Storage | Supabase | RLS, Realtime, `pg_cron` for expiry and hold release |
| AI | Gemini (default `gemini-3.5-flash-lite`; set `GEMINI_MODEL` to change; Google retires old models, so check AI Studio if you get a 404) via `@google/genai` | `responseSchema` for the scan, function calling for the chatbot |
| Validation | Zod | |
| Excel export | `write-excel-file` | Exports the current table view as `.xlsx` on the client |
| Hosting | Vercel + Supabase cloud | Free tiers |

## 3. Authentication (mocked, FR-01–06)

Both mocks sit on top of **real Supabase Auth** with seeded users, so RLS still works.

### 3.1 Mock school sign-in
1. `/login` shows a generic "Sign in with your school account" screen with a **"Proof of concept"** badge.
2. Check the email with `/^[^@\s]+@students\.edu\.sg$/i`. Anything else gets the message "Only MOE student accounts can access UniShare".
3. Fake OTP screen: any 6 digits are accepted (demo hint `123456`).
4. Server action signs in with a seeded user for that email, or creates one on the fly when `DEMO_MODE=true`.

### 3.2 Mock Singpass (parent)
1. On `/verify`, a "Verify with Singpass" button opens a fake consent screen listing the data being shared.
2. The user picks a seeded persona (demo only): `fas_family` → **P1**, `low_income` → **P2**, `general` → **P3**.
3. The `verifyWithSingpass` server action (`app/verify/actions.ts`) writes `priority_tier`, `income_band` and `is_fas` to the profile with the service role. RLS deliberately stops families from editing their own profile.

> In the real version: the parent's Singpass/Myinfo provides children and income data, and FAS status is confirmed by the school.

### 3.3 Staff
Seeded `staff@hub.demo` user, `role = 'staff'`.

## 4. Data model (Supabase / Postgres)

```sql
create type user_role       as enum ('family','staff','admin');
create type priority_tier   as enum ('P1','P2','P3');
create type item_type       as enum ('shirt','blouse','shorts','pants','skirt','pinafore',
                                     'pe_top','pe_bottom','shoes','socks');
create type gender_fit      as enum ('boy','girl','unisex');
create type condition_grade as enum ('A','B','C');   -- A like new, B worn but fine, C reject
create type item_status     as enum ('pending_review','available','reserved','collected','delivered','rejected');
create type request_status  as enum ('open','partially_filled','filled','completed','cancelled');
create type fulfilment      as enum ('collect','deliver');
create type res_status      as enum ('reserved','ready','collected','dispatched','delivered','expired','cancelled');

create table schools (                 -- REAL schools (see requirements Q2)
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level text not null check (level in ('primary','secondary','jc')),
  colour_notes text                    -- AI hint, e.g. "white shirt, dark green shorts, crest on left chest"
);

create table hubs (
  id uuid primary key default gen_random_uuid(),
  name text not null, address text, opening_hours text, contact text
);

create table profiles (                -- 1:1 with auth.users
  id uuid primary key references auth.users on delete cascade,
  role user_role not null default 'family',
  display_name text,
  student_email text,
  priority_tier priority_tier,         -- null until the Singpass mock is done
  income_band text,                    -- 'low' | 'mid' | 'high' (mock)
  is_fas boolean default false,
  created_at timestamptz default now()
);

create table children (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references profiles(id) on delete cascade,
  nickname text not null,
  school_id uuid not null references schools(id),
  level text not null,                 -- 'P1'..'P6','S1'..'S5'
  gender gender_fit not null,
  height_cm int check (height_cm between 90 and 210),
  shoe_size numeric                    -- optional, for general items
);

create table uniform_items (           -- anonymous: no donor column
  id uuid primary key default gen_random_uuid(),
  hub_id uuid not null references hubs(id),
  school_id uuid references schools(id),   -- NULL = general item (shoes, socks)
  item_type item_type,
  gender gender_fit,
  size_label text,                     -- as printed, e.g. "S", "32", "UK 6"
  size_rank int,                       -- normalised for matching (§6)
  condition condition_grade,
  defects text[] default '{}',
  photo_paths text[] not null,
  ai_raw jsonb,
  ai_confidence numeric,
  privacy_flags text[] default '{}',   -- 'name_tag','person_in_photo'
  priority_hold_until timestamptz,     -- FR-44; null = no hold
  status item_status not null default 'pending_review',
  scanned_by uuid references profiles(id),   -- staff member, not donor
  created_at timestamptz default now(),
  confirmed_at timestamptz
);

create table requests (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  needs jsonb not null,                -- [{item_type, gender, school_id|null, size_rank, qty}]
  priority_tier priority_tier not null,-- snapshot at submit time
  fulfilment fulfilment not null default 'collect',
  delivery_address text,               -- only if deliver; cleared on delivered (NFR-01)
  collection_code text unique,         -- e.g. 'PD-7K3Q', one per request
  status request_status not null default 'open',
  created_at timestamptz default now()
);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests(id) on delete cascade,
  item_id uuid not null unique references uniform_items(id),
  hub_id uuid not null references hubs(id),
  pickup_by date,                      -- set when status becomes 'ready'
  status res_status not null default 'reserved',
  reason text not null,                -- e.g. 'In stock at request time' / 'Waitlist: P1, requested 7 Dec 14:02'
  created_at timestamptz default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  message text not null,
  link text,
  read boolean default false,
  created_at timestamptz default now()
);
```

### 4.1 Row Level Security (NFR-02)
| Table | family | staff |
|---|---|---|
| schools, hubs | read | read |
| profiles | own row (read only) | `family_directory` view (`display_name`, `priority_tier`) |
| children | own | read via request join |
| uniform_items | read `available` items only, through the view `catalogue` (no `ai_raw`, `scanned_by`; hold time exposed as `held_for_priority_until` for the label) | full |
| requests | own, read only (created by the server) | read + update status, clear address |
| reservations | own (via request) | read + update status |
| notifications | own | insert |

Storage: private bucket `uniform-photos`. Staff can upload and read. Families get **signed URLs** (60 min) for catalogue photos.

## 5. AI pipeline 1: scanning donations (FR-10–16)

### 5.1 Flow
```
Staff photographs garment (+ label) on /staff/scan
   ─► scanDonation server action (photos in FormData, resized to 1280 px in the browser)
        server: upload to Storage → Gemini (vision) + real school list + responseSchema
   ─► Zod-validate ─► insert uniform_items (pending_review)
   ─► /staff/review/[id]: editable fields, confidence bars, privacy flags
        privacy flag? ─► Confirm disabled ─► "Retake photos": new photos, AI re-check, old photos deleted
                         (or Reject: flagged photos deleted). DB trigger guard_privacy_flags() enforces this.
   ─► Confirm ─► confirm_item() (§7.2): waitlist first, else hold or available
   ─► Later corrections: /staff/inventory/[id] ─► update_stock_item() (re-offers to waitlist) or retire_stock_item()
```

### 5.2 Response schema
```ts
const ScanResult = z.object({
  school_id: z.string().nullable(),            // one of the provided ids, or null
  is_general_item: z.boolean(),                // shoes/socks/no school marking
  school_confidence: z.number().min(0).max(1),
  item_type: ItemType,          item_type_confidence: z.number(),
  gender: Gender,
  size_label: z.string().nullable(),           size_confidence: z.number(),
  condition: z.enum(['A','B','C']),
  defects: z.array(z.string()),
  privacy_flags: z.array(z.enum(['name_tag','person_in_photo'])),
  notes: z.string().max(200)
});
```

### 5.3 Prompt
```
You are helping staff at a school-uniform donation hub in Singapore sort donated items.
Photo 1 shows the whole item; photo 2 (if any) shows its label.

Schools (choose ONLY from these ids, or null):
{{#schools}}- {{id}}: {{name}} ({{level}}). Look: {{colour_notes}}{{/schools}}

Return JSON matching the schema. Rules:
- If the item has no school marking and is a generic item (e.g. plain white school shoes, socks),
  set is_general_item = true and school_id = null.
- Do not guess the school from colour alone if no crest or school text is visible; use null with low confidence.
- size_label: copy exactly what the label says; null if unreadable.
- condition: A = like new, B = visible wear but fine for school, C = torn, heavily stained or unwearable.
- privacy_flags: "name_tag" if any personal name is visible; "person_in_photo" if any part of a person is visible.
- Give honest confidences.
```
- `temperature: 0.2`. Images resized on the client to 1280 px.
- `ai_confidence` = minimum of the field confidences. Fields below 0.7 are shown in amber.
- **Fallback:** on a 10 s timeout or error, show the review screen empty with the toast "AI unavailable, fill in manually".

## 6. Requests and sizing (no AI, FR-30–35)

- `/lib/sizes.ts` holds a size chart per item type and gender (`height_cm → size_rank`), plus a mapping from each school's size labels to `size_rank` (seeded). Shoes use the shoe size directly.
- **Full set presets** (`/lib/presets.ts`), per level and gender, e.g. secondary boy = 3 shirts, 3 shorts, 1 PE top, 1 PE bottom, 1 pair of shoes.
- Form: choose child → "Full set" or "Choose items" → sizes pre-filled from height (editable, "size up" toggle) → collect or deliver → submit.
- Matching allows `size_rank` to be equal, or +1 if "size up" is on.
- Caps (FR-42) are checked on the form and again on the server.

## 7. Allocation (FR-40–45)

All logic is in Postgres functions, so it's atomic and two requests can't take the same item (`for update skip locked`, unique `reservations.item_id`).

### 7.1 On submit: `allocate_request(request_id)`
```
for each need:
  candidates = available items matching school (or general), type, gender/unisex,
               size_rank in [need, need + size_up]
               AND (priority_hold_until is null OR now() > priority_hold_until
                    OR request.priority_tier in ('P1','P2'))
               order by condition (A first), size_rank, confirmed_at
               limit qty  for update skip locked
  reserve each → reason 'In stock at request time'
  unmet qty stays on the request (status open / partially_filled) = waitlist
generate collection_code if fulfilment = 'collect'
```

### 7.2 When staff confirm an item: `confirm_item(item_id)`
```
1. Waitlist first:
   first open request needing this item, ordered by priority_tier (P1 first), then created_at
   → reserve, reason 'Waitlist: {tier}, requested {time}', notify family. Done.
2. Nobody waiting, and the item's size is scarce (§7.3):
   priority_hold_until = now() + 48h, status 'available'
3. Otherwise: status 'available'
```

### 7.3 Priority hold (FR-44)
- **Scarce** = for this school + item type + gender + size_rank, waitlisted demand created in the last 28 days is **more than** items confirmed in the last 28 days (view `scarce_sizes`).
- During the hold, only P1/P2 requests can reserve the item (the filter in §7.1).
- `pg_cron` runs `release_holds()` every hour: clears expired holds, then serves any P3 waitlisted requests for those items.
- In the demo: staff button **"Release holds now"**. The catalogue shows held items as "Reserved for priority families until {time}" (without saying which family).

### 7.4 Getting items ready and handing them over
- Reservations start as `reserved`. Staff pack the items. When **all reserved items** in a request are packed (or staff release a partial batch), they become `ready`, pickup_by = today + 7, and the family gets the notification "Ready to collect" or "Dispatched for delivery".
- Collection: `/staff/handover` → type in the code → the family's name is shown → staff check ID → `collected`.
- Delivery (proof of concept): staff mark `dispatched` → `delivered`, and `delivery_address` is set to null.
- Expiry (FR-43): `pg_cron` runs daily. `ready` reservations past `pickup_by` become `expired`, the items go back through `confirm_item()` (waitlist first), and the family is notified 2 days before. Demo button **"Run expiry now"**.

## 7A. AI pipeline 2: status chatbot (FR-61–65)

### 7A.1 Flow
```
/help (or floating button on /home, /requests/[id])
 ─► POST /api/chat { messages[] }
      Gemini + system prompt + function declarations
      function calls run with the USER'S Supabase session (RLS applies)
 ─► streamed reply
```

### 7A.2 Functions (all read-only)
| Function | Returns |
|---|---|
| `get_my_requests()` | Each child's requests: needed, reserved, ready, waitlisted items, request date |
| `get_wait_estimate(request_id)` | For each waitlisted need: queue position, donation rate, estimated range, reason, confidence |
| `get_my_pickups()` | Ready items, collection code, pick-up-by date, or delivery status |
| `get_hub_info()` | Address, opening hours, contact |

### 7A.3 Wait-time estimate (calculated): `wait_estimate(request_id)`
```
queue_ahead = open requests for the same school/type/gender/size that would be served first
              (higher tier, or same tier and earlier)
inflow_rate = matching items confirmed in the last 28 days ÷ 4   (items per week)
              if 0: hub-wide rate for that item type × the school's share, min 0.25
weeks       = (queue_ahead + qty_needed) / inflow_rate
range       = floor(weeks) to ceil(weeks × 1.5) weeks, capped at "more than 6 weeks"
confidence  = 'low' if fewer than 5 matching items in 28 days
```
Seed 28 days of item history so the numbers look sensible in the demo.

### 7A.4 System prompt (outline)
```
You are the UniShare status assistant. You help families check their own uniform requests.
- For anything about their requests, waiting time or collection, ALWAYS call a function. Never guess.
- Give wait times exactly as get_wait_estimate returns them, with the reason. Never promise a date.
- For general questions (eligibility, how it works, donating), answer in one line and link to /faq.
- You cannot change priority, reservations or the queue. If asked, explain the rules
  (financial assistance first, then lower income, then everyone; earlier requests first within a tier;
  some scarce sizes are held 48h for priority families) and give the hub contact.
- Never reveal other families' details, or any family's priority tier.
- Reply in the user's language (English, Chinese, Malay, Tamil). Short and kind.
```

### 7A.5 UI
- Suggested question chips: "How long do I still need to wait?", "Is anything ready?", "When must I collect?", "Why haven't I got my items?"
- Replies that used data show a small line underneath, e.g. "Based on your request from 7 Dec".
- Fallback on failure: a link to the FAQ plus the hub contact.

## 8. Routes and screens

### Family (mobile-first, bottom tabs: Home · Request · My requests · Help)
| Route | Purpose | FR |
|---|---|---|
| `/` | Landing page + "not affiliated" note | NFR-07 |
| `/login` | Mock school SSO + OTP | 01–02 |
| `/verify` | Mock Singpass, persona picker (demo) | 03–04 |
| `/home` | Child cards, notifications, things ready to collect | 36 |
| `/children/new` | Add child (school, level, gender, height, shoe size) | 30 |
| `/request` | Request form: full set / choose items, sizes, collect or deliver | 31–35 |
| `/catalogue` | Browse any school + general items | 33 |
| `/requests/[id]` | Status per item (reserved / ready / waitlisted with reason), collection code, delivery status | 34–36 |
| `/faq` | Normal FAQ page | 60 |
| `/help` | Status chatbot | 61–65 |

### Hub staff (tablet/laptop)
| Route | Purpose | FR |
|---|---|---|
| `/staff` | Impact counter strip + today's work: to review, to pack, collections due | 50 |
| `/staff/scan` | Camera/upload (garment + label), queue | 10, 16 |
| `/staff/review/[id]` | AI fields with confidence, privacy flags (retake required), confirm/reject | 11–15 |
| `/staff/inventory` | Filterable live table + Export to Excel | 20–21 |
| `/staff/inventory/[id]` | Correct details or remove an available item (with reason) | 25 |
| `/staff/packing` | Reserved items to pack → mark ready | §7.4 |
| `/staff/handover` | Collection code → check ID → collected. Delivery list → dispatched → delivered | 22–23 |
| `/staff/gaps` | Waitlisted demand vs stock, scarce sizes | 24 |

### API route handlers
| Route | Auth | Does |
|---|---|---|
| `scanDonation` server action (`app/staff/(console)/scan/actions.ts`) | staff | upload photos → Gemini vision → insert pending item |
| `createRequest()` (`lib/requests.ts`, called from the request form's server action) | family | validate needs + ownership → insert request (service role) → `allocate_request` |
| `POST /api/handover` | staff | collect / dispatch / deliver |
| `POST /api/chat` | family | Gemini + read-only functions under the user's session |

## 9. UI and visual guidelines
- **Tone:** calm and dignified. Use "Get uniforms" rather than "Apply for aid". The family sees priority only as "You're on the priority queue".
- **Real schools:** school names in text only. No crests or school colours in the app's own design.
- **Status chips:** available (green), held for priority (purple), reserved (amber), ready (blue), collected/delivered (grey), rejected (red).
- **Confidence UI:** a bar or % per AI field. Below 0.7 gets an amber outline and "Check this".
- **Mock labels:** "Proof of concept" badge on SSO, Singpass and delivery.
- **Empty states:** "No size M shirts right now. You're on the waitlist, and we'll notify you."

## 10. Demo script (≈2 min)
1. **Hook (15 s):** Sec 1 postings are out, and thousands of families need a new school's uniform in weeks. *(Check the real cohort size before using a number.)*
2. **Hub scan (30 s):** photograph a real uniform + label → fields fill in → fix one amber field → confirm. A second item shows a name-tag privacy flag.
3. **Family request (30 s):** mock school login → Singpass persona `fas_family` → add child (Sec 1, 158 cm) → "Full set" → sizes pre-filled → collect at hub → submit → some items reserved, PE top waitlisted.
4. **Fairness moment (20 s):** a `general` family asked for the same PE top size earlier. Staff scan a new PE top → it goes to the **P1 family who asked later**, with the reason shown, and the family gets a notification.
5. **Chatbot (10 s):** the general family asks "how long do I still need to wait?" → "1 family is ahead of you for this size, and about 1 comes in each week, so roughly 1–2 weeks."
6. **Handover (10 s):** staff pack → ready → type in the collection code → collected → impact counter goes up.
7. **Close (5 s):** future slide covering real Singpass/iCON, a hub network, subsidised delivery, textbooks and care equipment.

## 11. Folder structure
```
/app
  /(family)/{page,login,verify,home,children/new,request,catalogue,requests/[id],faq,help}
  /staff/{page,scan,review/[id],inventory,packing,handover,gaps}
  /api/{scan,allocate,handover,chat}/route.ts
  /verify/actions.ts   (mock Singpass server action)
/components/{ui,scan,inventory,request,chat}
/lib
  supabase/{client.ts,server.ts}
  ai/{gemini.ts,scan.ts,chat.ts,chat-tools.ts,schemas.ts}
  mock/{sso.ts,personas.ts}
  sizes.ts  presets.ts
/content/faq.md
/supabase
  migrations/*.sql   (schema, RLS, allocate_request, confirm_item, release_holds,
                      expire_reservations, wait_estimate, scarce_sizes view, cron jobs)
  seed.sql           (real schools, hub, users, personas, ~60 items incl. 28-day history,
                      2 waitlisted requests for the fairness moment)
```

## 12. Environment variables
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # server only (seeding, mock SSO)
GEMINI_API_KEY=                # server only
DEMO_MODE=true                 # persona picker, OTP hint, "Release holds now", "Run expiry now"
```

## 13. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Gemini guesses the wrong school | Prompt says null without a crest, staff review, `colour_notes` hints |
| Venue Wi-Fi is slow or down | Hotspot, pre-scanned seed items, manual fallback, backup demo video |
| Two requests reserve the same item | `skip locked` + unique `reservations.item_id` |
| Priority hold makes general families wait for no reason | Hold only on scarce sizes, 48 h maximum, released automatically |
| Chatbot makes up wait times or leaks data | Numbers come only from `wait_estimate()`, read-only functions under user RLS |
| Judges question the mocks or the use of real schools | "Proof of concept" badges, "not affiliated" note, a "real version" slide |
| AI misses a child in a photo | Scan page tells staff never to photograph children; staff reject any photo with a person; DB blocks confirming flagged items |
| Scope creep | MoSCoW in requirements, cut list in task.md |
