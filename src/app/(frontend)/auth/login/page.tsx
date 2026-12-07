
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { quickSignIn, signIn } from '@/lib/auth/client'

export default function LoginPage() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [loading2, setLoading2] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setLoading(true)
    setError('')

    try {
      await signIn(email, password)

      router.replace('/')
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to login. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit2(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault()

    setLoading2(true)
    setError('')

    try {
      await quickSignIn()

      router.replace('/')
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to quick login. Please try again.'
      )
    } finally {
      setLoading2(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-12">
      <div className="w-full max-w-md">

        {/* Branding */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-700 text-2xl font-bold text-white shadow-lg shadow-green-700/20">
            D
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-stone-900">
            Dapur
          </h1>

          <p className="mt-2 text-sm text-stone-500">
            Your kitchen, smarter and simpler.
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">

          <div className="mb-7">
            <h2 className="text-2xl font-semibold text-stone-900">
              Welcome back
            </h2>

            <p className="mt-2 text-sm text-stone-500">
              Sign in to manage your pantry and discover meals.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-stone-700"
              >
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
                className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
              />
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-stone-700"
                >
                  Password
                </label>
              </div>

              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
              />
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center rounded-xl bg-green-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>

          </form>

          {/* Quick Sign In */}
          <button
            type="submit"
            disabled={loading2}
            onClick={async (e) => {await handleSubmit2(e)}}
            className="flex w-full mt-2 items-center justify-center rounded-xl bg-blue-200 px-4 py-3 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading2 ? 'Signing in...' : 'Quick Sign In'}
          </button>

          {/* Register Link */}
          <div className="mt-7 border-t border-stone-100 pt-6 text-center">
            <p className="text-sm text-stone-500">
              Don't have an account?{' '}
              <Link
                href="/auth/register"
                className="font-semibold text-green-700 hover:text-green-800"
              >
                Create account
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-stone-400">
          © {new Date().getFullYear()} Dapur. Made for your kitchen.
        </p>

      </div>
    </main>
  )
}
