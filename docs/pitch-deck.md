# PassDown pitch deck v1

Seven slides for a short concept pitch. PassDown is a proof of concept and is not affiliated with the schools named in the demo.

## 1. A new school should not mean a new financial burden

- Families can need a complete new uniform soon after school placement.
- Usable donated uniforms exist, but finding the right school, item and size is fragmented.
- PassDown turns donations into a dignified, trackable service.

Speaker note: Do not quote a cohort size until it has been checked against a current official source.

## 2. One flow from donation to handover

1. Hub staff photograph a garment and its label.
2. AI suggests school, item, size, condition and privacy flags; staff verify every field.
3. A verified family requests a set with sizes suggested from the child's height.
4. Rules reserve available stock or place unmet needs on a waitlist.
5. Staff pack the order and complete collection or delivery handover.

Speaker note: Show scan → review → request → pack → handover in the live demo.

## 3. Fairness is a rule, not an AI decision

- Allocation order is priority tier first, then request time.
- A newly confirmed item serves the highest-priority matching waitlist request.
- Scarce stock can be held for priority families for 48 hours, then releases automatically.
- Every reservation records a plain-language reason.

Speaker note: Reset with `npm run demo:reset`. The earlier P3 PE-top request should remain waiting when a later P1 family is served.

## 4. AI assists; people stay accountable

- Gemini reads garment and label photos, but staff confirm or correct the result.
- Low-confidence and conflicting evidence is highlighted for checking.
- Personal names are treated as privacy flags, never as school evidence.
- The family chatbot can only call four read-only tools under that signed-in user's access rules.
- Requests to expose another family or change queue position are refused.

## 5. Privacy and safety by design

- Families can only read their own children, requests, reservations and notifications.
- Staff access is role-checked; service keys remain server-side.
- Donation records do not store donor identity.
- Delivery addresses are cleared after delivery completes.
- Collection requires the code, family-name check and ID confirmation.
- Photos showing a child or a name tag can't enter stock: staff must retake them and pass the AI check again (enforced in the database), and flagged photos are deleted.

## 6. Operations teams can see what matters

- Live inventory and workflow counts show review, packing and handover work.
- Stock gaps show waitlisted demand with no matching stock.
- Impact counters track items received, items given out and families served.
- Scheduled jobs release expired holds and recycle missed collections back through the waitlist.

## 7. Pilot the full loop, then expand carefully

- Start with one hub and a small group of participating schools.
- Validate garment details, demand patterns, handover operations and family experience.
- Replace the proof-of-concept sign-in with approved iCON/Myinfo and school-confirmed assistance checks.
- Explore subsidised delivery, more hubs, textbooks and care equipment only after the uniform flow works reliably.

Closing line: PassDown makes every usable uniform easier to give, fairer to receive and simpler to account for.

## Two-minute demo run sheet

- 0:00–0:15 — problem and dignified service
- 0:15–0:45 — scan a uniform, correct one amber field, confirm it
- 0:45–1:15 — P1 family submits a full-set request; PE top is waitlisted
- 1:15–1:35 — confirm the matching PE top and show it goes to P1 before the earlier P3 request
- 1:35–1:45 — ask the chatbot for the wait estimate
- 1:45–1:55 — pack, ready and collect using the collection code
- 1:55–2:00 — show impact counters and close with the pilot ask
