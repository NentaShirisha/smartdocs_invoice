import type { Invoice, LineItem } from '../types/invoice'

// Sample records for UI preview only. All vendors and amounts are fictional.
const item = (id: number, description: string, quantity: string, unit_price: string, amount: string): LineItem =>
  ({ id, description, quantity, unit_price, amount })

const base = { currency: 'INR', invoice_file: null, review_reasons: [], reviewed_at: null }

export const demoInvoices: Invoice[] = [
  {
    ...base, id: 1, vendor_name: 'Acme Office Supplies', invoice_number: 'AOS-1042',
    invoice_date: '2026-12-02', due_date: '2027-01-01',
    subtotal: '12000.00', tax_amount: '2160.00', total_amount: '14160.00',
    status: 'safe', created_at: '2026-12-03T09:15:00Z',
    line_items: [item(1, 'A4 paper (box)', '20', '350.00', '7000.00'), item(2, 'Toner cartridge', '2', '2500.00', '5000.00')],
  },
  {
    ...base, id: 2, vendor_name: 'Northwind Logistics', invoice_number: 'NW-7781',
    invoice_date: '2026-12-10', due_date: '2026-12-25',
    subtotal: '40000.00', tax_amount: '7200.00', total_amount: '48200.00',
    status: 'review', created_at: '2026-12-11T11:40:00Z',
    review_reasons: ['Total does not match subtotal plus tax.'],
    line_items: [item(1, 'Freight charges', '1', '40000.00', '40000.00')],
  },
  {
    ...base, id: 3, vendor_name: 'Acme Office Supplies', invoice_number: 'AOS-1042',
    invoice_date: '2026-12-02', due_date: '2027-01-01',
    subtotal: '12000.00', tax_amount: '2160.00', total_amount: '14160.00',
    status: 'review', created_at: '2026-12-15T08:05:00Z',
    review_reasons: ['Possible duplicate of an earlier invoice.'],
  },
  {
    ...base, id: 4, vendor_name: 'Bluepeak Cloud Services', invoice_number: '',
    invoice_date: '2026-12-18', due_date: null,
    subtotal: '8500.00', tax_amount: '1530.00', total_amount: '10030.00',
    status: 'review', created_at: '2026-12-19T14:30:00Z',
    review_reasons: ['Invoice number could not be found.'],
  },
  {
    ...base, id: 5, vendor_name: 'Greenfield Catering', invoice_number: 'GC-220',
    invoice_date: '2026-12-22', due_date: '2027-01-06',
    subtotal: '6000.00', tax_amount: '300.00', total_amount: '6300.00',
    status: 'safe', created_at: '2026-12-23T10:00:00Z',
    line_items: [item(1, 'Team lunch', '30', '200.00', '6000.00')],
  },
]
