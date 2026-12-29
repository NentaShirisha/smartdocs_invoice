import { useState } from 'react'
import { AuthLayout, Field } from '../components/AuthLayout'
import { useAuth } from '../hooks/authContext'
import { getErrorMessage } from '../services/api'

export function SignUp() {
  const { signUp } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (password !== confirm) return setError('The passwords do not match.')
    setBusy(true)
    setError(null)
    try {
      await signUp(name.trim(), email, password)
    } catch (e) {
      setError(getErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start processing invoices in a few seconds."
      submitLabel="Create account"
      busy={busy}
      error={error}
      onSubmit={submit}
      footer={<>Already have an account? <a href="#/signin" className="font-medium text-violet-700 hover:underline">Sign in</a></>}
    >
      <Field label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label="Password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
      <Field label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      <p className="text-xs text-slate-500">At least 8 characters, not only numbers, and not a common password.</p>
    </AuthLayout>
  )
}
