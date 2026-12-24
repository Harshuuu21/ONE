'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { useTheme, Theme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';

interface ThemeSegmentedControlProps {
  className?: string;
}

const THEME_OPTIONS: Array<{
  id: Theme;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'light',
    label: 'Light',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Dark',
    icon: Moon,
  },
  {
    id: 'system',
    label: 'Automatic',
    icon: Laptop,
  },
];

/**
 * Full interactive 3-way selector (Light / Dark / System) for Settings pages and modals.
 */
export function ThemeSegmentedControl({ className }: ThemeSegmentedControlProps) {
  const { theme, setTheme } = useTheme();

  return (
    <div className={cn('space-y-2', className)}>
      <div
        className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-secondary/50 p-1.5"
        role="radiogroup"
        aria-label="Theme mode options"
      >
        {THEME_OPTIONS.map((opt) => {
          const isSelected = theme === opt.id;
          const Icon = opt.icon;

          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setTheme(opt.id)}
              className={cn(
                'relative flex items-center justify-center gap-2 rounded-xl min-h-11 px-3 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                isSelected
                  ? 'text-foreground font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isSelected && (
                <motion.div
                  layoutId="active-theme-pill"
                  className="absolute inset-0 rounded-xl bg-card border border-border/80 shadow-sm"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5 truncate">
                <Icon
                  className={cn(
                    'size-3.5 shrink-0',
                    isSelected ? 'text-primary' : 'text-muted-foreground'
                  )}
                />
                <span>{opt.label}</span>
              </span>
            </button>
          );
        })}
      </div>

    </div>
  );
}
