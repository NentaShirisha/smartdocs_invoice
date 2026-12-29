import { CheckCircle2, Copy, Files, ShieldAlert, UploadCloud } from 'lucide-react'
import { InvoiceTable } from '../components/InvoiceTable'
import { ButtonLink, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui'
import { useInvoices } from '../hooks/invoiceContext'
import { isDuplicate, needsReview } from '../lib/validation'

export function Dashboard() {
  const { invoices, loading, error, reload } = useInvoices()
  const stats = [
    { label: 'Total invoices', value: invoices.length, icon: Files, color: 'text-slate-600 bg-slate-100' },
    { label: 'Successfully processed', value: invoices.filter((i) => i.status === 'safe').length, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Require human review', value: invoices.filter((i) => !i.reviewed_at && needsReview(i, invoices)).length, icon: ShieldAlert, color: 'text-amber-600 bg-amber-50' },
    { label: 'Duplicate invoices', value: invoices.filter((i) => isDuplicate(i, invoices)).length, icon: Copy, color: 'text-red-600 bg-red-50' },
  ]

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of invoice processing" action={<ButtonLink href="#/upload"><UploadCloud size={16} />Upload invoice</ButtonLink>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-4">
            <span className={`inline-block rounded-lg p-2 ${color}`}><Icon size={20} /></span>
            <p className="mt-3 text-2xl font-semibold text-slate-900 tabular-nums">{loading || error ? '—' : value}</p>
            <p className="text-sm text-slate-500">{label}</p>
          </Card>
        ))}
      </div>
      <Card title="Recent invoice activity">
        {loading ? <Skeleton />
          : error ? <ErrorState message={error} onRetry={reload} />
          : invoices.length === 0 ? <EmptyState title="No invoices yet" message="Upload your first invoice to see activity here." />
          : <InvoiceTable invoices={invoices.slice(0, 5)} />}
      </Card>
    </>
  )
}
