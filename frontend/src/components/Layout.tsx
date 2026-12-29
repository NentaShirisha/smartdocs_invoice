import { FileText, LayoutDashboard, LogOut, Menu, ShieldAlert, Sparkles, UploadCloud, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../hooks/authContext'
import { useInvoices } from '../hooks/invoiceContext'
import { needsReview } from '../lib/validation'

const NAV = [
  { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { page: 'upload', label: 'Upload', icon: UploadCloud },
  { page: 'invoices', label: 'Invoices', icon: FileText },
  { page: 'review', label: 'Human Review', icon: ShieldAlert },
]

export function Layout({ page, children }: { page: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { user, signOut } = useAuth()
  const { invoices, listUnavailable, showDemo, setShowDemo } = useInvoices()
  const pending = invoices.filter((i) => !i.reviewed_at && needsReview(i, invoices)).length

  return (
    <div className="min-h-screen lg:pl-60">
      <header className="sticky top-0 z-20 flex items-center justify-between bg-slate-900 px-4 py-3 text-white lg:hidden">
        <span className="font-semibold">SmartDocs</span>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
      </header>

      {open && <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-slate-900 text-slate-300 lg:visible lg:translate-x-0 ${open ? '' : 'invisible -translate-x-full'}`}>
        <div className="flex items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2 text-white">
            <span className="rounded-lg bg-violet-600 p-1.5"><Sparkles size={18} /></span>
            <span className="text-lg font-semibold">SmartDocs</span>
          </div>
          <button type="button" className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map(({ page: target, label, icon: Icon }) => (
            <a
              key={target}
              href={`#/${target}`}
              onClick={() => setOpen(false)}
              aria-current={page === target ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${page === target ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/60 hover:text-white'}`}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {target === 'review' && pending > 0 && (
                <span className="rounded-full bg-amber-500 px-2 text-xs font-semibold text-slate-900">{pending}</span>
              )}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-slate-800 px-4 py-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-semibold text-white uppercase">
            {(user?.name || user?.email || '?').charAt(0)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">{user?.name}</span>
            <span className="block truncate text-xs text-slate-400">{user?.email}</span>
          </span>
          <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 hover:bg-slate-800 hover:text-white">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
        {listUnavailable && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
            <p>
              <strong>Invoice list API not available yet.</strong> Showing uploads saved in this browser
              {showDemo ? ' plus sample records tagged “Demo”. Counts include them.' : '.'}
            </p>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" className="accent-violet-600" checked={showDemo} onChange={(e) => setShowDemo(e.target.checked)} />
              Show demo data
            </label>
          </div>
        )}
        {children}
      </main>
    </div>
  )
}
