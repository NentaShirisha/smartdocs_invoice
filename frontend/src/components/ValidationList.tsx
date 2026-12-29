import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react'
import type { Check } from '../lib/validation'

const STYLES = {
  pass: [CheckCircle2, 'text-emerald-600'],
  warning: [AlertTriangle, 'text-amber-600'],
  error: [XCircle, 'text-red-600'],
  pending: [Clock, 'text-slate-400'],
} as const

export function ValidationList({ checks, reasons }: { checks: Check[]; reasons: string[] }) {
  return (
    <div className="space-y-4 p-5">
      <ul className="space-y-3">
        {checks.map((check) => {
          const [Icon, color] = STYLES[check.result]
          return (
            <li key={check.id} className="flex gap-3">
              <Icon size={18} className={`mt-0.5 shrink-0 ${color}`} aria-label={check.result} />
              <div>
                <p className="text-sm font-medium text-slate-900">{check.label}</p>
                <p className="text-sm text-slate-500">{check.detail}</p>
              </div>
            </li>
          )
        })}
      </ul>
      {reasons.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <p className="font-medium">Review reasons on record</p>
          <ul className="list-disc pl-5">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}
      <p className="text-xs text-slate-400">These checks run in your browser to assist review. Passing them does not approve payment.</p>
    </div>
  )
}
