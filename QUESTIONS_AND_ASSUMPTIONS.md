# Questions & Assumptions

I had no contact with the council. Each question below has the assumption I worked with.

| # | Question for the council | What I assumed | Why it matters |
|---|---|---|---|
| 1 | What formats do invoices arrive in, and how many are scans or photos? | PDF, JPG, PNG up to 10 MB | Scans are read less reliably than digital PDFs |
| 2 | Can one file hold several invoices, or one invoice several files? | One invoice per file | Splitting or merging needs extra work |
| 3 | Which fields does your payment system require? | Vendor, number, dates, line items, subtotal, tax, total | Decides what is flagged as missing |
| 4 | How was last month's invoice paid twice: same file, re-sent copy, or a new number? | Same vendor and invoice number | A changed number needs matching on amount and date |
| 5 | Should duplicates be checked against payment history and all clerks? | Only the uploading clerk's invoices (a limit I would change) | A team needs a shared check |
| 6 | Who may approve payment, and is a second person required? | Approval happens outside this tool | Segregation of duties |
| 7 | Which tax rules, discounts, credit notes and currencies occur? | GST-style tax, discounts, round-off, tax-inclusive prices; no credit notes | Wrong rules cause false flags or misses |
| 8 | How much difference in totals is acceptable? | Exact match, with a stated round-off of at most 1 | Too strict creates noise |
| 9 | May invoice content be sent to an external AI service? Where must data stay? | Acceptable for a demo with made-up data only | Data protection law and contracts |
| 10 | How long must invoices and corrections be kept, and what audit trail is needed? | Keep everything; record review and correction times only | Legal retention |
| 11 | Which payment system would this feed, and in what format? | No integration yet | Scope |
| 12 | How should staff sign in? | Email and password; a real rollout would use council single sign-on | Who can see supplier data |
