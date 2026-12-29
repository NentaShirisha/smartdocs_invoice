import { ArrowLeft, Pencil, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EditInvoiceForm } from '../components/EditInvoiceForm'
import { FilePreview } from '../components/FilePreview'
import { ReviewButton } from '../components/ReviewButton'
import { Badge, Card, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge } from '../components/ui'
import { ValidationList } from '../components/ValidationList'
import { useInvoices } from '../hooks/invoiceContext'
import { formatDate, formatMoney } from '../lib/format'
import { missingFields, runChecks } from '../lib/validation'
import { getErrorMessage, invoiceApi } from '../services/api'
import type { Invoice } from '../types/invoice'

export function InvoiceDetails({ recordKey }: { recordKey: string }) {
  const { invoices, loading, error, reload, replaceInvoice } = useInvoices()
  const record = invoices.find((i) => i.key === recordKey)
  const [detail, setDetail] = useState<Invoice | null>(null)
  const realId = record && !record.isDemo ? record.id : null
  const [editing, setEditing] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)

  function applyUpdate(updated: Invoice) {
    setDetail(updated)
    replaceInvoice(updated)
  }

  async function retry(id: number) {
    setRetrying(true)
    setRetryError(null)
    try {
      applyUpdate(await invoiceApi.retry(id))
    } catch (e) {
      setRetryError(getErrorMessage(e))
    } finally {
      setRetrying(false)
    }
  }

  useEffect(() => {
    if (realId === null) return
    let cancelled = false
    // If the detail endpoint is unavailable, the list or upload data is shown.
    invoiceApi.detail(realId).then((d) => !cancelled && setDetail(d)).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [realId])

  const back = <a href="#/invoices" className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"><ArrowLeft size={16} />Back to invoices</a>

  if (!record)
    return (
      <>
        {back}
        <Card>
          {loading ? <Skeleton />
            : error ? <ErrorState message={error} onRetry={reload} />
            : <EmptyState title="Invoice not found" message="It may have been removed, or demo data is hidden." />}
        </Card>
      </>
    )

  const invoice = { ...record, ...detail, reviewed_at: record.reviewed_at ?? detail?.reviewed_at }
  const missing = invoice.status === 'processing' ? [] : missingFields(invoice)
  const money = (value: string | null) => formatMoney(value, invoice.currency)
  const fields = [
    ['Vendor name', invoice.vendor_name],
    ['Invoice number', invoice.invoice_number],
    ['Invoice date', invoice.invoice_date && formatDate(invoice.invoice_date)],
    ['Due date', invoice.due_date && formatDate(invoice.due_date)],
    ['Currency', invoice.currency],
    ['Uploaded', formatDate(invoice.created_at)],
  ] as const

  return (
    <>
      {back}
      <PageHeader
        title={invoice.vendor_name || `Invoice #${invoice.id}`}
        subtitle={invoice.invoice_number ? `Invoice ${invoice.invoice_number}` : 'No invoice number'}
        action={<div className="flex gap-2">{invoice.isDemo && <Badge tone="violet">Demo</Badge>}<StatusBadge invoice={invoice} /></div>}
      />
      {realId !== null && !editing && invoice.status !== 'processing' && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setEditing(true)} disabled={retrying} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60">
            <Pencil size={16} />Edit details
          </button>
          {(invoice.can_retry || retrying) && (
            <button type="button" onClick={() => retry(realId)} disabled={retrying} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60">
              <RotateCw size={16} className={retrying ? 'animate-spin' : ''} />{retrying ? 'Retrying…' : 'Retry AI extraction'}
            </button>
          )}
          {invoice.corrected_at && <span className="text-sm text-slate-500">Edited by a person on {formatDate(invoice.corrected_at)}</span>}
          {retryError && <p role="alert" className="text-sm text-red-600">{retryError}</p>}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {editing ? (
            <EditInvoiceForm
              invoice={invoice}
              onCancel={() => setEditing(false)}
              onSaved={(updated) => { applyUpdate(updated); setEditing(false) }}
            />
          ) : (
          <Card title="Extracted information">
            <dl className="grid grid-cols-2 gap-4 p-5">
              {fields.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="text-sm font-medium break-words">
                    {value || (missing.includes(label) ? <Badge tone="orange">Missing</Badge> : '—')}
                  </dd>
                </div>
              ))}
            </dl>
            <dl className="space-y-2 border-t border-slate-200 p-5 text-sm tabular-nums">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(invoice.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Tax{invoice.tax_inclusive ? ' (included in prices)' : ''}</dt><dd>{money(invoice.tax_amount)}</dd></div>
              {invoice.discount_amount && <div className="flex justify-between"><dt>Discount</dt><dd>{money(invoice.discount_amount)}</dd></div>}
              {invoice.round_off && <div className="flex justify-between"><dt>Round off</dt><dd>{money(invoice.round_off)}</dd></div>}
              <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{money(invoice.total_amount)}</dd></div>
            </dl>
          </Card>
          )}
          <Card title="Validation results">
            <ValidationList checks={runChecks(invoice, invoices)} reasons={invoice.review_reasons} />
            <div className="border-t border-slate-200 p-5">{editing
              ? <p className="text-sm text-slate-500">Save or cancel your edits before reviewing.</p>
              : <ReviewButton invoice={record} />}</div>
          </Card>
        </div>
        <Card title="Original invoice"><FilePreview url={invoice.invoice_file} /></Card>
      </div>
      <Card title="Line items">
        {!invoice.line_items?.length ? <EmptyState title="No line items" message="The backend has not returned line items for this invoice." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Description</th>
                  <th className="px-5 py-3 text-right">Qty</th>
                  <th className="px-5 py-3 text-right">Unit price</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {invoice.line_items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3">{item.description}</td>
                    <td className="px-5 py-3 text-right">{item.quantity}</td>
                    <td className="px-5 py-3 text-right">{money(item.unit_price)}</td>
                    <td className="px-5 py-3 text-right">{money(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
