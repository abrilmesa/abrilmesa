# Fashion Returns · Return record guide

Guide version: v2 (8 Dec 2026)
Scope: one return record from the synthetic Fashion Returns data (fictional brand).

A field counts as missing when it is empty, null, or the reason code is UNK ("Not reported").

## R1 · Complete return record
A return record is complete when it has all of these fields, in this order:
1. return_id
2. sale_line_id
3. return_date
4. returned_units (greater than 0)
5. refund_usd
6. reason_code (a reported reason; UNK does not count)

Supporting detail for R1: list the R1 fields with their values.

## R2 · First missing field
If R1 is not met, report the first field from the R1 list (in the order above) that is missing.
If R1 is met, R2 does not apply.
Supporting detail for R2: the missing field and the value found in the record.
