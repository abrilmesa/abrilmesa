# Week 3 · Exercise 4 — Open a technical investigation issue (GitHub)

App: https://abrilmesa-fashion-returns.vercel.app (Vercel project `abrilmesa-fashion-returns`).
Entry point: Products & sizes → Cropped Trousers · XL → **Report technical issue →**
Direct view: https://abrilmesa-fashion-returns.vercel.app/#view=products&product=P012&size=XL

All data is synthetic. No tokens, keys or the lab phrase appear in this repository.

## Checkpoint 1 · Connect and choose the technical context

**Destination repository:** `abrilmesa/abrilmesa` (public, Issues enabled, default branch `main`). It is the repository that holds the dashboard code, so the issue sits next to the code it concerns.

**Token (fine-grained, server-side only):** "Fashion Returns Lab issues", resource owner `abrilmesa`, **only** `abrilmesa/abrilmesa`.
- Repository permissions: **Issues: Read and write** + Metadata: Read (mandatory). No Contents, Pull requests, Actions or user permissions.
- Expires 2026-12-30 (30 days). Stored only in Vercel Production as `GITHUB_TOKEN`; `GITHUB_REPO = abrilmesa/abrilmesa`. It was regenerated once before saving because the first value was not copied (the old value is invalid).

**Server path:** browser → `/api/fashion-github` (checks `LAB_ACCESS_KEY`, timing-safe) → GitHub REST API with `Authorization: Bearer <token>` from the server. The browser never receives the token.
- `GET /api/fashion-github` → status only: `configured`, repository `abrilmesa/abrilmesa`, nothing missing (2026-11-30).
- Wrong phrase → **401**, no GitHub request.
- "Check repository · no issue opened" calls only `GET /repos/{repo}` and `GET /repos/{repo}/issues?per_page=1`.
- Issue creation (for Checkpoint 3) needs a reviewed request whose `expected_repo` equals `GITHUB_REPO`; a request marker prevents duplicates. No branches, commits or PRs are created.

**Read-only connection check (live, 2026-11-30 23:35:02 UTC):** "GitHub accepted read-only requests for the repository and its issues. No issue was created."

| Repository | Issues enabled | Open issues | Token expires | Permission GitHub reports for reading issues |
|---|---|---|---|---|
| abrilmesa/abrilmesa (public) | Yes | 0 | 2026-12-30 23:20:34 UTC | `issues=read` |

Verified on GitHub afterwards: the repository still has **0 issues** (open or closed).

### Technical concern chosen: validation rule

**Context in the app:** Products & sizes · Cropped Trousers · XL · Oct 2025–Sep 2026 · 46.67% (21 / 45); the data-status line shows "1 logged synthetic practice edit: −1 sold units vs foundation v1.1".

**Observation:** `validate()` in `fashion-returns/model.js` reconciles only **portfolio totals** to frozen foundation v1.1, allowing sold units = 7,257 + the audited delta. That exception was added in Exercise 2 so the dashboard keeps loading after the audited edit S006132 (3 → 2), which fixed that symptom.

**Test (local, in-memory copy of the live RPC response, no database write, 2026-11-30):** moving 1 sold unit from Cropped Trousers · XL (Oct 2025) to P001 · L (Oct 2025) **without** an audit entry was **accepted**. The overall rate stayed 22.88%, but Cropped Trousers · XL changed 46.67% → 47.73% (21/44).

**Remaining question:** should reconciliation check audited deltas per cohort (month × product × size) instead of only the total? Live data currently reconciles; this is a validation gap found by a test, not an observed data error.

Data checks run first (read-only SQL, 1,660 returns): 0 returns before delivery, 0 after the 30-day window, 0 refund ≠ units × net price, 0 deliveries before sale, 0 missing reasons. So no data-import issue was found; the concern is the validation rule.

**Draft prepared in the app (not opened):** title "Validation: dashboard reconciliation checks only portfolio totals, so offsetting unaudited unit changes would load", with sections Context, Observed behavior, Expected behavior, Supporting evidence, Requested investigation.

Code: `api/fashion-github.js`, `server-lib/fashion-github.mjs` (commit `5ddb13d`). Mock test: wrong phrase 401 with no call; inspect makes no POST; wrong repository rejected; replay of the same request returns the existing issue (one POST only).

## Checkpoint 2 (optional) · Refine the technical question

**AI request:** "Help formulate a technical investigation request from this actual project context. Include observed/expected behavior and useful evidence, label hypotheses and distinguish any completed correction from unresolved work."

**Selected current context:** Products & sizes · Cropped Trousers · XL · Oct 2025–Sep 2026 · 46.67% (21/45); 1 audited practice edit, delta −1.

**Technical question:** Should the dashboard's reconciliation check audited sold-unit changes per cohort (month × product × size) instead of only portfolio totals, so that an unaudited change that nets to zero is rejected?

**Re-verified before refining (2026-11-30):**
- Offsetting test reproduced a second time: accepted; Cropped Trousers XL 46.67% → 47.73%, overall unchanged at 22.88%.
- Table grants on `public.sales` (read-only query): only `postgres` has `UPDATE`; `service_role` has only REFERENCES/TRIGGER/TRUNCATE and writes through the audited function; `anon`/`authenticated` have none. So the realistic path is manual SQL or a future migration/import, not the app.

**Refined draft structure (app, commit below):** Context → **Corrected state vs remaining question** → Observed → Expected → Supporting evidence (view, code, grants, data checks) → **Hypotheses (not verified)** → Requested investigation.

| Part | Content |
|---|---|
| Completed correction | S006132 3 → 2 saved and logged (edit 1); `validate()` accepts the audited aggregate delta; live data reconciles. |
| Remaining question | The exception is checked only at portfolio level. |
| Hypotheses (labelled) | H1: matters only for manual SQL / future imports (other tools not reviewed). H2: per-cohort deltas from the RPC would close it (untested). |
| Not claimed | That any current figure is wrong. |

No issue was opened in this checkpoint; GitHub still has 0 issues.

## Checkpoint 3 · Review and create the issue

**Prepared in context:** Products & sizes → Cropped Trousers · XL → Report technical issue. Repository checked read-only first (abrilmesa/abrilmesa, Issues enabled, 0 open issues). The draft from Checkpoint 2 was reviewed and approved unchanged.

**Approved title:** Validation: dashboard reconciliation checks only portfolio totals, so offsetting unaudited unit changes would load
**Approved body sections:** Context · Corrected state vs remaining question · Observed behavior · Expected behavior · Supporting evidence · Hypotheses (not verified) · Requested investigation. It asks for an assessment and explicitly no code change in the issue.

**Review before opening** showed the exact repository, the full title and body and the request marker. **Cancel** was tested first ("Cancelled. No issue was opened."); cancel sends no request.

**Duplicate protection:** the marker `fr-issue-<uuid>` is kept across cancel/review in the same dialog and appended to the body as an HTML comment. Before `POST /repos/{repo}/issues` the server reads recent issues and returns any issue that already has the marker (`already_created`). It also rejects a request whose `expected_repo` differs from `GITHUB_REPO`.

**Confirmed once. Result shown in the app:**

| Field | Value |
|---|---|
| Result | New issue opened |
| Issue | **#1** · open · https://github.com/abrilmesa/abrilmesa/issues/1 |
| Repository | abrilmesa/abrilmesa |
| Created | 2026-11-30 23:54:21 UTC |
| Request marker | fr-issue-e8ddab07-b45d-442d-897a-e7caac9f16df |
| Content matches review | Yes (title and body returned by GitHub) |

**Checked on GitHub with the API (read-only) right after:** the repository has exactly **1** issue (#1). Its title and all 7 sections match, the marker is in the body, it was opened by `abrilmesa` with 0 assignees and 0 labels, and there are 0 pull requests. No branch or commit was created by this action (`main` unchanged at `3265da8`).

The validation gap itself is **not** fixed in this checkpoint, on purpose: the issue requests the investigation. Any fix will be a separate change that references #1.

## Checkpoint 4 · Verify the issue and explain the workflow

**Independent retrieval (GitHub REST API, read-only, 2026-11-30)** of https://github.com/abrilmesa/abrilmesa/issues/1, compared with the approved request. I regenerated the draft from the **live** app (same view, current data) and compared it character by character:

| Check | Approved (app review) | Real issue #1 | Match |
|---|---|---|---|
| Repository | abrilmesa/abrilmesa | abrilmesa/abrilmesa | ✅ |
| Title | Validation: dashboard reconciliation checks only portfolio totals, so offsetting unaudited unit changes would load | identical | ✅ |
| Body | 7 sections, 3,501 characters | starts with the exact approved 3,501 characters (no differences); the server added a 177-character footer with the marker | ✅ |
| Request marker | fr-issue-e8ddab07-b45d-442d-897a-e7caac9f16df | in the footer and as an HTML comment | ✅ |
| Source context | Cropped Trousers · XL · 46.67% (21/45); 1 audited edit, delta −1 | the live app still shows the same values, so the issue context is current | ✅ |
| Duplicates | one confirmed create | 1 issue in the repository, 0 PRs | ✅ |
| State | — | open · 0 comments · 0 assignees · 0 labels · not closed | — |

Timeline: one `referenced` event, from evidence commit `dcc2e92` ("Refs #1"). It links the documentation to the issue and does not change code or close it.

**What creating the issue proves:** the server-side token can write to the intended repository only through the reviewed path; the concern is recorded once with its context, evidence and request; and it is visible to a technical reviewer. **What it does not prove:** that anyone has triaged, accepted, investigated or fixed it. Still open: answering the three investigation steps (who can write `public.sales` outside the audited function; compare per-cohort options; recommend one with tests), then a separate reviewed fix referencing #1, and closing the issue only after that fix is verified.

### Four actions in this project (independently checked outcomes)

| Action | Where in the app | What was done | Checked on the real destination | Why it is useful |
|---|---|---|---|---|
| 1 · Email (Resend) | Overview → KPI → Share finding | Editable finding email, reviewed, Cancel tested, sent **once** to LAB_EMAIL_TO (2026-12-01 00:04 UTC, request fr-email-46b90d97-…). *(Completed after the first version of this table, which recorded connection only.)* | Inbox: arrived with exact subject/body and request ID. Resend lookup by ID: all checks Yes, status delivered. | Shares a finding with a stakeholder without exposing the key or letting the browser choose the recipient. |
| 2 · Saved numeric change (Supabase) | Products & sizes → Cropped Trousers XS → Open record detail | S006132 `units_sold` 3 → 2, reviewed with a predicted effect and stale-edit guard; saved once (edit 1, 2026-11-29 01:31 UTC). | SQL Editor: value 2, audit row, 1 edit. Effect: overall 22.87% → 22.88%, XS 31.82% → 32.56%; returns, refunds and fit unchanged. | Corrects a source record with an audit trail; the dashboard recalculates from the database. |
| 3 · Trello task | Products & sizes → Cropped Trousers XL → Create follow-up task | One card with evidence, bounded next step, owner role, response format (2026-11-29 02:27 UTC). | https://trello.com/c/3DNvpBU4 opened in Trello: list, title, description, marker match; 1 card. | Turns a business finding into owned, trackable work. |
| 4 · GitHub issue | Same view → Report technical issue | Issue #1 about the validation gap left by action 2 (2026-11-30 23:54 UTC). | GitHub API: 1 issue, exact content match, 0 PRs. | Hands a technical question to a developer, separate from the business task. |

The actions connect: the saved change (2) needed a validation exception, which revealed the technical question (4); the high XL rate became a business task (3). All four use the same pattern: server-held credentials, a lab phrase, a read-only check first, a review/cancel step, one confirmed action, and verification at the destination.

## Checkpoint 5 (optional) · Improve issue reproducibility

No new issue was opened and issue #1 was not edited; this is a local revised draft.

- **Added a committed reproducer:** `../../tests/offsetting-change.local.mjs` (reads the public RPC once, edits an in-memory copy, never writes). Run 2026-12-01: live response accepted; unaudited −1 on 2025-10 P012 XL / +1 on 2025-10 P001 L → **ACCEPTED**; overall 22.88% → 22.88%; Cropped Trousers XL 46.67% (21/45) → 47.73% (21/44).
- **Before:** "Reproduced twice (2026-11-30) in a local, in-memory test on the live RPC response…" (no script, command or exact cohort months).
- **After:** numbered steps (clone, `cd fashion-returns`, `node tests/offsetting-change.local.mjs`, Node 22), exact cohorts (2025-10 P012 XL and 2025-10 P001 L), expected vs actual output, and a pass condition for a fix (step 2 prints "rejected").
- Facts, evidence and the H1/H2 hypothesis labels were kept unchanged; no keys, phrase or personal data added (the publishable key is public by design).

## Checkpoint 6 (optional) · Later change-review step (future workflow, nothing created)

Checked 2026-12-01: 1 issue (#1, open), **0 pull requests**. Diagram: `screenshots/4-future-workflow.png`.

1. ✅ **Today (done):** issue #1 opened once and verified; reproducer committed (CP5). No code changed.
2. Investigate: answer the three questions in #1.
3. Decision gate: if the gap is not worth fixing, close #1 with reasoning and no PR.
4. Branch + PR "Fixes #1": per-cohort audited deltas from the RPC (new migration) + per-cohort check in `validate()`; the reproducer must print "rejected" and `edge-cases.local.mjs` must still pass.
5. Review by another person: diff, migration SQL, grants unchanged (service_role only), frozen totals unchanged, no secrets.
6. Verify on the Vercel preview (live data still loads: 22.88%, XL 46.67%), merge, re-check production, then close #1. Rollback = revert the PR.

## Update 2026-12-16 · the workflow in Checkpoint 6 was followed to the end

2. ✅ Investigated: three questions answered in https://github.com/abrilmesa/abrilmesa/issues/1#issuecomment-7793627923 (gap real via `postgres` only; options A/B/C compared; A+B+C recommended).
3. ✅ Decision gate: worth fixing (it changes cohort rates the decisions rest on).
4. ✅ Branch `fix/issue-1-per-cohort-validation` + PR https://github.com/abrilmesa/abrilmesa/pull/14 (migration 12 + per-cohort check in `validate()`). Reproducer prints **rejected**; `edge-cases.local.mjs` 7/7; new `issue1-per-cohort.local.mjs` 13/13.
5. Review: self-review of diff, migration SQL and grants (no peer reviewer available; labelled honestly). Grants on `public.sales` unchanged; the new table has no API grants.
6. ✅ Vercel preview checked, merged (`11ee42c`), production re-checked (22.88%, XL 46.67%, e2e 19/19), then #1 closed. Rollback = revert the PR (the DB fields are additive).

Evidence: `../issue1-fix/`.
