import { ArrowDown, ArrowUp } from 'lucide-react'
import { formatDate, formatMoney } from '../lib/format'
import type { InvoiceRecord } from '../types/invoice'
import { Badge, StatusBadge } from './ui'

export type SortKey = 'vendor_name' | 'invoice_number' | 'invoice_date' | 'total_amount' | 'status'
export interface Sort { key: SortKey; ascending: boolean }

const COLUMNS: [SortKey, string][] = [
  ['vendor_name', 'Vendor'],
  ['invoice_number', 'Invoice #'],
  ['invoice_date', 'Date'],
  ['total_amount', 'Amount'],
  ['status', 'Status'],
]

interface Props {
  invoices: InvoiceRecord[]
  sort?: Sort
  onSort?: (key: SortKey) => void
}

export function InvoiceTable({ invoices, sort, onSort }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th key={key} className="px-5 py-3 font-semibold" aria-sort={sort?.key === key ? (sort.ascending ? 'ascending' : 'descending') : undefined}>
                {onSort ? (
                  <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-slate-900" onClick={() => onSort(key)}>
                    {label}
                    {sort?.key === key && (sort.ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                  </button>
                ) : label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {invoices.map((invoice) => (
            <tr key={invoice.key} className="hover:bg-slate-50">
              <td className="px-5 py-3">
                <a href={`#/invoices/${invoice.key}`} className="font-medium text-slate-900 hover:underline">
                  {invoice.vendor_name || `Unidentified vendor (#${invoice.id})`}
                </a>
                {invoice.isDemo && <span className="ml-2"><Badge tone="violet">Demo</Badge></span>}
              </td>
              <td className="px-5 py-3 text-slate-600">{invoice.invoice_number || '—'}</td>
              <td className="px-5 py-3 text-slate-600">{formatDate(invoice.invoice_date)}</td>
              <td className="px-5 py-3 tabular-nums">{formatMoney(invoice.total_amount, invoice.currency)}</td>
              <td className="px-5 py-3"><StatusBadge invoice={invoice} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
