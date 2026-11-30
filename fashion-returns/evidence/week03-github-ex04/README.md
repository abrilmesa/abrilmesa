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
