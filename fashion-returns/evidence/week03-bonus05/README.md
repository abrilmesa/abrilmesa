# Week 3 · Bonus 05 · Challenge 1: contextual action design

**Audience:** a merchandising / category manager (not technical) looking at one product × size.
**Where:** Products & sizes → "Evidence selection prepared" (e.g. Cropped Trousers XL).

**Before** (`screenshots/1-before.png`): five buttons in one row with system names ("Open record detail", "Create follow-up task", "Report technical issue"). The selection scope and the rate were not next to the buttons, and nothing said what each button would change or where.

**After** (`screenshots/2-after.png`, deployed): a grouped "Actions for this selection" list.
- A scope line ("Acting on: Cropped Trousers · Size XL · Oct 2025–Sep 2026 · 46.67% (21 / 45)").
- Task-language labels, each with its destination and consequence: Trello creates 1 card; Supabase may change 1 number (logged); GitHub opens 1 issue for developers; Download stays on this device.
- When only a product is selected, the follow-up actions are hidden with a note to choose a size.

Unchanged: the same handlers, dialogs, editable drafts, review step, confirmation, lab phrase and server-side checks. Design change only; no card, issue, email or write was made.
