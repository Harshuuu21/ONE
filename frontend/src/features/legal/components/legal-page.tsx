'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

export interface LegalSection {
  title: string
  body: string[]
}

export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: LegalSection[] }) {
  const router = useRouter()
  return (
    <main className="mx-auto max-w-2xl px-5 pb-20 pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
        className="-ml-2 inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back
      </button>
      <h1 className="mt-4 font-serif text-4xl font-medium tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
      {sections.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          {section.body.map((text) => (
            <p key={text} className="mt-2 leading-relaxed text-muted-foreground">
              {text}
            </p>
          ))}
        </section>
      ))}
    </main>
  )
}
