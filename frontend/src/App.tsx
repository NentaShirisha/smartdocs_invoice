import { useEffect } from 'react'
import { Layout } from './components/Layout'
import { useAuth } from './hooks/authContext'
import { AuthProvider } from './hooks/AuthProvider'
import { InvoiceProvider } from './hooks/InvoiceProvider'
import { useHashRoute } from './hooks/useHashRoute'
import { Dashboard } from './pages/Dashboard'
import { InvoiceDetails } from './pages/InvoiceDetails'
import { Invoices } from './pages/Invoices'
import { Review } from './pages/Review'
import { SignIn } from './pages/SignIn'
import { SignUp } from './pages/SignUp'
import { Upload } from './pages/Upload'

export default function App() {
  return (
    <AuthProvider>
      <Pages />
    </AuthProvider>
  )
}

function Pages() {
  const { user } = useAuth()
  const [page = 'dashboard', param] = useHashRoute()
  const onAuthPage = page === 'signin' || page === 'signup'

  // Once signed in, leave the sign-in pages. Other links keep their address.
  useEffect(() => {
    if (user && onAuthPage) window.location.replace('#/dashboard')
  }, [user, onAuthPage])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page, param])

  if (!user) return page === 'signup' ? <SignUp /> : <SignIn />

  return (
    <InvoiceProvider key={user.id}>
      <Layout page={page}>
        {page === 'upload' ? <Upload />
          : page === 'invoices' ? (param ? <InvoiceDetails key={param} recordKey={param} /> : <Invoices />)
          : page === 'review' ? <Review />
          : <Dashboard />}
      </Layout>
    </InvoiceProvider>
  )
}
