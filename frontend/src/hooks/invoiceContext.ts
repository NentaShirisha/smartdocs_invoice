import { createContext, useContext } from 'react'
import type { Invoice, InvoiceRecord } from '../types/invoice'

export interface InvoiceStore {
  invoices: InvoiceRecord[]
  loading: boolean
  error: string | null
  /** The list endpoint is unavailable, so demo and browser-stored data are shown. */
  listUnavailable: boolean
  showDemo: boolean
  setShowDemo: (value: boolean) => void
  reload: () => void
  addUpload: (invoice: Invoice) => InvoiceRecord
  markReviewed: (invoice: InvoiceRecord) => Promise<void>
  /** Store the server's latest copy after an edit or retry. */
  replaceInvoice: (invoice: Invoice) => void
}

export const InvoiceContext = createContext<InvoiceStore | null>(null)

export function useInvoices(): InvoiceStore {
  const store = useContext(InvoiceContext)
  if (!store) throw new Error('useInvoices must be used inside InvoiceProvider')
  return store
}
