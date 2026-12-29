import type { InvoiceRecord } from '../types/invoice'

export type CheckResult = 'pass' | 'warning' | 'error' | 'pending'

export interface Check {
  id: 'missing' | 'math' | 'duplicate'
  label: string
  result: CheckResult
  detail: string
}

const cents = (value: string) => Math.round(Number(value) * 100)

const REQUIRED = [
  ['vendor_name', 'Vendor name'],
  ['invoice_number', 'Invoice number'],
  ['invoice_date', 'Invoice date'],
  ['total_amount', 'Total amount'],
] as const

export function missingFields(invoice: InvoiceRecord): string[] {
  return REQUIRED.filter(([field]) => !invoice[field]).map(([, label]) => label)
}

export function findDuplicates(invoice: InvoiceRecord, all: InvoiceRecord[]): InvoiceRecord[] {
  const norm = (v: string) => v.trim().toLowerCase()
  if (!invoice.vendor_name || !invoice.invoice_number) return []
  return all.filter(
    (other) =>
      other.key !== invoice.key &&
      other.isDemo === invoice.isDemo &&
      // Only the later copy is the duplicate; the first one is the original.
      other.id < invoice.id &&
      norm(other.vendor_name) === norm(invoice.vendor_name) &&
      norm(other.invoice_number) === norm(invoice.invoice_number),
  )
}

export function isDuplicate(invoice: InvoiceRecord, all: InvoiceRecord[]): boolean {
  // The server decides for real invoices; the browser check is for demo data.
  if (invoice.isDemo && findDuplicates(invoice, all).length > 0) return true
  return invoice.review_reasons.some((r) => /duplicate/i.test(r))
}

function mathCheck(invoice: InvoiceRecord): Check {
  const base = { id: 'math', label: 'Calculations' } as const
  const { subtotal, tax_amount, total_amount, line_items } = invoice
  const problems: string[] = []
  let compared = false

  // Discounts and tax-inclusive prices are handled by the server, so trust it.
  if (!invoice.isDemo) {
    const mismatches = invoice.review_reasons.filter((r) => r.startsWith('Calculation mismatch'))
    if (mismatches.length) return { ...base, result: 'error', detail: mismatches.join(' ') }
    if (subtotal && tax_amount && total_amount) return { ...base, result: 'pass', detail: 'Amounts add up.' }
    return { ...base, result: 'pending', detail: 'Not enough amounts to compare.' }
  }

  if (subtotal && tax_amount && total_amount) {
    compared = true
    if (cents(subtotal) + cents(tax_amount) !== cents(total_amount))
      problems.push('Subtotal plus tax does not equal the total.')
  }
  if (subtotal && line_items?.length) {
    compared = true
    if (line_items.reduce((sum, i) => sum + cents(i.amount), 0) !== cents(subtotal))
      problems.push('Line items do not add up to the subtotal.')
  }

  if (problems.length) return { ...base, result: 'error', detail: problems.join(' ') }
  if (compared) return { ...base, result: 'pass', detail: 'Amounts add up.' }
  return { ...base, result: 'pending', detail: 'Not enough amounts to compare.' }
}

/** Checks run in the browser to assist the reviewer. They do not replace server validation. */
export function runChecks(invoice: InvoiceRecord, all: InvoiceRecord[]): Check[] {
  if (invoice.status === 'processing') {
    const detail = 'Waiting for data extraction.'
    return [
      { id: 'missing', label: 'Required fields', result: 'pending', detail },
      { id: 'math', label: 'Calculations', result: 'pending', detail },
      { id: 'duplicate', label: 'Duplicate check', result: 'pending', detail },
    ]
  }
  const missing = missingFields(invoice)
  const duplicate = isDuplicate(invoice, all)
  return [
    {
      id: 'missing', label: 'Required fields',
      result: missing.length ? 'warning' : 'pass',
      detail: missing.length ? `Missing: ${missing.join(', ')}.` : 'All required fields are present.',
    },
    mathCheck(invoice),
    {
      id: 'duplicate', label: 'Duplicate check',
      result: duplicate ? 'error' : 'pass',
      detail: duplicate ? 'Another invoice has the same vendor and invoice number.' : 'No duplicate among loaded invoices.',
    },
  ]
}

export function needsReview(invoice: InvoiceRecord, all: InvoiceRecord[]): boolean {
  return invoice.status === 'review' || runChecks(invoice, all).some((c) => c.result === 'error' || c.result === 'warning')
}
