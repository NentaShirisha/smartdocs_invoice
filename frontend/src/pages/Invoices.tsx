import { Search } from 'lucide-react'
import { useState } from 'react'
import { InvoiceTable, type Sort, type SortKey } from '../components/InvoiceTable'
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui'
import { useInvoices } from '../hooks/invoiceContext'
import type { InvoiceRecord } from '../types/invoice'

function compare(a: InvoiceRecord, b: InvoiceRecord, key: SortKey) {
  if (key === 'total_amount') return Number(a.total_amount ?? 0) - Number(b.total_amount ?? 0)
  return (a[key] ?? '').localeCompare(b[key] ?? '')
}

const FIELD = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm'

export function Invoices() {
  const { invoices, loading, error, reload } = useInvoices()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<Sort>({ key: 'invoice_date', ascending: false })

  const term = query.trim().toLowerCase()
  const rows = invoices
    .filter((i) =>
      (!term || `${i.vendor_name} ${i.invoice_number}`.toLowerCase().includes(term)) &&
      (status === 'all' || (status === 'reviewed' ? !!i.reviewed_at : i.status === status)) &&
      (!from || (!!i.invoice_date && i.invoice_date >= from)) &&
      (!to || (!!i.invoice_date && i.invoice_date <= to)))
    .sort((a, b) => compare(a, b, sort.key) * (sort.ascending ? 1 : -1))

  function clear() {
    setQuery(''); setStatus('all'); setFrom(''); setTo('')
  }

  return (
    <>
      <PageHeader title="Invoices" subtitle="Search, filter and open invoices" />
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-52 flex-1">
            <Search size={16} className="absolute top-2.5 left-3 text-slate-400" />
            <input className={`${FIELD} w-full pl-9`} placeholder="Search vendor or invoice number" aria-label="Search invoices" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className={FIELD} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="safe">Validation passed</option>
            <option value="review">Needs review</option>
            <option value="processing">Processing</option>
            <option value="reviewed">Reviewed</option>
          </select>
          <label className="text-xs text-slate-500">From<input type="date" className={`${FIELD} ml-2`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-xs text-slate-500">To<input type="date" className={`${FIELD} ml-2`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button type="button" onClick={clear} className="px-2 py-2 text-sm font-medium text-slate-600 hover:text-slate-900">Clear</button>
        </div>
        {loading ? <Skeleton />
          : error ? <ErrorState message={error} onRetry={reload} />
          : rows.length === 0 ? <EmptyState title="No invoices found" message={invoices.length ? 'No invoice matches these filters.' : 'Upload an invoice to get started.'} />
          : <InvoiceTable invoices={rows} sort={sort} onSort={(key) => setSort((s) => ({ key, ascending: s.key === key ? !s.ascending : true }))} />}
      </Card>
    </>
  )
}
