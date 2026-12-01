# Week 3 · Exercise 1 · Checkpoint 1 — Email connection

Fashion Returns continues as the student's permitted previous project; Northstar is not substituted for its data. App: https://hello-world-puce-two-10.vercel.app/fashion-returns/index.html .

This checkpoint implements KPI -> contextual menu -> Share finding -> scoped connection dialog. The metric, figures and original-sale period/category/product/size snapshot stay visible. No email-send route is enabled. Connection configuration and sending/receipt are distinct outcomes.

The original workshop's MIT Resend transport/configuration helper is retained in server-lib/resend-email.mjs with license attribution. A Fashion Returns connection adapter reads the same server variables. It does not pass Northstar's data or destinations into a Fashion Returns action.

User enters directly into the hello-world Vercel project's Production environment settings:
- RESEND_API_KEY: a Resend Full access key, never placed in chat, browser source or repository. Full access is needed for the workshop's later send/readback workflow; Sending access alone is insufficient for readback.
- LAB_EMAIL_TO: the user's own Resend account email; no personal recipient is hardcoded in the public repository.
- LAB_ACCESS_KEY: a random32–256character lab phrase, saved privately by the user. Shared classroom protection, not full multi-user authentication.
Save and redeploy the hello-world project. Do not accidentally configure the other abrilmesa Vercel project and expect this hostname's server settings to change.

GET /api/fashion-email returns redacted presence/format status only; never exposes the API key, lab phrase or private recipient. POST only accepts operation=inspect, requires the correct lab phrase and performs GET https://api.resend.com/domains. Its response discloses the intended recipient only to the authorized user. Domains are not returned. A successful check demonstrates read-only API authentication, not email delivery or recipient ownership. The user must choose their own account address; onboarding@resend.dev is restricted to that address unless using an appropriately verified domain.

No secret has been requested, obtained or used by the assistant. No key is stored locally. No email is sent, no automatic external retry, and every unsupported send/execute operation is rejected. Provider error bodies are redacted. Six meaningful mocked server checks passed: public redaction, missing settings, wrong phrase, send rejection, authorized GET-only inspection and error/no-retry handling. These tests do not establish a live Resend account connection.

At implementation time, provider credentials are pending user entry. Do not submit this as a successful configured connection until the redacted deployed result has been checked. Later checkpoints will add an editable email and exact preview/cancel/confirm using verified Fashion Returns source context; real sends require explicit user approval and actual inbox verification.

Sources: https://ie-apps-action-lab.vercel.app/start-here ; https://github.com/josncmar/ie-apps-action-lab ; https://resend.com/docs/dashboard/api-keys/introduction ; https://resend.com/docs/api-reference/domains/list-domains .

## Correction (2026-11-28)

The deployment details above are out of date. Fashion Returns is deployed by the separate Vercel project **`abrilmesa-fashion-returns`** (root directory `fashion-returns/`) at https://abrilmesa-fashion-returns.vercel.app — not `hello-world` (that project is QuakeScope). The email route only worked once `api/` and `server-lib/` were placed inside `fashion-returns/` (commit a21196d); `RESEND_API_KEY`, `LAB_EMAIL_TO` and `LAB_ACCESS_KEY` are set in `abrilmesa-fashion-returns` Production. Verified live: settings `configured`, then the read-only check returned `connection_verified` (2026-11-18 00:11:13 UTC); Resend API keys page showed the key as recently used. No email was sent at Checkpoint 1.

## Checkpoints 2–4 · Prepare, review/send once, verify (completed 2026-12-01)

App: https://abrilmesa-fashion-returns.vercel.app → Overview → KPI **Unit return rate** → Share finding. Code: commits `7f329a1` (send path) and `fb88620` (readback fix + lookup by ID).

**Prepared (editable) from the KPI context:** subject "Fashion Returns finding: Unit return rate 22.88% (October 2025–September 2026, All categories · all products · all sizes)". Body: finding, scope (eligible original sales, 30-day window), figures (1,660 returned / 7,256 sold · refunds $110,852.40 · fit share 50.84%), note on the 1 logged practice edit, link to the same view, and "reasons are clues, not causes; no action requested". Source record `fashion-returns:rate:2025-10_2026-09:all:all:all`.

**Server path:** `/api/fashion-email` with lab phrase (timing-safe). The recipient is `LAB_EMAIL_TO` (my own Resend account address), fixed on the server; a request with any extra field (e.g. `to`) is rejected. Sender `onboarding@resend.dev`. One `POST /emails` with `Idempotency-Key: ie-lab-email/<request ID>`; no automatic retry; uncertain results say "check Resend before retrying".

**Review and send:** read-only connection check first (2026-12-01 00:03:28 UTC); review showed From, To, source record, request ID, exact subject and body; **Cancel** tested ("Cancelled. No email was sent."); then confirmed **once**.

| Field | Value |
|---|---|
| Result | Email accepted by Resend |
| Email ID | 01a22eeb-1550-76e6-83e7-b4fe72e8b63d |
| Sent | 2026-12-01 00:04:48 UTC |
| Request ID | fr-email-46b90d97-9f7f-4c07-8fcb-703d25156b63 |
| Source record | fashion-returns:rate:2025-10_2026-09:all:all:all |

**Verification on the real destinations:**
- **Inbox:** the email arrived (19:04 New York) from `onboarding@resend.dev`, with the exact subject and body, ending with the source record, the action request ID and `[ie-lab-action:fr-email-46b90d97-…]`.
- **Resend readback (read-only lookup by ID, 2026-12-01 00:19:31 UTC):** id matches, sender is the lab sender, single recipient = LAB_EMAIL_TO, no cc/bcc, request marker in body, provider status **delivered**, created 2026-12-01 00:04:48 UTC.
- Only one email was sent (idempotency key; no second confirm).

**Bug found and fixed during verification:** the first in-dialog readback said "did not confirm". Cause: Resend returns `cc: null` / `bcc: null` when none are set, and the helper accepted only an empty array, so a correct email was reported as a mismatch. Fixed in `fb88620` (null and [] both mean no extra recipients; line endings normalized) and added a read-only lookup by email ID that shows each check. Nothing was re-sent.

**What this proves / does not prove:** the finding reached the intended inbox with the reviewed content and a traceable request ID. It does not prove the reader acted on it; the email requests no action.

## Checkpoint 5 (optional) · Compare two message contexts (preview only, nothing sent)

Both previews were generated on 2026-12-01 from live data with the app's draft template (`screenshots/cp5-two-previews.png`).

| | A · Overview, all products (sent) | B · Cropped Trousers · XL (preview) |
|---|---|---|
| Rate | 22.88% (1,660 / 7,256) | 46.67% (21 / 45) |
| Refunds / fit share | $110,852.40 / 50.84% | $1,421.40 / 38.10% |
| Link / source record | `…:all:all:all` | `…&product=P012&size=XL` / `…:all:P012:XL` |

**Found in B (not fixed):** (1) the scope says "All categories · Cropped Trousers"; it should say "Trousers". (2) "includes 1 logged synthetic practice edit" is shown for every scope, but the edit (S006132) is in XS, so it is misleading for XL. Proposed fix: name the product's category, and show the edit note only when the edited cohort is inside the selection.

## Checkpoint 6 (optional) · Improve the message for its reader (wording only, nothing sent)

Reader: Head of Merchandising. Before/after in `screenshots/cp6-before-after.png`. The new draft separates **observed facts** (22.88% = 1,660 / 7,256; $110,852.40; fit share 50.84%; Relaxed Trousers XS 55.88% = 19/34 and Cropped Trousers XL 46.67% = 21/45), **what is not known** (fit reasons are customer-selected; small groups are volatile), **one question** (focus on sizing or all reasons first?) and **one next step** (reply by Friday). Same scope and figures as the sent email; all figures re-checked against live data on 2026-12-01.
