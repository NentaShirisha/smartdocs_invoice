import { useEffect } from 'react'
import { Layout } from './components/Layout'
import { InvoiceProvider } from './hooks/InvoiceProvider'
import { useHashRoute } from './hooks/useHashRoute'
import { Dashboard } from './pages/Dashboard'
import { InvoiceDetails } from './pages/InvoiceDetails'
import { Invoices } from './pages/Invoices'
import { Review } from './pages/Review'
import { Upload } from './pages/Upload'

export default function App() {
  const [page = 'dashboard', param] = useHashRoute()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page, param])

  return (
    <InvoiceProvider>
      <Layout page={page}>
        {page === 'upload' ? <Upload />
          : page === 'invoices' ? (param ? <InvoiceDetails key={param} recordKey={param} /> : <Invoices />)
          : page === 'review' ? <Review />
          : <Dashboard />}
      </Layout>
    </InvoiceProvider>
  )
}
