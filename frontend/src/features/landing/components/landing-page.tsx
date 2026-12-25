'use client'

import Link from 'next/link'
import { Banknote, MessagesSquare, Radio, ShieldCheck, Target, WalletCards, type LucideIcon } from 'lucide-react'
import { OneWordmark } from '@/components/common/one-mark'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls'
import { useAuth } from '@/hooks/useAuth'
import { currency } from '@/lib/utils/currency'

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Radio,
    title: 'Online payments add themselves',
    body: 'UPI, cards, NEFT, cheques, wallets and AutoPay. The Android app reads your payment alerts and keeps the list for you.',
  },
  {
    icon: WalletCards,
    title: 'One number to live by',
    body: 'What you can safely spend today, after bills, loans and the money you promised your goals.',
  },
  {
    icon: Banknote,
    title: 'Cash in a few seconds',
    body: 'Tap an amount on your home screen or take a photo of the receipt. Your ATM cash is counted too.',
  },
  {
    icon: Target,
    title: 'Goals and trips you can afford',
    body: 'Say what you want and when. ONE works out the monthly amount and tells you if it fits.',
  },
  {
    icon: MessagesSquare,
    title: 'Circles',
    body: 'Talk to people with the same interest: first salary, clearing debt, budget travel. No money is ever collected.',
  },
  {
    icon: ShieldCheck,
    title: 'Your messages stay on your phone',
    body: 'Alerts are read on the phone itself. ONE gets only the amount, the shop, the time and how you paid.',
  },
]

/** A made-up day, to show the app before signing up. */
const EXAMPLE = [
  { name: 'Chai Point', note: 'Food · UPI', amount: 40 },
  { name: 'Metro card', note: 'Transport · Debit card', amount: 200 },
  { name: 'Vegetables', note: 'Groceries · Cash', amount: 120 },
]

export function LandingPage() {
  const { user } = useAuth()
  const start = user ? '/dashboard' : '/login'
  return (
    <main>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <OneWordmark />
        <Link href={start} className={SECONDARY_BUTTON}>
          {user ? 'Open ONE' : 'Log in'}
        </Link>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-20">
        <div>
          <h1 className="font-serif text-[2.75rem] font-medium leading-[1.05] tracking-tight text-balance sm:text-6xl">
            Know what you can safely spend today.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
            ONE keeps track of almost all your spending automatically, and shows what is really left. You only add cash.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={start} className={`${PRIMARY_BUTTON} min-h-12 px-7 text-base`}>
              {user ? 'Open ONE' : 'Get started'}
            </Link>
            <a href="#features" className={`${SECONDARY_BUTTON} min-h-12 px-7 text-base`}>
              See what it does
            </a>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">Made for India. For people aged 18 and over.</p>
        </div>

        <figure className="mx-auto w-full max-w-sm">
          <div className="space-y-3 rounded-[2rem] border border-border bg-card p-4 shadow-xl shadow-primary/5">
            <div className="rounded-3xl bg-primary p-6 text-primary-foreground">
              <p className="text-sm opacity-80">Safe to spend</p>
              <p className="mt-1 font-serif text-5xl font-medium tabular-nums">{currency(4320)}</p>
              <p className="mt-3 text-sm opacity-85">After rent, two bills and your phone goal.</p>
            </div>
            <ul className="divide-y divide-border">
              {EXAMPLE.map((row) => (
                <li key={row.name} className="flex items-center justify-between px-2 py-3">
                  <span>
                    <span className="block text-[15px] font-medium">{row.name}</span>
                    <span className="block text-xs text-muted-foreground">{row.note}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{currency(row.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
          <figcaption className="mt-3 text-center text-xs text-muted-foreground">An example, not real figures</figcaption>
        </figure>
      </section>

      <section id="features" className="scroll-mt-6 border-t border-border bg-card/50">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="max-w-xl font-serif text-3xl font-medium tracking-tight sm:text-4xl">
            Less typing. Fewer surprises at the end of the month.
          </h2>
          <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon className="size-6 text-primary" />
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-8 text-sm text-muted-foreground">
          <span className="mr-auto">© {new Date().getFullYear()} ONE</span>
          <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-foreground">
            Terms
          </Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-foreground">
            Privacy
          </Link>
          <Link href="/delete-account" className="inline-flex min-h-11 items-center hover:text-foreground">
            Delete account
          </Link>
        </div>
      </footer>
    </main>
  )
}
