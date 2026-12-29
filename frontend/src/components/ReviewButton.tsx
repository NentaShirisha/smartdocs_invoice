import { UserCheck } from 'lucide-react'
import { useState } from 'react'
import { useInvoices } from '../hooks/invoiceContext'
import { formatDate } from '../lib/format'
import type { InvoiceRecord } from '../types/invoice'

export function ReviewButton({ invoice }: { invoice: InvoiceRecord }) {
  const { markReviewed } = useInvoices()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (invoice.reviewed_at)
    return (
      <p className="text-sm text-slate-600">
        Reviewed on {formatDate(invoice.reviewed_at)}. Not approved for payment.
        {invoice.reviewedLocally && ' Saved in this browser only.'}
      </p>
    )

  async function onClick() {
    setSaving(true)
    setError(null)
    try {
      await markReviewed(invoice)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the review.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <button type="button" onClick={onClick} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60">
        <UserCheck size={16} />{saving ? 'Saving…' : 'Mark as reviewed'}
      </button>
      <p className="mt-1 text-xs text-slate-500">Records that you checked it. It does not approve payment.</p>
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}
