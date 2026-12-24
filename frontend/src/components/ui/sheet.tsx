'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Stays in view below the scrolling content. */
  footer?: ReactNode;
  /** Fills the phone screen, for things people stay in for a while. */
  isTall?: boolean;
  children: ReactNode;
}

/**
 * One dialog for the whole app: it slides up from the bottom on phones and sits in the middle on
 * larger screens. Escape closes it, which is also how the Android back button closes it.
 */
export function Sheet({ isOpen, onClose, title, subtitle, footer, isTall = false, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Only the sheet on top closes
      const open = document.querySelectorAll('[data-sheet]');
      if (open[open.length - 1] === panel.current) close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-6"
          onClick={onClose}
        >
          <motion.div
            ref={panel}
            data-sheet
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            tabIndex={-1}
            initial={{ y: 48, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            onClick={(event) => event.stopPropagation()}
            className={`flex w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl outline-none sm:max-w-xl sm:rounded-3xl ${
              isTall ? 'h-[94dvh] sm:h-[86dvh] sm:max-w-2xl' : 'max-h-[90dvh]'
            }`}
          >
            <div aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-border sm:hidden" />
            <div className="flex items-start gap-4 px-5 pb-3 pt-3 sm:px-6 sm:pt-5">
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-xl font-medium leading-snug">{title}</h2>
                {subtitle && <div className="mt-1 text-sm text-muted-foreground">{subtitle}</div>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-1 sm:px-6">{children}</div>
            {footer && (
              <div className="border-t border-border bg-card px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
