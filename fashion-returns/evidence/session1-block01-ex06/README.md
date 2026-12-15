# Session 1 · Block 01 · Exercise 06 (optional) — Counterexample

Every query was **SELECT only**, so RAW is unchanged. Live: https://abrilmesa-fashion-returns.vercel.app/quality/#counterexample

## Original claim
From the dataset map (Ex01: *"lines, payments and returns describe what happened to that sale"*) and the dictionary (Ex05: *"refund ≤ order net; subtracted from net revenue"*):

> **Every return belongs to a completed, paid sale, so `refund_amount` ≤ amount paid, and refunds can simply be subtracted from net revenue.**

## Falsifying query
The query lists every return whose order is **not** `Completed` **or** whose refund is **larger than the payment**. If the claim were true, it would return 0 rows. It returned **2 records**, which I inspected one by one (`01-sql-counterexample-records.png`).

| return | order | order status | order date → return date | refund | payment | paid | order lines net | refund share |
|---|---|---|---|---:|---|---:|---:|---:|
| R00221 | O00221 | **Cancelled** | 2026-08-25 → 2026-08-30 | 117.40 | **Pending** | **0** | 293.50 | 0.40 |
| R00442 | O00442 | **Cancelled** | 2026-02-09 → 2026-02-14 | 282.00 | **Pending** | **0** | 705.00 | 0.40 |

**What the records show:**
- Both orders were **cancelled and never paid** (payment Pending, amount 0).
- Each still has a **return with a refund**. The refund is larger than the money collected (0).
- Both refunds follow the same pattern as every other return: **40 % of the order's line value**, and the return comes **5 days after the order** (all 34 returns with a valid order date follow this). So the two rows are not obviously malformed. They look like normal returns attached to orders that were later cancelled, or cancelled orders that still went through the returns process.

## Revised conclusion
> **Not every return belongs to a paid sale.** 33 of 35 returns are on Completed, Captured orders; **2 are on Cancelled orders with no payment** but still carry a refund (399.40 in total). A return is therefore **not** proof of a sale, and refunds must **not** be subtracted from net revenue blindly. For orders that were never paid, the refund would reduce revenue that was never counted.

**Rule for SILVER/GOLD (proposed, not applied):**
- Flag returns whose order is not Completed, or whose payment is not Captured, as `return_on_unpaid_order`.
- Keep them in the returns KPIs, but exclude their refunds from net revenue until the business confirms what happened.
- This adds a fourth open business question to Ex05: *can a cancelled order be returned and refunded, and was money actually paid out?*

## Limits of the check
- The data has **no cancellation date** and no refund-payment record. I cannot tell whether the order was cancelled before or after the return, or whether the 399.40 was really paid out.
- `refund_share` uses the order-line value after removing exact duplicates. The one Completed order with share −2.00 has the anomalous −1 / 1.5 lines from Ex02, and it is not a refund > payment case: its refund is 0.39 of the amount paid.
- Only 35 returns exist, so a 2-record counterexample is 5.7 % of returns. The conclusion is about the rule (it does not always hold), not about how frequent the problem is.

Screenshots: `01-sql-counterexample-records.png` (query + the 2 returned records, SQL Editor; header with the account email cropped out) · `02-quality-revised-claim.png` (live page). Queries: `verify.sql`.
