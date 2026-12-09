# task.md: PassDown (working name)

3 people · 5 days · Next.js + Supabase + Gemini. References: `requirements.md` (FR IDs), `design-specs.md` (§ sections). v0.2.

## Roles

| Person | Owns | Also helps with |
|---|---|---|
| **A: Hub staff side + AI scan** | Scan, review, inventory, export, packing, handover, `/api/scan` | Borrowing real uniforms + test photos |
| **B: Family side + mocks** | Landing page, mock SSO/Singpass, children, request form, request status, catalogue, FAQ, chat UI | UI polish / design system |
| **C: Backend + rules + pitch** | Schema, RLS, seed, allocation, `confirm_item`, priority hold, expiry, `wait_estimate`, `/api/chat` | Pitch deck + demo script |

> Rule: **`main` must always be deployable.** Use short-lived branches and merge at least twice a day. Vercel preview builds for each PR.

---

## Day 1: Foundations

### All
- [x] Open questions settled: name PassDown, 5 real schools chosen (Q2), defaults kept for Q3–Q6
- [x] Repo: Next.js 16 + TS + Tailwind + shadcn/ui *(day1-setup)*
- [x] Deployed: cloud Supabase (`db push --remote`, staff account) + Vercel from `main`
- [x] Local Supabase config + `.env.example` (design-specs §12). Cloud project created, linked later
- [ ] Each teammate: install Docker, `npm install`, `npm run db:start`, fill `.env.local` (see README)
- [x] Shared Zod schemas (`lib/ai/schemas.ts`) + enums (`lib/domain.ts`, tested against the DB enums)

### C
- [x] Migration: enums + all tables + signup trigger (§4)
- [x] RLS + `is_staff()` + `catalogue` / `family_directory` views (§4.1), 20 pgTAP tests
- [x] Private storage bucket + policies
- [x] `seed.sql` v1: hub + **placeholder** schools; staff user via `npm run seed:users`; personas in `lib/mock/personas.ts`
- [x] Real schools seeded: Nanyang Pri, Rulang Pri, Hwa Chong, Dunman High, Nan Hua High (`colour_notes` researched)
- [x] Record the colours and marking placement visible in the Rulang Primary reference photos in `colour_notes`
- [x] Migration `20261209000001_rulang_colour_notes.sql` copies the new Rulang notes into already-seeded databases (cloud): run `npx supabase db push --remote` after merging
- [x] ~~Generate Supabase TS types~~ *Skipped on purpose: no visible benefit for the demo; tests cover DB mistakes. Post-hackathon cleanup.*

### A
- [x] Gemini client + scan prompt (§5.3) + `npm run scan:test` script
- [x] Run `npm run scan:test -- --seed` on six Rulang reference photos with all five schools in the prompt. Baseline failures included a shirt mistaken for Nanyang, an unreadable blouse size reported as 30 and plain shorts classified as general. Tuned the prompt using those failures.
- Final rerun identified Rulang on all four marked garments and left the two unmarked garments' school fields for staff review. The blouse size was left blank on one rerun but guessed as 32 on the final run. Treat that size as unverified.
- [x] Prepare six Rulang reference photos, one per item in `scripts/photos`. The set covers a shirt, blouse, PE top, PE shorts, formal shorts and skirt. Readable size labels, privacy flags and general items were outside this photo set.

### B
- [x] App shells: family (bottom tabs) + staff (sidebar), with role guards
- [x] Landing page with the "not affiliated" note
- [x] Mock SSO `/login` (FR-01, 02) + staff login `/staff/login` (FR-05)

**End of Day 1 check:** a student can log in on the deployed URL, and a Gemini call returns valid JSON for a real uniform photo.

---

## Day 2: Core flows, each person separately

### A
- [x] `/staff/scan`: camera/upload, resize to 1280 px, upload to storage, pending list (FR-10)
- [x] Scan server action (`scan/actions.ts`, replaces `/api/scan`): Gemini → Zod → insert `pending_review` (FR-11)
- [x] `/staff/review/[id]`: editable fields, confidence %, amber "Check this", privacy tick, confirm/reject, grade C blocked (FR-12–15)
- [x] Manual fallback when no key / AI fails / times out (NFR-04)
- [x] Confirm now calls `confirm_item()` (waitlist first, then hold/available) and stores `size_rank`
- [x] Unmarked bottoms: "current bag" pairing with the previous item's school, AI evidence + candidate chips, inferred schools capped at 60% so staff always check

### B
- [x] Mock Singpass `/verify` (server action, FR-03, 04) *(done early on Day 1)*
- [x] `/children/new`: nickname, school, level (per school type), boy/girl, height, optional shoe size (FR-30)
- [x] `/home`: child cards with suggested size + "Get uniforms" button (priority badge done on Day 1)

### C
- [x] `lib/sizes.ts` (labels S/M/L, chest/waist inches, age sizes, shoes → one rank scale; height → rank) + `lib/presets.ts` (full sets, caps) (§6)
- [x] `allocate_request()` with hold filter + `skip locked` (§7.1)
- [x] `confirm_item()`: waitlist first, then hold/available, notifies the family (§7.2)
- [x] Tests: 16 pgTAP allocation tests (instant reserve, P1-before-P3, hold, permissions) + unit tests for sizes/caps
- [x] `lib/requests.ts` `createRequest()` (server-side request + allocation), ready for the Day 3 form

**End of Day 2 check:** a confirmed item becomes `available`, and a hard-coded request reserves it or is waitlisted.

---

## Day 3: Connect the full flow

### A
- [x] `/staff/inventory`: filters + Realtime + Export to Excel (FR-20, 21)
- [x] `/staff/packing`: reserved items → mark ready (§7.4)

### B
- [x] `/request` form: full set / choose items, sizes pre-filled from height, size-up toggle, collect/deliver, caps (FR-31–35)
- [x] Hook `createRequest()` (lib/requests.ts) up to the form
- [x] `/requests/[id]`: status per item with reason, collection code, delivery status (FR-34–36)

### C
- [x] Scarce check + 48h priority hold in `confirm_item` *(done early on Day 2)*
- [x] `release_holds()` + cron (§7.3)
- [x] Notification for "reserved from waitlist" *(done early on Day 2)*
- [x] Notifications for: ready, about to expire (FR-36)
- [x] `wait_estimate()` + 28 days of seeded item history (§7A.3)

**End of Day 3 check (the full flow works):** scan → confirm → request → reserved/waitlisted → packed → ready, with a notification.

---

## Day 4: Handover, chatbot, polish

### A
- [x] `/staff/handover`: collection code → name → check ID → collected. Delivery list → dispatched → delivered, address cleared (FR-22, 23)
- [x] `/staff/gaps` (FR-24)
- [x] Improve the scan prompt using the Rulang photo failures described above
- [x] Edit / remove available stock after confirmation (`/staff/inventory/[id]`): corrections re-check the waitlist, priority holds respected, reserved items protected, 11 DB tests
- [x] Privacy fix: flagged photos (person / name tag) can't be confirmed with a tick; staff must retake photos and pass the AI re-check, enforced by a DB trigger; flagged photos deleted on retake/reject (7 DB tests)
- [x] Demo seed fixed: items match each school (Hwa Chong boys only, primary pinafores) + photo placeholder (5 DB tests)
- [x] Back links on login / staff login / verify / add child / catalogue / FAQ; capitalised labels (Boy, PE top), sorted size filter, Review link for pending items
- [x] Simple input sanitisation (`lib/sanitize.ts`): invisible/control characters stripped, whitespace tidied, length caps, no < > in names/sizes; applied to every free-text field

### B
- [x] Realtime notification bell (FR-36)
- [x] `/catalogue` (any school + general items, "held for priority families" label) (FR-33)
- [x] `/faq` page + `/content/faq.md` (FR-60)
- [x] `/help` chat UI + floating button + question chips + fallback (§7A.5)
- [x] Polish pass: "Proof of concept" badges, mobile, 200% zoom

### C
- [x] `/api/chat`: Gemini function calling, 4 read-only functions under the user's session (FR-61–64)
- [x] Test the chatbot with 15 tricky questions: other families' data, "move me up", off-topic, Chinese/Malay
- [x] Expiry + "Run expiry now" / "Release holds now" demo buttons (FR-43, 44)
- [x] Impact counter strip on `/staff` (FR-50)
- [x] **Demo reset script** (restores the waitlisted general request for the fairness moment)
- [x] Pitch deck v1

**End of Day 4 check:** feature freeze. The demo script (design-specs §10) runs start to finish 3 times without problems.

---

## Day 5: Demo hardening and pitch

### All
- [ ] Bug bash on different devices
- [ ] Rehearse the 2-minute demo (time it at least 5 times) + Q&A practice
- [ ] Record a **backup demo video**
- [ ] Hotspot, chargers, real uniforms + labels on the table
- [ ] Final deploy, reset the seed, tag `v1.0-demo`

### Prepare answers for likely judge questions *(written in `docs/pitch-deck.md` → Judge Q&A; still rehearse them out loud)*
- [x] "Why not Carousell / school pre-loved sales?" (incoming students can't get to them before term starts, no priority, no size matching, unsafe to sell openly)
- [x] "How does the real verification work?" (iCON domain, Myinfo, school-confirmed FAS)
- [x] "Isn't it unfair to make general families wait?" (only scarce sizes, 48 h, automatic release)
- [x] "What stops resellers or misuse?" (verified students, caps, ID check at collection)
- [x] "What happens when the AI is wrong?" (confidence scores + staff review)
- [x] "Who runs and pays for the hub and delivery?" (government-backed, software is cheap)
- [x] "Do the schools know about this?" (concept demo, not affiliated, next step is to pilot with a parent group)

---

## Cut list (drop in this order if behind schedule)
1. FR-65 chatbot in other languages
2. FR-16 batch scan
3. FR-37 cancel
4. FR-23 delivery handover (keep delivery as a choice on the request form only)
5. FR-50 impact strip
6. FR-24 gaps view
7. FR-33 catalogue (the request form covers it)
8. FR-44 priority hold (mention it in the pitch instead)
9. FR-61/62 chatbot (the FAQ page stays)

**Never cut:** scan → review → inventory → request → reserve/waitlist (priority order) → ready → collection handover.

## Definition of done (per task)
- Works on the deployed Vercel URL
- RLS checked: a family account can't read another family's data
- No secrets in client bundles
- Loading + error state exists
