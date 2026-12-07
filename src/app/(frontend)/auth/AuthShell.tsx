import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChefHat, Leaf, Sparkles } from 'lucide-react'

export default function AuthShell({
  children,
  eyebrow,
  title,
  description,
}: {
  children: ReactNode
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <main className="min-h-screen bg-cream px-4 py-6 text-ink sm:px-8 sm:py-10">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-xl"
            aria-label="DapurMate home"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-forest text-white shadow-sm">
              <ChefHat size={22} strokeWidth={1.8} />
            </span>
            <span>
              <span className="block font-display text-lg font-bold tracking-tight">DapurMate</span>
              <span className="block text-xs text-muted">Your pantry. Your meals.</span>
            </span>
          </Link>
          <Link
            href="/"
            className="rounded-full px-4 py-2 text-sm font-medium text-forest transition hover:bg-sage-light"
          >
            Explore DapurMate
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1fr_0.85fr] lg:gap-20 lg:py-14">
          <section className="mx-auto w-full max-w-xl lg:mx-0">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1.5 text-xs font-semibold text-forest shadow-sm">
              <Sparkles size={14} /> A little less waste. A lot more sedap.
            </div>
            <h1 className="max-w-lg font-editorial text-4xl leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Make your kitchen feel a little easier.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg">
              Keep track of what you have, find something delicious to cook, and make the most of
              every ingredient.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {[
                {
                  icon: <Leaf size={17} />,
                  title: 'Use what you have',
                  text: 'Keep your pantry in view.',
                },
                {
                  icon: <ChefHat size={17} />,
                  title: 'Find your next meal',
                  text: 'Turn ingredients into ideas.',
                },
                {
                  icon: <Sparkles size={17} />,
                  title: 'Celebrate small wins',
                  text: 'Waste less, one meal at a time.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex gap-3 rounded-2xl border border-line/80 bg-white/75 p-4"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-sage-light text-forest">
                    {item.icon}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{item.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted">{item.text}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="mx-auto w-full max-w-md lg:mx-0 lg:ml-auto">
            <div className="rounded-[1.75rem] border border-line bg-white p-6 shadow-[0_24px_80px_-40px_rgba(52,71,57,0.28)] sm:p-9">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-sage">{eyebrow}</p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
              <div className="mt-7">{children}</div>
            </div>
            <p className="mt-5 text-center text-xs leading-5 text-muted">
              Your kitchen notes stay yours. Sign in to pick up where you left off.
            </p>
          </section>
        </div>

        <footer className="border-t border-line/80 pt-5 text-center text-xs text-muted sm:text-left">
          © {new Date().getFullYear()} DapurMate · Made for everyday kitchens
        </footer>
      </div>
    </main>
  )
}
