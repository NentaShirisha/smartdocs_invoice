import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { demoInvoices } from '../data/demoInvoices'
import { getErrorMessage, invoiceApi, isEndpointMissing } from '../services/api'
import type { Invoice, InvoiceRecord } from '../types/invoice'
import { InvoiceContext, type InvoiceStore } from './invoiceContext'

const UPLOADS_KEY = 'smartdocs.uploads'
const REVIEWS_KEY = 'smartdocs.reviews'

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as T
  } catch {
    return fallback
  }
}

const toRecord = (invoice: Invoice, isDemo: boolean): InvoiceRecord => ({
  ...invoice,
  review_reasons: invoice.review_reasons ?? [],
  key: `${isDemo ? 'demo' : 'inv'}-${invoice.id}`,
  isDemo,
})

export function InvoiceProvider({ children }: { children: ReactNode }) {
  const [serverList, setServerList] = useState<Invoice[] | null>(null)
  const [uploads, setUploads] = useState<Invoice[]>(() => read(UPLOADS_KEY, []))
  const [reviews, setReviews] = useState<Record<string, string>>(() => read(REVIEWS_KEY, {}))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [listUnavailable, setListUnavailable] = useState(false)
  const [showDemo, setShowDemo] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    invoiceApi
      .list()
      .then((list) => {
        if (cancelled) return
        setServerList(list)
        setListUnavailable(false)
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setServerList(null)
        setListUnavailable(isEndpointMissing(e))
        setError(isEndpointMissing(e) ? null : getErrorMessage(e))
      })
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setLoading(true)
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  const invoices = useMemo(() => {
    const real = (serverList ?? uploads).map((i) => toRecord(i, false))
    const demo = listUnavailable && showDemo ? demoInvoices.map((i) => toRecord(i, true)) : []
    return [...real, ...demo]
      .map((i) => (reviews[i.key] && !i.reviewed_at ? { ...i, reviewed_at: reviews[i.key], reviewedLocally: true } : i))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [serverList, uploads, reviews, listUnavailable, showDemo])

  const addUpload = useCallback((invoice: Invoice) => {
    setUploads((current) => {
      const next = [invoice, ...current.filter((i) => i.id !== invoice.id)]
      localStorage.setItem(UPLOADS_KEY, JSON.stringify(next))
      return next
    })
    setServerList((current) => current && [invoice, ...current.filter((i) => i.id !== invoice.id)])
    return toRecord(invoice, false)
  }, [])

  const markReviewed = useCallback(async (invoice: InvoiceRecord) => {
    if (!invoice.isDemo) {
      try {
        const saved = await invoiceApi.markReviewed(invoice.id)
        const reviewed_at = saved.reviewed_at ?? new Date().toISOString()
        const apply = (list: Invoice[]) => list.map((i) => (i.id === invoice.id ? { ...i, reviewed_at } : i))
        setServerList((current) => current && apply(current))
        setUploads(apply)
        return
      } catch (e) {
        if (!isEndpointMissing(e)) throw new Error(getErrorMessage(e))
      }
    }
    setReviews((current) => {
      const next = { ...current, [invoice.key]: new Date().toISOString() }
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const replaceInvoice = useCallback((invoice: Invoice) => {
    const apply = (list: Invoice[]) => list.map((i) => (i.id === invoice.id ? invoice : i))
    setServerList((current) => current && apply(current))
    setUploads((current) => {
      const next = apply(current)
      localStorage.setItem(UPLOADS_KEY, JSON.stringify(next))
      return next
    })
    // An edit or retry makes an earlier browser-only review out of date.
    setReviews((current) => {
      const next = { ...current }
      delete next[`inv-${invoice.id}`]
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(next))
      return next
    })
    // Other invoices' duplicate flags may have changed too.
    setAttempt((n) => n + 1)
  }, [])

  const store: InvoiceStore = {
    invoices, loading, error, listUnavailable, showDemo, setShowDemo, reload, addUpload, markReviewed, replaceInvoice,
  }
  return <InvoiceContext.Provider value={store}>{children}</InvoiceContext.Provider>
}
