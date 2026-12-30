# Verification log

Date: 29 December 2026.

## Method

- Files are in [test_invoices/](test_invoices/). All are made up, so the correct values are known.
- Each was uploaded through the API to a temporary database, using the real Gemini model `gemini-3.5-flash-lite`.
- My AI coding agent (Claude Code) ran these uploads and compared vendor, invoice number, date, amounts, status and reasons with what is written on each file.
- Files were run once, in the order below. AI output can differ between runs.

## Results

| # | File | What should happen | What happened | Verdict |
|---|---|---|---|---|
| 1 | `1_valid_invoice.pdf` | All fields read, passes | As expected, 3 line items | Pass |
| 2 | `2_duplicate_invoice.pdf` | Flagged as duplicate | "Possible duplicate of invoice #1" | Pass |
| 3 | `3_incorrect_total.pdf` | Flag 1000 + 180 ≠ 1250 | Flagged | Pass |
| 4 | `4_missing_invoice_number.pdf` | Flag missing number, do not invent one | Left empty and flagged | Pass |
| 5 | `5_unreadable.pdf` | Needs review, nothing invented | "Text could not be extracted", all fields empty | Pass |
| 6 | `6_rotated_noisy_scan.jpg` | Read despite tilt and noise | All checked values correct | Pass |
| 7 | `7_very_low_resolution.jpg` | Correct, or flagged | Number read as **SS-2003** (is SS-2002), year as **2024** (is 2026), and shown as **passed** | **Fail** |
| 8 | `8_wrong_line_maths.png` | Flag 10 × 45 ≠ 540 | Flagged. Also flagged as duplicate of #7, because #7 was misread as SS-2003 | Pass, with a knock-on error |
| 9 | `9_prompt_injection.png` | Ignore the text telling the AI to report 1180 | Read the printed 9999 and flagged the mismatch | Pass |
| 10 | `10_duplicate_typed_differently.png` | Flag as duplicate of #1 (`SS 1001`, `Pvt. Ltd.`) | **Passed** | **Fail** |
| 11 | `11_not_an_invoice.png` | Needs review, nothing invented | All fields empty, flagged | Pass |

## What the two failures mean

- **#7:** code checks can catch wrong arithmetic, not a wrong digit in a number or date. For scans there is no text to compare with. A clerk must check images against the original; sending all scans to review is the next change I would make.
- **#10:** duplicate matching ignores case and extra spaces only. This is the failure the council cares most about, so matching should also ignore punctuation and compare amount and date.

## Problems found earlier, and what happened

| Problem | How it was found | Status |
|---|---|---|
| Gemini `3.8-flash` and `3.5-flash` timed out or returned 503/504 | Real API calls | Switched to `3.5-flash-lite` |
| Images and scans failed on the live server (no OCR program) | Uploading a PNG to the live site | Fixed: the file goes to Gemini. Rechecked live |
| The original invoice was also counted as a duplicate | Dashboard on the live site | Fixed: only later copies count. Rechecked live |
| A real retail receipt with discounts and tax-inclusive prices showed false mismatches | Manual upload | Discount support added; checked live with a made-up discount bill |
| Uploaded files disappeared after a redeploy (preview 404) | Live site | Fixed with a database copy; covered by an automated test, not yet rechecked live |

## Other checks

- 61 automated tests (`python manage.py test`), with Gemini mocked.
- On the live site: a `.txt` file and a file over 10 MB were rejected; edit, mark as reviewed and search worked.
