'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useResource } from '@/hooks/useResource';
import { currency } from '@/lib/utils/currency';
import { SceneHeader } from '@/components/common/scene-header';
import { Edit2, Plus, Search, TrendingUp, RefreshCw, ShieldCheck } from 'lucide-react';
import { SavingsService } from '../services/savings.service';

import {
  TransactionCategoryEditor,
  EditableTransaction,
} from '@/features/spending/components/TransactionCategoryEditor';
import { AddTransactionForm } from './AddTransactionForm';
import type { Transaction, TransactionFilter } from '../types';

export function TransactionsScene() {
  const { data, setData, loading, error, reload } = useResource('transactions', SavingsService.getTransactions);
  const txList = data ?? [];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TransactionFilter>('all');
  const [selectedTxForEdit, setSelectedTxForEdit] = useState<EditableTransaction | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const filtered = txList.filter((tx) => {
    const matchesSearch =
      tx.merchant.toLowerCase().includes(search.toLowerCase()) ||
      tx.category.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || tx.type === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div>
      <SceneHeader
        eyebrow="Transactions"
        title="Your money, categorized."
        subtitle="Every transaction is automatically categorized and analyzed for unusual spending patterns."
      />

      {/* Account Aggregator Sync Summary */}
      <div className="mb-6 flex items-center gap-3.5 rounded-2xl border border-border bg-card px-5 py-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="size-4" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Account Aggregator Sync</p>
          <p className="text-xs text-muted-foreground">
            Statements normalized and categorized across your linked institutions.
          </p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-4 flex flex-col sm:flex-row items-center gap-2">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transactions or categories..."
            className="w-full rounded-full border border-border bg-card py-2 pl-9 pr-4 text-sm outline-none transition-colors focus:border-primary"
          />
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          {(['all', 'expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === t
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:bg-secondary'
              }`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={() => reload()}
            disabled={loading}
            aria-label="Refresh transactions"
            className="p-2 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
          >
            <Plus className="size-3.5" /> Add
          </button>
        </div>
      </div>

      {isAdding && <AddTransactionForm onDone={() => setIsAdding(false)} />}
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {txList.length === 0 ? 'No transactions yet. Link a bank in Wallet or add one yourself.' : 'Nothing matches your search.'}
        </p>
      )}

      {/* Transactions List */}
      <div className="grid gap-3">
        {filtered.map((tx, i) => (
          <motion.div
            key={tx.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.03, 0.5), duration: 0.3 }}
            className="group flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">{tx.merchant}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-muted-foreground">{tx.date}</span>
                  {tx.type === 'expense' ? (
                    <button
                      type="button"
                      onClick={() => setSelectedTxForEdit(tx)}
                      className="group/badge inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] uppercase tracking-wider text-secondary-foreground hover:bg-primary/20 hover:text-primary transition"
                      title="Click to edit category"
                    >
                      <span>{tx.category}</span>
                      <Edit2 className="h-2.5 w-2.5 opacity-60 group-hover/badge:opacity-100" />
                    </button>
                  ) : (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] uppercase tracking-wider text-secondary-foreground">
                      {tx.category}
                    </span>
                  )}
                  {tx.paymentMethod && (
                    <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] uppercase font-mono tracking-wider text-muted-foreground">
                      {tx.paymentMethod}
                    </span>
                  )}
                  {tx.isDemo && (
                    <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] text-muted-foreground">Demo</span>
                  )}
                </div>
              </div>
              <p className={`font-mono text-base font-semibold tabular-nums ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>
                {tx.type === 'income' ? '+' : '-'}{currency(tx.amount)}
              </p>
            </div>
            {tx.note && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground">
                <TrendingUp className="size-3.5 shrink-0 mt-0.5 text-primary" />
                <p>{tx.note}</p>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Interactive Category Editor Dialog */}
      <TransactionCategoryEditor
        isOpen={Boolean(selectedTxForEdit)}
        transaction={selectedTxForEdit}
        onClose={() => setSelectedTxForEdit(null)}
        onSuccess={({ transactionId, finalCategory }) =>
          setData(
            txList.map(
              (t): Transaction =>
                t.id === transactionId ? { ...t, category: finalCategory, isManuallyCorrected: true } : t
            )
          )
        }
      />
    </div>
  );
}
