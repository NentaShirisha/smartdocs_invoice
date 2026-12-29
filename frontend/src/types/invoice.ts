export type InvoiceStatus = 'processing' | 'safe' | 'review'

export interface LineItem {
  id: number
  description: string
  quantity: string
  unit_price: string
  amount: string
}

/** Mirrors the Django `Invoice` model. DRF sends decimals as strings. */
export interface Invoice {
  id: number
  vendor_name: string
  invoice_number: string
  invoice_date: string | null
  due_date: string | null
  subtotal: string | null
  tax_amount: string | null
  total_amount: string | null
  discount_amount?: string | null
  round_off?: string | null
  tax_inclusive?: boolean
  currency: string
  invoice_file: string | null
  status: InvoiceStatus
  review_reasons: string[]
  created_at: string
  /** Not returned by the backend yet. */
  line_items?: LineItem[]
  reviewed_at?: string | null
  corrected_at?: string | null
  can_retry?: boolean
}

export type InvoiceCorrection = Pick<
  Invoice,
  | 'vendor_name' | 'invoice_number' | 'invoice_date' | 'due_date'
  | 'currency' | 'subtotal' | 'tax_amount' | 'total_amount'
  | 'discount_amount' | 'round_off' | 'tax_inclusive'
> & { line_items: Omit<LineItem, 'id'>[] }

export interface InvoiceRecord extends Invoice {
  /** Unique across demo and real records. */
  key: string
  isDemo: boolean
  /** "Reviewed" was stored in this browser only, not on the server. */
  reviewedLocally?: boolean
}
