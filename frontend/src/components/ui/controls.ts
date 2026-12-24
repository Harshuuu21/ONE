/** Shared looks for form fields and buttons. Every one is at least 44px tall, so it is easy to tap. */
export const FIELD =
  'w-full rounded-2xl border border-border bg-background px-4 py-3 text-base outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary sm:text-sm';

export const PRIMARY_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50';

export const SECONDARY_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-medium transition-colors hover:border-primary/40 disabled:pointer-events-none disabled:opacity-50';

export const LABEL = 'mb-1.5 block text-sm font-medium';

export const chip = (isSelected: boolean) =>
  `inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${
    isSelected
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-card text-muted-foreground hover:text-foreground'
  }`;

/** A row of chips that scrolls sideways instead of wrapping over several lines on a phone. */
export const CHIP_ROW = '-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0';
