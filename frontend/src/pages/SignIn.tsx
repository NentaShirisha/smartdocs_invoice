import { useState } from 'react'
import { AuthLayout, Field } from '../components/AuthLayout'
import { useAuth } from '../hooks/authContext'
import { getErrorMessage } from '../services/api'

export function SignIn() {
  const { signIn, notice } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
    } catch (e) {
      setError(getErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle={notice ?? 'Welcome back. Enter your details to continue.'}
      submitLabel="Sign in"
      busy={busy}
      error={error}
      onSubmit={submit}
      footer={<>New to SmartDocs? <a href="#/signup" className="font-medium text-violet-700 hover:underline">Create an account</a></>}
    >
      <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    </AuthLayout>
  )
}
