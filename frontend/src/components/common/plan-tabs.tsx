'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { label: 'Goals', href: '/goals' },
  { label: 'Trips', href: '/trips' },
]

/** Goals and trips share one tab in the phone menu, so each page links to the other. */
export function PlanTabs() {
  const pathname = usePathname()
  return (
    <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1 lg:hidden">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-10 items-center justify-center rounded-full text-sm font-medium ${
              active ? 'bg-card shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}
