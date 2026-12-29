import { FileWarning } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage, invoiceApi } from '../services/api'
import { EmptyState, ErrorState, Skeleton } from './ui'

export function FilePreview({ url }: { url: string | null }) {
  const [preview, setPreview] = useState<{ src: string; isPdf: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!url) return
    let src = ''
    let cancelled = false
    invoiceApi
      .file(url)
      .then((blob) => {
        if (cancelled) return
        src = URL.createObjectURL(blob)
        setPreview({ src, isPdf: blob.type === 'application/pdf' })
      })
      .catch((e: unknown) => !cancelled && setError(getErrorMessage(e)))
    return () => {
      cancelled = true
      if (src) URL.revokeObjectURL(src)
    }
  }, [url, attempt])

  if (!url) return <EmptyState icon={FileWarning} title="No preview" message="There is no original file for this record." />
  if (error) return <ErrorState message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1) }} />
  if (!preview) return <Skeleton rows={6} />
  return (
    <div className="p-3">
      {preview.isPdf
        ? <iframe src={preview.src} title="Original invoice" className="h-[600px] w-full rounded-lg border border-slate-200" />
        : <img src={preview.src} alt="Original invoice" className="mx-auto max-h-[600px] rounded-lg border border-slate-200" />}
      <a href={preview.src} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-violet-700 hover:underline">Open in new tab</a>
    </div>
  )
}
