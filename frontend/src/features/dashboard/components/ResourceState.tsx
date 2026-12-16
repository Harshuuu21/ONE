import type { DataSource } from '../types'

/** What to show while a screen has no data yet. */
export function ResourceState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <div className="h-40 animate-pulse rounded-3xl border border-border bg-card" />
  return (
    <div className="rounded-3xl border border-border bg-card p-6 text-sm">
      <p className="text-destructive">{error}</p>
      <button onClick={onRetry} className="mt-3 font-medium text-primary hover:underline">
        Try again
      </button>
    </div>
  )
}

export function DemoNote({ source }: { source: DataSource }) {
  if (source !== 'DEMO' && source !== 'MIXED') return null
  return <p className="mb-4 text-xs text-muted-foreground">Includes demo data. You can remove it under Settings, Demo Data.</p>
}
