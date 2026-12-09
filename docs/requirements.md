# requirements.md: UniShare (working name)

> Free school uniforms, shared fairly. Verified students only, families who need it most go first, and AI takes the slow sorting work off hub staff.

| | |
|---|---|
| Event | HackRift, 5-day build |
| Team | 3 people |
| Stack | Next.js + Supabase, Gemini (vision + text) |
| Status | Draft v0.2. Hub-based flow agreed. Open questions are in section 9 |

---

## 1. Problem

Every Singapore school has its own uniform. Children outgrow them every year, and families who move up a level or change school (P6 → Sec 1, Sec 4 → JC/Poly) suddenly have uniforms they can no longer use. Most of them get thrown away or sit in cupboards.

At the same time:
- new uniforms are a real cost for lower-income families at the start of every school year
- school pre-loved sales, where they exist, happen only now and then, only on-site, and nobody matches items by size. Incoming students (P1, Sec 1, transfers) can't get to them before term starts
- donating uniforms openly to the public is unsafe, because a school uniform can be used to pose as a student.

**Problem statement fit:** *How might we harness AI to make the world more sustainable, inclusive, safe, and resilient?*
- **Sustainable:** keeps textiles in use and out of the incinerator
- **Inclusive:** free uniforms, with families on financial assistance served first
- **Safe:** only verified students can get uniforms, so strangers can't get them

## 2. Users

| Persona | Description | Main goal |
|---|---|---|
| **Donor** | Parent or student with outgrown or unneeded uniforms. Donates **anonymously** | Drop off washed uniforms at the hub, nothing more |
| **Hub staff** | Staff at a government-backed collection hub (hub operations are pitch context) | Turn piles of donations into sorted, standardised stock quickly |
| **Family (receiver)** | Verified MOE student, often with a parent using the app | Get the right items in the right size, for free |
| **Priority family** | On school financial assistance (FAS) or in a low-income band | Be served first |

## 3. Scope

### 3.1 Design principle: no AI for show
AI is used only where it removes real work or answers something a family can't easily find out:
- **Uses AI:** scanning donated items (photo → school, item, size, condition, privacy check); the chatbot answering "where's my stuff / how long do I wait" from the family's real data.
- **Doesn't use AI:** requests (simple form), size recommendation (size chart), allocation and priority (fixed rules), wait-time numbers (calculated), FAQ (normal page).

### 3.2 In scope (we build this)
- One platform covering **all schools**, using **real school names**, plus a shared **general items** section (school shoes, socks)
- Hub staff side: scan, AI tagging, review, inventory, Excel export, handover (collection and delivery)
- Family side: mock student login, mock Singpass priority check, request form, reservations, collection code, notifications, FAQ page, status chatbot
- Rules for instant allocation, the waitlist and the priority hold
- Small impact counter strip

### 3.3 Out of scope (context in the pitch only)
- Real MOE/iCON SSO and real Singpass/Myinfo (we mock them)
- Running the physical hub, washing (donors wash before donating), the government funding model
- Real delivery (the "subsidised home delivery" option is shown in the UI but not connected to a courier)
- Payments (everything is free)

## 4. Functional requirements

Priority: **M** = must have for the demo, **S** = should have, **C** = could have (cut first)

### 4.1 Authentication and verification
| ID | Requirement | Pri |
|---|---|---|
| FR-01 | Mock "School account" sign-in screen. Only accepts emails ending in `@students.edu.sg`, then a fake OTP step | M |
| FR-02 | Signing in with any other email domain is rejected with a clear message | M |
| FR-03 | Mock "Singpass" (parent) returns seeded Myinfo-style data: name, children, household income band, FAS flag | M |
| FR-04 | System gives each family a priority tier (P1 FAS, P2 low income, P3 general) from the mock data | M |
| FR-05 | Separate staff login (seeded demo account) | M |
| FR-06 | Role-based access: families can't see staff pages. Staff see only the family details needed for handover | M |

### 4.2 Hub staff: AI intake (scanning)
| ID | Requirement | Pri |
|---|---|---|
| FR-10 | Staff take 1–2 photos per item (whole garment + label). **No donor details are recorded** | M |
| FR-11 | AI returns: school (from the real schools list, or "general item"), item type, gender, size label, condition grade (A/B/C), defects, confidence | M |
| FR-12 | Review screen shows the AI's guesses as editable fields. Low confidence (< 0.7) is highlighted | M |
| FR-13 | Staff confirm the item and it becomes `available` (or is held, see FR-44) | M |
| FR-14 | AI flags a **visible name tag / written name** or a **person** in the photo. A flagged item can only be confirmed after staff **retake the photos and they pass the AI check again** (no tick-box override; enforced in the database). Flagged photos are deleted on retake or reject | M |
| FR-15 | Items graded C (unwearable) are marked `rejected` / sent to textile recycling | S |
| FR-16 | Batch mode: queue several photos and review them one after another | C |

### 4.3 Hub staff: inventory and handover
| ID | Requirement | Pri |
|---|---|---|
| FR-20 | Inventory table with filters (school, item, size, status), updating live | M |
| FR-21 | Export the current view to `.xlsx` | M |
| FR-22 | **Collection handover:** staff type in the family's collection code, check the name against an ID, and mark the items `collected` | M |
| FR-23 | **Delivery handover (proof of concept):** list of delivery requests, then staff mark them dispatched and then delivered. The home address is deleted once delivered | S |
| FR-24 | Stock-gap view: which school/item/size combinations have waitlisted demand but no stock | S |
| FR-25 | Staff can **correct or remove available stock** after confirmation. A corrected item is re-offered to the waitlist (priority hold respected); reserved items can't be edited; removed items are kept as rejected with the reason | S |

### 4.4 Family: requesting uniforms
| ID | Requirement | Pri |
|---|---|---|
| FR-30 | Add a child profile: school, level, gender, height (cm). **No photos of children** | M |
| FR-31 | **Request form** (no AI): choose "Full set" (a preset list of items per level and gender) or pick items and quantities by hand. General items can be added too | M |
| FR-32 | Size is pre-filled from height using a size chart, and the family can change it. A "size up" toggle | M |
| FR-33 | Browse the catalogue of any school plus general items (no donor information) | S |
| FR-34 | Submit, and items in stock are reserved straight away. The rest go on the waitlist | M |
| FR-35 | Choose fulfilment: **collect at hub** (shows a collection code + pick-up-by date) or **subsidised home delivery** (address form, labelled proof of concept) | M |
| FR-36 | In-app notifications: "ready to collect", "waitlisted item found", "reservation about to expire" | M |
| FR-37 | Cancel a request or item (items go back to the pool) | C |

### 4.5 Allocation
| ID | Requirement | Pri |
|---|---|---|
| FR-40 | If stock is available when the family submits, it is reserved straight away | M |
| FR-41 | When a new item is confirmed, it goes to the waitlist first: **priority tier first, then the time of the request** | M |
| FR-42 | Per-child caps per item type (default: 3 shirts, 3 bottoms, 2 PE tops, 2 PE bottoms, 1 pair of shoes) | M |
| FR-43 | A reservation that isn't collected by its pick-up-by date (default 7 days) expires and the item goes back to the pool | S |
| FR-44 | **Priority hold:** a newly confirmed item in a **scarce** size is held for P1/P2 families for 48 hours before anyone can get it | S |
| FR-45 | Allocation is **rule-based and explainable**. Every reservation stores its reason. AI never decides priority | M |

### 4.6 Help
| ID | Requirement | Pri |
|---|---|---|
| FR-60 | Normal FAQ page (no AI): eligibility, how verification works, caps, collection, delivery, how to donate, privacy | M |
| FR-61 | **Status chatbot** answers questions about the family's own requests: "why haven't I got my shirts?", "how long do I still need to wait?", "when must I collect?" | S |
| FR-62 | Wait-time estimates are **calculated by the system** (queue position + recent donation rate) and shown as a range with the reason. The AI only words the answer | S |
| FR-63 | The chatbot can only read the signed-in family's data and can't change anything | S |
| FR-64 | For general questions the chatbot links to the FAQ page. When it can't help, it gives the hub contact details | S |
| FR-65 | Replies in English, Chinese, Malay or Tamil, matching the language the user writes in | C |

### 4.7 Impact
| ID | Requirement | Pri |
|---|---|---|
| FR-50 | Strip of 4 counters at the top of the staff home page: items received, items given out, families served, priority families served. Totals only | S |

## 5. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | **Privacy:** anonymous donations. No photos of children. Delivery address deleted after delivery. Collect only the data we need |
| NFR-02 | **Security:** Supabase RLS on every table. Private storage bucket with signed URLs. Gemini API key only on the server |
| NFR-03 | **Performance:** AI scan result in under 8 s per item on venue Wi-Fi |
| NFR-04 | **Resilience for the demo:** if Gemini fails, staff fill in the fields by hand and the chatbot shows the FAQ link + hub contact |
| NFR-05 | **Accessibility:** mobile-first family side. Large tap targets. Readable at 200% zoom |
| NFR-06 | **Explainability:** every AI field shows a confidence score and staff can override it. Every reservation shows its reason |
| NFR-07 | **Honest mocks and real schools:** mocked screens are labelled "Proof of concept". The landing page and pitch say "Concept demo, not affiliated with the schools shown". School crests appear only on photographed uniforms, never in the app's own design |

## 6. How the requirements map to the judging criteria

| Criterion (weight) | Covered by |
|---|---|
| Problem & Impact (25%) | Sec 1 / new school year hook, FAS priority, impact counters (FR-50) |
| Prototype & Technical Execution (25%) | Full flow working end to end: scan → inventory → request → reserve/waitlist → handover |
| Solution & Innovation (20%) | AI intake from photos, priority hold, a status chatbot based on calculated numbers, students-only checks as a safety feature |
| Feasibility & Future Potential (15%) | Real schools, one platform, government-backed hub, Singpass/iCON path, extends to textbooks and care equipment |
| Demo & Pitch (15%) | 2-minute scripted demo (design-specs.md §10) |

## 7. Success criteria for the demo
1. Scanning a real uniform photo fills in at least 4 of 6 fields correctly.
2. A priority family's request takes a newly scanned item ahead of an earlier general request.
3. Handing over items with a collection code updates the inventory and counters live.
4. The full demo runs in under 2 minutes without manual database fixes.

## 8. Assumptions
- Donors wash items before drop-off. Donations are anonymous. The hub is government-backed (pitch context).
- `@students.edu.sg` is shared by MOE students, so it proves *student*, not *which school*. School comes from the child profile.
- Under-15s have no Singpass, so the **parent's** Singpass is used. In the real version, FAS status is confirmed by the school.
- Most PE attire is school-specific. Only items like white school shoes and socks are "general items".

## 9. Open questions (please confirm)
| # | Question | Default if no answer |
|---|---|---|
| Q1 | App name? | "UniShare" |
| Q2 | Which real schools to seed? (Pick ones whose uniforms the team can borrow for the demo) | 5 schools: 3 secondary, 2 primary |
| Q3 | Item types: include ties, belts, school bags? | Shirts/blouses, shorts/pants/skirts/pinafores, PE tops/bottoms, shoes, socks |
| Q4 | Per-child caps OK (3/3/2/2/1)? | Yes |
| Q5 | "Scarce" rule for the priority hold OK (see design-specs §7.3)? | Yes |
| Q6 | Component library (shadcn/ui) OK, or does someone want to design custom UI? | shadcn/ui + Tailwind |
