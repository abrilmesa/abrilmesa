# Week 3 · Exercise 3 — Turn a finding into a task (Trello)

App: https://abrilmesa-fashion-returns.vercel.app (Vercel project `abrilmesa-fashion-returns`).
Entry point: Products & sizes → Cropped Trousers · XL → **Create follow-up task →**
Direct view: https://abrilmesa-fashion-returns.vercel.app/#view=products&product=P012&size=XL

All data is synthetic (Fashion Returns foundation v1.1 + 1 audited practice edit from Exercise 2). No keys, tokens or the lab phrase appear in this repository.

## Checkpoint 1 · Connect and choose the task context

**Selected finding:** Cropped Trousers (P012) · size **XL**, Oct 2025–Sep 2026: unit return rate **46.67%** (21 returned / 45 sold, 40 sales lines). That is the highest size of the product (all sizes 33.07%), about double the overall rate (22.88%). Its fit-related share is *lower* (38.10%, 8 / 21) than the product's 45.67%, so the cause isn't obvious, which makes it worth investigating. It's a small group, so one or two returns move the rate noticeably; the card says so.

**Destination (own practice account):** board **Fashion Returns Lab** → list **Investigate** (list ID `6afcf64f6028d8d6aecb1d04`; IDs are not secrets). The destination is the *list*, fixed on the server; the board is its container; no card exists yet.

**Server-side access:**
- Trello app "Fashion Returns Lab" (no Power-Up capabilities; REST API only). API key + user token generated with `expiration=30days&scope=read,write`. The API secret is not used or stored.
- Vercel Production env: `TRELLO_API_KEY`, `TRELLO_TOKEN`, `TRELLO_LIST_ID` (+ existing `LAB_ACCESS_KEY`). Credentials are sent to Trello in an `Authorization: OAuth …` header from `/api/fashion-trello`, never to the browser.
- The browser sends only the lab phrase (timing-safe check; wrong/missing phrase → 401, no Trello call). The server rejects a create request whose `expected_list_id` differs from `TRELLO_LIST_ID`.

**Read-only connection check (live, 2026-11-29 02:14:21 UTC), "Check destination · no card created":**
"Trello accepted read-only requests for the token and the destination list. No card was created."

| Board | Destination list | List ID | Token expires | Token permissions |
|---|---|---|---|---|
| Fashion Returns Lab | Investigate | 6afcf64f6028d8d6aecb1d04 | 2026-12-29 02:00:29 UTC (30 days) | Board: read+write · Organization: read+write |

**Permission review:** the `read,write` scope covers what's needed (read the list, create one card), but Trello applies it to boards *and* workspaces (organization). The app only calls `GET /tokens/{token}`, `GET /lists/{id}` (+ board name), `GET /members/me/boards` (list discovery) and, later, `POST /cards` to the fixed list. It never edits workspaces. The token expires in 30 days; it can be revoked earlier in Trello → Settings → Applications.

**Setup issue fixed:** the first `TRELLO_LIST_ID` value contained a pasted leading tab, so the format check failed. The server now trims whitespace from Trello env values (commit `7db6ff2`).

Code: `api/fashion-trello.js`, `server-lib/fashion-trello.mjs` (commits `2052f06`, `7db6ff2`).

## Checkpoint 2 (optional) · Refine the follow-up task

**Source context** (verified in Supabase and in the app's generated draft, 2026-11-29): Cropped Trousers · XL, original sales Oct 2025–Sep 2026, eligible deliveries with a complete 30-day window: **46.67%** (21 / 45, 40 sales lines) vs 33.07% for the product (127 / 384) and 22.88% overall (1,660 / 7,256).

Reported reason groups, XL vs the other sizes of the same product:

| Group | XL | Other sizes |
|---|---|---|
| Fit | 38.1% (8/21) | 47.2% (50/106) |
| Preference | 28.6% (6/21) | 19.8% (21/106) |
| Quality | 28.6% (6/21) | 17.9% (19/106) |
| Expectations | 4.8% (1/21) | 13.2% (14/106) |
| Unknown | 0% (0/21) | 1.9% (2/106) |

**Not inferred:** no cause is claimed. Reasons are customer-selected clues; 45 sold units is a small group where one or two returns move the rate by several points. The higher Quality and Preference shares only decide *what to check first*.

**Bounded task:** for Cropped Trousers XL only, in this period, review the 21 returned units' reason details/comments, XL size-chart measurements vs other sizes, the product page and photos, and supplier/warehouse damage notes. Decide whether a specific issue explains the gap or it is small-sample variation.
**Suggested owner (role):** Trousers category / merchandising lead, with QA for the quality-related returns.
**Useful response (within 10 working days):** what was checked; finding (specific issue with evidence, or "no clear cause / small-sample variation"); recommended action with owner and target date.

The app now generates this draft automatically from the selected product × size, still editable before review.

## Checkpoint 3 · Review and create the task

**Prepared in context:** Products & sizes → Cropped Trousers · XL → Create follow-up task. The editable draft was generated from the selected scope (content as in Checkpoint 2), reviewed and approved unchanged.

**Approved title:** Investigate high returns: Cropped Trousers size XL (46.67% unit return rate)
**Approved description:** evidence (scope; 46.67% = 21/45 with 40 lines; 33.07% product; 22.88% overall; reason groups XL vs other sizes; small-group caveat; dashboard link), bounded next step, suggested owner role (Trousers category / merchandising lead + QA), and the response needed within 10 working days. No cause is claimed.

**Review before creating** showed the exact destination (board Fashion Returns Lab → list **Investigate**, ID 6afcf64f6028d8d6aecb1d04), title, full description and the request marker. **Cancel** was tested first: "Cancelled. No card was created." (no request is sent on cancel).

**Duplicate protection:** each review gets a request marker (`fr-task-<uuid>`) appended to the card description. Before `POST /cards` the server reads the list's cards and, if one already has that marker, returns it (`already_created`) instead of creating another. The server also rejects any request whose list differs from `TRELLO_LIST_ID`. Tested with a mock (commit `ad5f67b`): replaying the same request returned the existing card and created none.

**Confirmed once (2026-11-29 02:27:06 UTC). Trello response shown in the app:**

| Field | Value |
|---|---|
| Result | New card created |
| Card ID | 6b0b8d794f52ffeaa943f004 |
| Card URL | https://trello.com/c/3DNvpBU4 |
| Board / list | Fashion Returns Lab / Investigate |
| Request marker | fr-task-07d91ecf-d04f-43b0-a78b-2694a9590b81 |
| Content matches review | Yes (title and description returned by Trello) |

The description ends with the footer "Created from the Fashion Returns dashboard · [request:fr-task-07d91ecf-…]". Creation does not prove assignment or resolution; Checkpoint 4 inspects the real card.

## Checkpoint 4 · Verify the card and its context

Opened the real card **https://trello.com/c/3DNvpBU4** (ID 6b0b8d794f52ffeaa943f004) in Trello on 2026-11-29 and compared it with the approved review:

| Check | Approved (app review) | Real card | Match |
|---|---|---|---|
| Board / list | Fashion Returns Lab / Investigate | Fashion Returns Lab / Investigate | ✅ |
| Title | Investigate high returns: Cropped Trousers size XL (46.67% unit return rate) | same | ✅ |
| Description | Evidence, bounded next step, owner role, response needed | same sections and figures (46.67% = 21/45; 33.07%; 22.88%; reason groups) | ✅ |
| Request marker | fr-task-07d91ecf-d04f-43b0-a78b-2694a9590b81 | in the description footer | ✅ |
| Duplicates | one create confirmed | one card in Investigate | ✅ |
| Members / due date | none set | empty | ✅ (not assigned) |

**Captured context vs current app data:** the card is a *snapshot* of the dashboard at creation time (2026-11-29 02:27 UTC). The app's figures still match it now (Cropped Trousers XL = 21 / 45 = 46.67%, re-read from the live RPC), but the card would not change if the data did. The app only writes to Trello on an explicit, reviewed create; there is no sync or update call. The dashboard link in the card opens the *current* view, so a reader can compare the snapshot with live data.

**Lifecycle:** creating the card only records the request in the Investigate list. It has no member assigned, no due date, no reply and it has not moved list, so it is not yet accepted, assigned or resolved. Those are later human steps in Trello (assign the owner role, add a due date, reply with findings, move to Done).

## Checkpoint 5 (optional) · Make the task easier to answer (preview only)

**AI request:** "Improve this investigation request without adding unsupported claims. Show the wording change and explain what a responder should return." **Preview only:** the existing card https://trello.com/c/3DNvpBU4 was not edited and no second card was created.

**Record reference verified (Supabase, read-only, 2026-11-30):** the 21 returned units for Cropped Trousers (P012) · XL, sales Oct 2025–Sep 2026, by reason code. They add up exactly to the card's reason groups (Fit 8 = LARGE 6 + SMALL 2; Quality 6 = DAMAGED 3 + QUALITY 3; Preference 6 = MIND; Expectations 1 = EXPECT).

| Reason code | Units | Return IDs |
|---|---|---|
| LARGE (too large) | 6 | R000531, R001067, R001130, R001318, R001621, R001642 |
| MIND (changed mind) | 6 | R000310, R000594, R000747, R001078, R001082, R001330 |
| DAMAGED | 3 | R000157, R000270, R001270 |
| QUALITY | 3 | R000618, R001438, R001603 |
| SMALL (too small) | 2 | R000617, R001643 |
| EXPECT (not as expected) | 1 | R000079 |

**Before (opening of the next-step section on the card):**
> For Cropped Trousers size XL only, in Oct 2025–Sep 2026: review the 21 returned units' reason details and any return comments, the XL size-chart measurements versus the other sizes, the product page description and photos, and any supplier or warehouse damage notes. Decide whether a specific issue explains the gap versus the other sizes, or whether it is within normal variation for a group this small.
>
> Useful response: 1. What you checked. 2. Finding… 3. Recommended action… with an owner and target date.

**After (improved wording, same facts and scope):**
> **Question to answer:** Is there a specific, checkable reason why Cropped Trousers XL had 46.67% of units returned (21 / 45) vs 33.07% for the product overall (all sizes, 127 / 384), or is the gap within normal variation for 45 units?
>
> **Records to start from (21 returns):** 6 "too large" (R000531, R001067, R001130, R001318, R001621, R001642) · 6 "changed mind" (R000310, R000594, R000747, R001078, R001082, R001330) · 3 "damaged" (R000157, R000270, R001270) · 3 "quality" (R000618, R001438, R001603) · 2 "too small" (R000617, R001643) · 1 "not as expected" (R000079). Dashboard: https://abrilmesa-fashion-returns.vercel.app/#view=products&product=P012&size=XL
>
> **Check, in this order:** (1) XL size-chart measurements vs L and the spec sheet (6 "too large"); (2) supplier/warehouse notes for the 6 damaged/quality returns: same batch, defect or carrier?; (3) product page and photos for the XL fit description.
>
> **Reply on this card (within 10 working days) with:**
> 1. Checked: which of (1)–(3) you checked and what you looked at.
> 2. Answer: **Specific issue** (name it, with the record IDs or document that show it) / **No clear cause** (consistent with small-sample variation) / **Can't tell yet** (what data is missing).
> 3. Action: the proposed change or "keep monitoring", with an owner and target date, or "no action".

**Why it is easier to answer:** the card now opens with one yes/no-style question instead of a list of activities; the responder gets the exact 21 return IDs instead of having to rebuild the filter; the checks are ordered by how many returns each could explain; and the reply has three fixed answers, so a closed card can be read without a meeting.

**What was preserved / not added:** same scope (P012 · XL · Oct 2025–Sep 2026), same figures (46.67% = 21/45, 33.07%, reason counts), same owner role and 10-working-day window. "Too large" and "damaged" are customer-selected reasons, so the wording asks whether they point to a cause and does not claim that XL runs large or that a batch was defective. I checked that every figure and ID in the new text matches the card and the database; 33.07% is labelled as the product total (it includes XL), not "other sizes".

## Checkpoint 6 (optional) · Compare two task scopes (previews only, no extra card)

**AI request:** "Compare these two project selections and the task context each should carry. Explain how to avoid mixing their evidence or scope." No second card was created; B is a preview.

**Verified (2026-11-30):** both selections recomputed with the deployed `model.js` against the live `fashion_dashboard_v1` RPC (validation passed), and reason codes / return IDs read from `public.returns` (read-only SQL; totals match the RPC). Same period and cohort for both: original sales Oct 2025–Sep 2026, eligible deliveries with a complete 30-day window.

| | **A · Cropped Trousers (P012) · XL** (existing card) | **B · Linen Trousers (P016) · XS** (preview) |
|---|---|---|
| Unit return rate | **46.67%** (21 / 45, 40 lines) | **38.10%** (16 / 42, 34 lines) |
| Same product, other sizes | 31.27% (106 / 339) | 29.53% (75 / 254) |
| Product, all sizes | 33.07% (127 / 384) | 30.74% (91 / 296) |
| Gap vs other sizes | +15.4 pts | +8.6 pts |
| Fit (too large + too small) | 38.1% (8: 6 large, 2 small) vs 47.2% other sizes | 56.3% (9: **6 small**, 3 large) vs 53.3% other sizes |
| Quality (damaged + quality) | **28.6%** (6) vs 17.9% | 6.3% (1) vs 13.3% |
| Preference (changed mind) | **28.6%** (6) vs 19.8% | 6.3% (1) vs 14.7% |
| Expectations / Unknown | 4.8% / 0% | 18.8% (3) / 12.5% (2) |
| What stands out | reason mix **differs** from the product's other sizes (more quality and preference, less fit) | reason mix is **similar** to the other sizes: fit-led, like the whole product |

**A · task context (as on the card):**
> **Question:** Is there a specific, checkable reason why Cropped Trousers XL had 46.67% of units returned (21 / 45) vs 33.07% for the product overall, or is it normal variation for 45 units? **Start from:** 21 returns (6 too large, 6 changed mind, 3 damaged, 3 quality, 2 too small, 1 not as expected). **Check:** XL size chart vs L; supplier/warehouse notes for the 6 damaged/quality returns; product page for XL. **Owner role:** Trousers category / merchandising lead + QA.

**B · task context (preview):**
> **Question:** Linen Trousers XS had 38.10% of units returned (16 / 42) vs 29.53% for the product's other sizes, with a similar fit-led reason mix (56% fit, mostly "too small"). Is XS cut smaller than its size chart says, or does XS show the same product-wide fit pattern in a small group? **Start from:** 16 returns: 6 too small (R000185, R000955, R001140, R001256, R001482, R001509), 3 too large (R000192, R001429, R001484), 3 not as expected (R000548, R001255, R001657), 2 unknown (R000954, R001503), 1 damaged (R001176), 1 changed mind (R001599). **Check:** XS garment measurements vs the size chart and vs S; size guidance on the product page. Quality checks are not the priority (1 return). **Owner role:** sizing / technical design (pattern & grading), with the product page owner. Dashboard: https://abrilmesa-fashion-returns.vercel.app/#view=products&product=P016&size=XS

**Why the contexts must differ:** in A the *mix* is unusual for the product (quality and preference shares above the other sizes), so the question is "what is different about XL?" and QA is involved. In B the mix looks like the rest of Linen Trousers, so the question is about sizing (does XS fit as labelled, or is this the product's general fit issue in 42 units?). It goes to a different owner and needs different evidence. Both are small groups, so both must say "or normal variation" and neither claims a cause.

**How to avoid mixing evidence or scope:**
1. One card = one product × size × period. Each card carries its own numerator/denominator, comparison base (that product's other sizes, not a category or another product) and its own return IDs; the IDs above don't overlap.
2. Don't merge them into a "Trousers small/large sizes" card: they are different products with different reason patterns, and a merged rate would hide both.
3. Each card's dashboard link carries `product`, `size`, `start`, `end`, so the responder reopens exactly that selection; the request marker is per card.
4. If someone later wants a category-level task (Trousers 28.27%, 688 / 2,434), that is a third, separate scope with its own question, not an edit of A or B.
