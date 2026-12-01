'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { currency, Transaction } from '@/lib/one-data';
import { SceneHeader } from '@/components/common/scene-header';
import { Search, TrendingUp, RefreshCw, ShieldCheck } from 'lucide-react';
import { SavingsService } from '../services/savings.service';

import {
  TransactionCategoryEditor,
  EditableTransaction,
} from '@/features/spending/components/TransactionCategoryEditor';
import { Edit2 } from 'lucide-react';

export function TransactionsScene() {
  const [txList, setTxList] = useState<Transaction[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [loading, setLoading] = useState(true);
  const [selectedTxForEdit, setSelectedTxForEdit] = useState<EditableTransaction | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await SavingsService.getTransactions();
      setTxList(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
            onClick={loadData}
            disabled={loading}
            className="p-2 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Transactions List */}
      <div className="grid gap-3">
        {filtered.map((tx, i) => (
          <motion.div
            key={tx.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.3 }}
            className="group flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">{tx.merchant}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-muted-foreground">{tx.date}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTxForEdit({
                        id: tx.id,
                        merchant: tx.merchant,
                        amount: tx.amount,
                        date: tx.date,
                        category: tx.category,
                        type: tx.type,
                      })
                    }
                    className="group/badge inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] uppercase tracking-wider text-secondary-foreground hover:bg-primary/20 hover:text-primary transition"
                    title="Click to edit category"
                  >
                    <span>{tx.category}</span>
                    <Edit2 className="h-2.5 w-2.5 opacity-60 group-hover/badge:opacity-100" />
                  </button>
                  {tx.paymentMethod && (
                    <span className="rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] uppercase font-mono tracking-wider text-muted-foreground">
                      {tx.paymentMethod}
                    </span>
                  )}

                </div>
              </div>
              <p className={`font-mono text-base font-semibold tabular-nums ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>
                {tx.type === 'income' ? '+' : '-'}{currency(tx.amount)}
              </p>
            </div>
            {tx.aiInsight && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground">
                <TrendingUp className="size-3.5 shrink-0 mt-0.5 text-primary" />
                <p>{tx.aiInsight}</p>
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
        onSuccess={(updated) => {
          setTxList((prev) =>
            prev.map((t) =>
              t.id === updated.transactionId
                ? { ...t, category: updated.finalCategory }
                : t
            )
          );
        }}
      />
    </div>
  );
}
