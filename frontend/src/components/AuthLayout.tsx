import { CheckCircle2, Eye, EyeOff, Sparkles } from 'lucide-react'
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'

const POINTS = [
  'AI reads your invoices for you',
  'Catches duplicates and calculation mistakes',
  'A person always reviews before payment',
]

interface Props {
  title: string
  subtitle: string
  submitLabel: string
  busy: boolean
  error: string | null
  onSubmit: () => void
  children: ReactNode
  footer: ReactNode
}

export function AuthLayout({ title, subtitle, submitLabel, busy, error, onSubmit, children, footer }: Props) {
  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-12 text-slate-300 lg:flex">
        <Brand className="text-white" />
        <div>
          <p className="text-3xl font-semibold text-white">Invoice processing you can trust</p>
          <ul className="mt-6 space-y-3">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-3"><CheckCircle2 size={20} className="text-violet-400" />{point}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-slate-500">AI invoice processing &amp; validation</p>
      </div>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Brand className="mb-8 text-slate-900 lg:hidden" />
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {children}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60">
              {busy ? 'Please wait…' : submitLabel}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </main>
    </div>
  )
}

function Brand({ className }: { className: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="rounded-lg bg-violet-600 p-1.5 text-white"><Sparkles size={18} /></span>
      <span className="text-lg font-semibold">SmartDocs</span>
    </div>
  )
}

export function Field({ label, type = 'text', ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700">
        {label}
        <span className="relative mt-1 block">
          <input
            {...props}
            required
            type={isPassword && visible ? 'text' : type}
            className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal ${isPassword ? 'pr-10' : ''}`}
          />
          {isPassword && (
            <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'} className="absolute top-2.5 right-3 text-slate-400 hover:text-slate-700">
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          )}
        </span>
      </label>
    </div>
  )
}
