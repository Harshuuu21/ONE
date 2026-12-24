import type { ReactNode } from 'react'

export function SceneHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  /** A button shown beside the title. */
  action?: ReactNode
}) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-serif text-[1.75rem] font-medium leading-tight tracking-tight text-balance md:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex shrink-0 gap-2">{action}</div>}
    </div>
  )
}
