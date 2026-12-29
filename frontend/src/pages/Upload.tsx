import { AlertCircle, CheckCircle2, FileText, Loader2, Sparkles, UploadCloud } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import { ButtonLink, Card, PageHeader } from '../components/ui'
import { useInvoices } from '../hooks/invoiceContext'
import { getErrorMessage, invoiceApi } from '../services/api'
import type { InvoiceRecord } from '../types/invoice'

const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['application/pdf', 'image/jpeg', 'image/png']

type State =
  | { step: 'idle' }
  | { step: 'uploading'; progress: number }
  | { step: 'done'; record: InvoiceRecord }
  | { step: 'error'; message: string }

function validate(file: File): string | null {
  if (!TYPES.includes(file.type)) return 'Only PDF, JPG and PNG files are supported.'
  if (file.size > MAX_BYTES) return `This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The maximum is 10 MB.`
  if (file.size === 0) return 'This file is empty.'
  return null
}

export function Upload() {
  const { addUpload } = useInvoices()
  const [file, setFile] = useState<File | null>(null)
  const [state, setState] = useState<State>({ step: 'idle' })
  const [dragging, setDragging] = useState(false)
  const busy = state.step === 'uploading'

  function choose(next: File | undefined) {
    if (!next || busy) return
    const problem = validate(next)
    setFile(problem ? null : next)
    setState(problem ? { step: 'error', message: problem } : { step: 'idle' })
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    choose(event.dataTransfer.files[0])
  }

  async function upload() {
    if (!file) return
    setState({ step: 'uploading', progress: 0 })
    try {
      const invoice = await invoiceApi.upload(file, (progress) => setState({ step: 'uploading', progress }))
      setState({ step: 'done', record: addUpload(invoice) })
      setFile(null)
    } catch (error) {
      setState({ step: 'error', message: getErrorMessage(error) })
    }
  }

  return (
    <>
      <PageHeader title="Upload invoice" subtitle="PDF, JPG or PNG, up to 10 MB" />
      <Card className="space-y-4 p-5">
        <label
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-12 text-center focus-within:border-violet-500 ${dragging ? 'border-violet-500 bg-violet-50' : 'border-slate-300 hover:border-slate-400'}`}
        >
          <UploadCloud size={36} className="text-violet-600" />
          <span className="font-medium text-slate-900">Drag and drop your invoice here</span>
          <span className="text-sm text-slate-500">or click to browse</span>
          <input
            type="file"
            className="sr-only"
            accept=".pdf,.jpg,.jpeg,.png"
            disabled={busy}
            onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }}
          />
        </label>

        {file && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-3">
            <FileText size={20} className="text-slate-500" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
            <button type="button" onClick={upload} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60">
              <Sparkles size={16} />{busy ? 'Working…' : 'Upload and process'}
            </button>
          </div>
        )}

        {state.step === 'uploading' && (
          <div role="status">
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-violet-600" style={{ width: `${state.progress}%` }} />
            </div>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
              <Loader2 size={14} className="animate-spin" />
              {state.progress < 100 ? `Uploading… ${state.progress}%` : 'Processing on the server…'}
            </p>
          </div>
        )}

        {state.step === 'error' && (
          <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={18} className="shrink-0" />{state.message}
          </p>
        )}

        {state.step === 'done' && (
          <div role="status" className="space-y-3 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="flex items-center gap-2 font-medium"><CheckCircle2 size={18} />Invoice uploaded successfully.</p>
            <p>
              {state.record.status === 'review' ? 'The server flagged it for human review.'
                : state.record.status === 'processing' ? 'It is marked as processing. Extracted fields will appear once the backend provides them.'
                : 'Validation passed.'}
            </p>
            <ButtonLink href={`#/invoices/${state.record.key}`}>View invoice</ButtonLink>
          </div>
        )}
      </Card>
    </>
  )
}
