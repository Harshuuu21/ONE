'use client';

import { Check } from 'lucide-react';
import type { DiscoveredAccount } from '../types';

interface AccountDiscoveryListProps {
  accounts: DiscoveredAccount[];
  selectedAccounts: DiscoveredAccount[];
  onToggleAccount: (account: DiscoveredAccount) => void;
}

export function AccountDiscoveryList({ accounts, selectedAccounts, onToggleAccount }: AccountDiscoveryListProps) {
  return (
    <ul className="space-y-2">
      {accounts.map((account) => {
        const isSelected = selectedAccounts.some((a) => a.accountRefNumber === account.accountRefNumber);
        return (
          <li key={account.accountRefNumber}>
            <button
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              onClick={() => onToggleAccount(account)}
              className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors ${
                isSelected ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40'
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{account.bankName}</span>
                <span className="block text-xs text-muted-foreground">
                  {account.accountType.charAt(0) + account.accountType.slice(1).toLowerCase()} {account.accountNumberMasked}
                </span>
              </span>
              <span
                className={`flex size-6 items-center justify-center rounded-lg border ${
                  isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                }`}
              >
                {isSelected && <Check className="size-4" />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
