# Session 1 · Block 01 · Exercise 04 — First visual assessment

Two charts built from the read-only counts and date checks (15 Dec 2026), published on the live quality page:
https://abrilmesa-fashion-returns.vercel.app/quality/#visual

Both are single-series bar charts in one colour, with direct value labels, a unit line, and a hover tooltip on each bar. Data: `verify.sql`.

## 1 · Rows per RAW table (`01-chart-rows-per-table.png`)
Horizontal bars, sorted by size, labelled with table names and counts: order_lines 1,201 · orders 600 · payments 600 · customers 150 · products 60 · regional_targets 36 · returns 35 · stores 20 (2,702 in total). A linear scale is used, and the small tables stay readable because every bar has its own count label.

## 2 · Time coverage: orders per month (`02-chart-orders-per-month.png`)
- **Date field:** `orders.order_date`, the date of the sale.
- **Interpretation:** an ISO calendar date `YYYY-MM-DD` with no time or time zone. A value is accepted only if it matches that pattern and PostgreSQL validates it as a real date (Rule 1 from Ex02). Orders are grouped by calendar month.
- **Coverage:** 575 parsed dates, 2026-01-01 → 2026-09-27. Monthly counts: Jan 58, Feb 74, Mar 56, Apr 66, May 65, Jun 78, Jul 61, Aug 63, Sep 54.
- **Unparseable:** **25 values (`not-a-date`, 4.2 %)** are shown as a separate hatched bar to the right of a divider, not on the timeline. They are not guessed into any month.
- September is hatched and marked "partial: 1–27" because the data stops on 27 Sep.

## Readability check
- Both charts have a title, a unit, and readable labels.
- The month axis is labelled, and so is the date interpretation.
- No dual axis is used.
- The unparseable values are visible, not hidden.

## Observation and conclusion
- **Volume:** order_lines is about twice orders, so about 2 lines per order. Payments matches orders 1:1, which agrees with the key checks in Ex03.
- **Coverage:** every month from January to September has orders (54–78), so there is no empty month.
- **The apparent September dip is not a gap.** The data ends on 27 Sep, and 54 orders in 27 days is 2.0 a day, close to the overall 2.1 a day (575 / 270 days). It is a partial month and does not need further investigation; it only needs labelling.
- **What does need investigation:** the 25 orders with no valid date. They cannot be placed in any month, so monthly totals are understated by 4.2 % until the source is fixed or the business decides how to handle them.

**State of the data:** volumes are consistent between related tables, and time coverage is continuous for Jan–Sep 2026. The open issues are 25 unparseable dates and the duplicates and orphans found in Ex01–Ex03. Nothing has been changed in RAW.
