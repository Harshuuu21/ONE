'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Camera } from 'lucide-react';
import { chip, FIELD, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { Sheet } from '@/components/ui/sheet';
import { IS_MOBILE_APP, OneNative } from '@/lib/native';
import { photographReceipt } from '@/lib/native/receipt';
import { todayInput } from '@/lib/utils/date';
import { errorMessage } from '@/services/api';
import { CashService, type CashEntry } from '../services/cash.service';

const CashSheetContext = createContext<{ open: () => void }>({ open: () => undefined });

/** Opens the "Add cash" sheet from anywhere inside the app. */
export const useCashSheet = () => useContext(CashSheetContext);

export function CashSheetProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'closed' | 'form' | 'scan'>('closed');
  const api = useMemo(() => ({ open: () => setMode('form') }), []);

  // The home-screen widget opens the app straight on this sheet
  useEffect(() => {
    if (!IS_MOBILE_APP) return;
    const check = async () => {
      const { action } = await OneNative.takeLaunchAction();
      if (action) setMode(action === 'scan' ? 'scan' : 'form');
    };
    void check();
    const listener = OneNative.addListener('launchAction', check);
    return () => void listener.then((l) => l.remove());
  }, []);

  const close = () => setMode('closed');
  return (
    <CashSheetContext.Provider value={api}>
      {children}
      <Sheet isOpen={mode !== 'closed'} onClose={close} title="Add cash" subtitle="Only for cash. Online payments add themselves.">
        {mode !== 'closed' && <CashForm key={mode} startsWithScan={mode === 'scan'} onDone={close} />}
      </Sheet>
    </CashSheetContext.Provider>
  );
}

function CashForm({ startsWithScan, onDone }: { startsWithScan: boolean; onDone: () => void }) {
  const [type, setType] = useState<CashEntry['type']>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayInput);
  const [source, setSource] = useState<CashEntry['source']>('MANUAL');
  const [key] = useState(() => `cash:${crypto.randomUUID()}`);
  const [busy, setBusy] = useState<'scan' | 'save' | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const scan = async () => {
    setBusy('scan');
    setMessage(null);
    try {
      const receipt = await photographReceipt();
      if (receipt) {
        setSource('RECEIPT');
        if (receipt.amount) setAmount(String(receipt.amount));
        if (receipt.merchant) setTitle(receipt.merchant);
        if (receipt.date) setDate(receipt.date);
        setMessage(
          receipt.amount
            ? { text: 'Read from your receipt. Please check it before saving.', isError: false }
            : { text: 'The total could not be read. Please type it in.', isError: true }
        );
      }
    } catch (error) {
      setMessage({ text: errorMessage(error), isError: true });
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (startsWithScan) void scan();
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy('save');
    setMessage(null);
    try {
      await CashService.add({ title: title.trim(), amount: Number(amount), type, date, source }, key);
      onDone();
    } catch (error) {
      setMessage({ text: errorMessage(error), isError: true });
      setBusy(null);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {IS_MOBILE_APP && (
        <button type="button" onClick={scan} disabled={busy !== null} className={`${SECONDARY_BUTTON} w-full`}>
          <Camera className="size-4" /> {busy === 'scan' ? 'Reading the receipt...' : 'Scan a receipt'}
        </button>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={() => setType('EXPENSE')} className={chip(type === 'EXPENSE')}>
          I paid
        </button>
        <button type="button" onClick={() => setType('INCOME')} className={chip(type === 'INCOME')}>
          I got
        </button>
      </div>

      <label className="block">
        <span className={LABEL}>Amount</span>
        <span className="flex items-center rounded-2xl border border-border bg-background px-4 focus-within:border-primary">
          <span className="text-2xl text-muted-foreground">₹</span>
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            required
            className="w-full bg-transparent px-2 py-3 text-2xl font-semibold tabular-nums outline-none placeholder:text-muted-foreground/50"
          />
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL}>{type === 'EXPENSE' ? 'Paid for or to' : 'From'}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === 'EXPENSE' ? 'Vegetables' : 'Rahul paid me back'}
            maxLength={160}
            required
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className={LABEL}>Date</span>
          <input
            type="date"
            value={date}
            max={todayInput()}
            onChange={(e) => setDate(e.target.value)}
            required
            className={FIELD}
          />
        </label>
      </div>

      {message && (
        <p role="status" className={`text-sm ${message.isError ? 'text-destructive' : 'text-primary'}`}>
          {message.text}
        </p>
      )}
      <button disabled={busy !== null} className={`${PRIMARY_BUTTON} w-full`}>
        {busy === 'save' ? 'Saving...' : 'Save'}
      </button>
    </form>
  );
}
