import { Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { getErrorMessage, invoiceApi } from '../services/api'
import type { Invoice } from '../types/invoice'
import { Card } from './ui'

const HEADER_FIELDS = [
  ['vendor_name', 'Vendor name', 'text'],
  ['invoice_number', 'Invoice number', 'text'],
  ['invoice_date', 'Invoice date', 'date'],
  ['due_date', 'Due date', 'date'],
  ['currency', 'Currency', 'text'],
  ['subtotal', 'Subtotal', 'number'],
  ['tax_amount', 'Tax', 'number'],
  ['discount_amount', 'Discount', 'number'],
  ['round_off', 'Round off', 'number'],
  ['total_amount', 'Total', 'number'],
] as const

const ITEM_FIELDS = [
  ['description', 'Description', 'text'],
  ['quantity', 'Qty', 'number'],
  ['unit_price', 'Unit price', 'number'],
  ['amount', 'Amount', 'number'],
] as const

type Header = Record<(typeof HEADER_FIELDS)[number][0], string>
type Row = Record<(typeof ITEM_FIELDS)[number][0], string> & { key: string }

const INPUT = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'

interface Props {
  invoice: Invoice
  onSaved: (invoice: Invoice) => void
  onCancel: () => void
}

export function EditInvoiceForm({ invoice, onSaved, onCancel }: Props) {
  const [header, setHeader] = useState(
    () => Object.fromEntries(HEADER_FIELDS.map(([name]) => [name, invoice[name] ?? ''])) as Header,
  )
  const [rows, setRows] = useState<Row[]>(() =>
    (invoice.line_items ?? []).map(({ id, ...item }) => ({ ...item, key: String(id) })),
  )
  const [taxInclusive, setTaxInclusive] = useState(invoice.tax_inclusive ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function setCell(key: string, name: keyof Row, value: string) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, [name]: value } : row)))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onSaved(
        await invoiceApi.correct(invoice.id, {
          vendor_name: header.vendor_name,
          invoice_number: header.invoice_number,
          currency: header.currency,
          // Empty inputs are sent as null, so missing values stay missing.
          invoice_date: header.invoice_date || null,
          due_date: header.due_date || null,
          subtotal: header.subtotal || null,
          tax_amount: header.tax_amount || null,
          total_amount: header.total_amount || null,
          discount_amount: header.discount_amount || null,
          round_off: header.round_off || null,
          tax_inclusive: taxInclusive,
          line_items: rows.map(({ description, quantity, unit_price, amount }) => ({ description, quantity, unit_price, amount })),
        }),
      )
    } catch (e) {
      setError(getErrorMessage(e))
      setSaving(false)
    }
  }

  return (
    <Card title="Edit invoice details">
      <form onSubmit={submit} className="space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3">
          {HEADER_FIELDS.map(([name, label, type]) => (
            <label key={name} className="text-xs text-slate-500">
              {label}
              <input
                type={type}
                step={type === 'number' ? '0.01' : undefined}
                className={`${INPUT} mt-1 text-slate-800`}
                value={header[name]}
                onChange={(e) => setHeader({ ...header, [name]: e.target.value })}
              />
            </label>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={taxInclusive} onChange={(e) => setTaxInclusive(e.target.checked)} />
          Prices already include tax
        </label>

        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-semibold text-slate-900">Line items</legend>
          {rows.map((row, index) => (
            <div key={row.key} className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-3">
              {ITEM_FIELDS.map(([name, label, type]) => (
                <label key={name} className={`text-xs text-slate-500 ${name === 'description' ? 'col-span-3' : ''}`}>
                  {label}
                  <input
                    type={type}
                    step={type === 'number' ? '0.01' : undefined}
                    required
                    className={`${INPUT} mt-1 text-slate-800`}
                    value={row[name]}
                    onChange={(e) => setCell(row.key, name, e.target.value)}
                  />
                </label>
              ))}
              <button type="button" onClick={() => setRows(rows.filter((r) => r.key !== row.key))} className="col-span-3 inline-flex items-center gap-1 justify-self-start text-xs font-medium text-red-600 hover:underline">
                <Trash2 size={14} />Remove line {index + 1}
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setRows([...rows, { key: crypto.randomUUID(), description: '', quantity: '', unit_price: '', amount: '' }])} className="inline-flex items-center gap-1 text-sm font-medium text-violet-700 hover:underline">
            <Plus size={16} />Add line item
          </button>
        </fieldset>

        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <p className="text-xs text-slate-500">Saving runs the checks again and clears any earlier review. It does not approve payment.</p>
        <div className="flex gap-2">
          <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" onClick={onCancel} disabled={saving} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">Cancel</button>
        </div>
      </form>
    </Card>
  )
}
