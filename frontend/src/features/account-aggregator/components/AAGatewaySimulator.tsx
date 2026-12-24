'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, Building2, Check, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { BankAccountsApi } from '@/features/bank-accounts/services/bankAccountsApi';
import { DiscoveredAccount } from '@/features/bank-accounts/types';
import { CONSENT_TERMS } from '@/features/consent/constants';
import { ConsentApi } from '@/features/consent/services/consentApi';
import { errorMessage } from '@/services/api';

type Step = 'ACCOUNTS' | 'CONSENT' | 'COMPLETED';

const PRIMARY =
  'rounded-2xl bg-primary text-primary-foreground font-semibold py-3 text-sm hover:opacity-90 transition-all disabled:opacity-50';

/**
 * Stand-in for a licensed aggregator's own website while ONE runs in sandbox mode.
 * It never asks for a PIN or bank OTP: a real aggregator collects those on its own pages.
 */
export function AAGatewaySimulator() {
  const router = useRouter();
  const params = useSearchParams();
  const providerId = params.get('providerId') || 'SAHAMATI_MOCK';
  const correlationId = params.get('correlationId') || undefined;
  const consentHandle = params.get('handle');

  const [step, setStep] = useState<Step>(consentHandle ? 'CONSENT' : 'ACCOUNTS');
  const [accounts, setAccounts] = useState<DiscoveredAccount[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(!consentHandle);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (consentHandle) return;
    run(async () => {
      const found = (await BankAccountsApi.discoverAccounts(providerId, correlationId)).filter((a) => !a.isAlreadyLinked);
      setAccounts(found);
      setSelected(found.map((a) => a.accountRefNumber));
    });
  }, [consentHandle, providerId, correlationId]);

  const toggle = (ref: string) =>
    setSelected((current) => (current.includes(ref) ? current.filter((r) => r !== ref) : [...current, ref]));

  const finish = () => {
    setStep('COMPLETED');
    setTimeout(() => router.push('/wallet'), 1500);
  };

  const approve = () =>
    run(async () => {
      if (consentHandle) {
        await ConsentApi.approveConsent(consentHandle);
        return finish();
      }
      const chosen = accounts.filter((a) => selected.includes(a.accountRefNumber));
      await BankAccountsApi.linkAccounts(providerId, chosen, correlationId);
      const linked = await BankAccountsApi.listLinkedAccounts();
      const consent = await ConsentApi.requestConsent({
        ...CONSENT_TERMS,
        providerId,
        accountIds: linked.accounts.map((a) => a.id),
      });
      await ConsentApi.approveConsent(consent.consentId);
      finish();
    });

  const decline = () =>
    run(async () => {
      if (consentHandle) await ConsentApi.rejectConsent(consentHandle);
      router.push('/wallet');
    });

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-4 sm:p-6 font-sans">
      <div className="max-w-md mx-auto w-full flex items-center justify-between py-2 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center text-primary">
            <Lock className="size-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-foreground">Account Aggregator Sandbox</h1>
            <p className="text-[10px] text-muted-foreground">Test accounts only. No real bank is contacted.</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
          <ShieldCheck className="size-3.5" />
          <span>Sandbox</span>
        </div>
      </div>

      <div className="max-w-md mx-auto w-full my-6">
        <div className="rounded-3xl border border-border bg-card/90 p-6 shadow-2xl space-y-6">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground pb-3 border-b border-border">
            <span className={step === 'ACCOUNTS' ? 'text-primary font-bold' : ''}>1. Accounts</span>
            <span>&rarr;</span>
            <span className={step === 'CONSENT' ? 'text-primary font-bold' : ''}>2. Consent</span>
            <span>&rarr;</span>
            <span className={step === 'COMPLETED' ? 'text-primary font-bold' : ''}>3. Done</span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'ACCOUNTS' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-foreground">Select Accounts to Link</h2>
                <p className="text-xs text-muted-foreground">
                  {busy ? 'Looking for accounts...' : `${accounts.length} test accounts found for your mobile number.`}
                </p>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {accounts.map((account) => {
                  const isSelected = selected.includes(account.accountRefNumber);
                  return (
                    <button
                      type="button"
                      key={account.accountRefNumber}
                      onClick={() => toggle(account.accountRefNumber)}
                      aria-pressed={isSelected}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-background/60 hover:border-border'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="size-9 rounded-xl bg-secondary flex items-center justify-center text-primary">
                          <Building2 className="size-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-foreground">{account.bankName}</span>
                          <span className="block text-xs text-muted-foreground">
                            {account.accountType} &bull; {account.accountNumberMasked}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`size-5 rounded-md flex items-center justify-center border transition-all ${
                          isSelected ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-card'
                        }`}
                      >
                        {isSelected && <Check className="size-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setStep('CONSENT')}
                disabled={busy || selected.length === 0}
                className={`w-full ${PRIMARY}`}
              >
                Proceed with {selected.length} Account(s)
              </button>
            </div>
          )}

          {step === 'CONSENT' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-foreground">Grant Financial Information Consent</h2>
                <p className="text-xs text-muted-foreground">ONE may read the details below until you revoke it in Settings.</p>
              </div>

              <div className="space-y-2 rounded-2xl bg-background border border-border p-4 text-xs">
                {[
                  ['Consumer', 'ONE Financial Assistant'],
                  ['Purpose', 'Personal financial management'],
                  ['Data Types', 'Profile, Balances, Transactions'],
                  ['Frequency', 'Daily'],
                  ['Valid for', `${CONSENT_TERMS.durationDays} days`],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between py-1 border-b border-border last:border-0">
                    <span className="text-muted-foreground">{label}:</span>
                    <span className="font-semibold text-foreground">{value}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={decline}
                  disabled={busy}
                  className="flex-1 rounded-2xl border border-border bg-background py-3 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={approve}
                  disabled={busy}
                  className={`flex-2 flex items-center justify-center gap-2 ${PRIMARY}`}
                >
                  {busy ? 'Saving consent...' : 'Approve & Link'}
                  {!busy && <ArrowRight className="size-4" />}
                </button>
              </div>
            </div>
          )}

          {step === 'COMPLETED' && (
            <div className="py-8 text-center space-y-4">
              <div className="size-16 rounded-full bg-primary/20 border border-primary/40 text-primary flex items-center justify-center mx-auto">
                <CheckCircle2 className="size-9" />
              </div>
              <h2 className="text-lg font-bold text-foreground">Linking &amp; Consent Approved!</h2>
              <p className="text-xs text-muted-foreground">Returning you to ONE...</p>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-md mx-auto w-full text-center text-[10px] text-muted-foreground">
        Simulated gateway. A licensed Account Aggregator will host this step on its own website.
      </div>
    </div>
  );
}
