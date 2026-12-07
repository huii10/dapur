'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { signUp } from '@/lib/auth/client'
import AuthShell from '../AuthShell'

export default function RegisterPage() {
  const router = useRouter()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setError('')
    setSuccess('')

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Please enter your name.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const data = await signUp(email, password, trimmedName)

      if (data.session) {
        router.replace('/')
        router.refresh()
      } else {
        setSuccess('Registration successful! Please check your email to confirm your account.')
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create your account. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Get started"
      title="Make room for good meals."
      description="Create an account to keep your pantry and meal ideas close at hand."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className="mb-2 block text-sm font-semibold text-ink">
            Your name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Aina"
            autoComplete="name"
            maxLength={80}
            required
            className="w-full rounded-xl border border-line bg-cream/50 px-4 py-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-forest focus:bg-white focus:ring-4 focus:ring-sage-light"
          />
          <p className="mt-1.5 text-xs text-muted">We’ll use this to personalize your kitchen.</p>
        </div>

        {/* Email */}
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-ink">
            Email address
          </label>

          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            className="w-full rounded-xl border border-line bg-cream/50 px-4 py-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-forest focus:bg-white focus:ring-4 focus:ring-sage-light"
          />
        </div>

        {/* Password */}
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold text-ink">
            Password
          </label>

          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            autoComplete="new-password"
            minLength={6}
            required
            className="w-full rounded-xl border border-line bg-cream/50 px-4 py-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-forest focus:bg-white focus:ring-4 focus:ring-sage-light"
          />
        </div>

        {/* Confirm Password */}
        <div>
          <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold text-ink">
            Confirm password
          </label>

          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            required
            className="w-full rounded-xl border border-line bg-cream/50 px-4 py-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-forest focus:bg-white focus:ring-4 focus:ring-sage-light"
          />
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Success */}
        {success && (
          <div
            role="status"
            className="rounded-xl border border-sage-light bg-sage-light px-4 py-3 text-sm text-forest"
          >
            {success}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !!success}
          className="flex w-full items-center justify-center rounded-xl bg-forest px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-ink focus:outline-none focus:ring-2 focus:ring-sage focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <div className="mt-7 border-t border-line pt-6 text-center">
        <p className="text-sm text-muted">
          Already have an account?{' '}
          <Link
            href="/auth/login"
            className="font-semibold text-forest underline decoration-sage/50 underline-offset-4 hover:text-ink"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
