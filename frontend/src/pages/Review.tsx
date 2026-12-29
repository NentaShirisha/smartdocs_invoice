import { CheckCircle2 } from 'lucide-react'
import { ReviewButton } from '../components/ReviewButton'
import { Badge, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui'
import { useInvoices } from '../hooks/invoiceContext'
import { formatDate, formatMoney } from '../lib/format'
import { needsReview, runChecks } from '../lib/validation'

const ALERTS = {
  duplicate: { title: 'Duplicate invoice warning', style: 'bg-red-50 text-red-800' },
  math: { title: 'Calculation mismatch', style: 'bg-red-50 text-red-800' },
  missing: { title: 'Missing information', style: 'bg-amber-50 text-amber-800' },
}

export function Review() {
  const { invoices, loading, error, reload } = useInvoices()
  const queue = invoices.filter((i) => !i.reviewed_at && needsReview(i, invoices))

  return (
    <>
      <PageHeader title="Human review" subtitle="Check flagged invoices. Nothing here is ever approved for payment automatically." />
      {loading ? <Card><Skeleton /></Card>
        : error ? <Card><ErrorState message={error} onRetry={reload} /></Card>
        : queue.length === 0 ? <Card><EmptyState icon={CheckCircle2} title="Nothing to review" message="Flagged invoices will appear here." /></Card>
        : queue.map((invoice) => {
          const problems = runChecks(invoice, invoices).filter((c) => c.result === 'error' || c.result === 'warning')
          return (
            <Card key={invoice.key} className="space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <a href={`#/invoices/${invoice.key}`} className="font-semibold text-slate-900 hover:underline">
                    {invoice.vendor_name || `Unidentified vendor (#${invoice.id})`}
                  </a>
                  {invoice.isDemo && <span className="ml-2"><Badge tone="violet">Demo</Badge></span>}
                  <p className="text-sm text-slate-500">
                    {invoice.invoice_number || 'No invoice number'} · {formatDate(invoice.invoice_date)} · {formatMoney(invoice.total_amount, invoice.currency)}
                  </p>
                </div>
                <a href={`#/invoices/${invoice.key}`} className="text-sm font-medium text-violet-700 hover:underline">View details</a>
              </div>
              {problems.map((problem) => (
                <div key={problem.id} className={`rounded-lg p-3 text-sm ${ALERTS[problem.id].style}`}>
                  <p className="font-medium">{ALERTS[problem.id].title}</p>
                  <p>{problem.detail}</p>
                </div>
              ))}
              {invoice.review_reasons.length > 0 && (
                <ul className="list-disc pl-5 text-sm text-slate-600">{invoice.review_reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              )}
              <ReviewButton invoice={invoice} />
            </Card>
          )
        })}
    </>
  )
}
