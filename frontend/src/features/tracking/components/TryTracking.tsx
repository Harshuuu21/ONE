'use client';

import { useState } from 'react';
import Link from 'next/link';
import { chip, FIELD, SECONDARY_BUTTON } from '@/components/ui/controls';
import type { useTracking } from '../hooks/useTracking';

const today = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }).replaceAll(' ', '-');
const newReference = () => String(Math.floor(Math.random() * 9e11) + 1e11);

/** Made-up messages in the words banks use. `AlertParserTest.java` checks that each one is understood. */
const EXAMPLES: { label: string; sender: string; write: () => string }[] = [
  {
    label: 'UPI to a shop',
    sender: 'HDFCBK',
    write: () => `Sent Rs.249.00 From HDFC Bank A/C *4091 To SHARMA STORES On ${today()} Ref ${newReference()} Not You? Call 18000000000`,
  },
  {
    label: 'Card',
    sender: 'ICICIT',
    write: () => `INR 1,499.00 spent on ICICI Bank Card XX2203 on ${today()} at AMAZON. Avl Lmt: INR 48,501.00. Not you? Call 18000000000`,
  },
  {
    label: 'Salary',
    sender: 'HDFCBK',
    write: () => `INR 45,000.00 credited to your A/c No XX4091 on ${today()} through NEFT with UTR N${newReference()} by ACME TECH`,
  },
  {
    label: 'OTP (ignored)',
    sender: 'HDFCBK',
    write: () => '482913 is your OTP for a payment of Rs.249.00 at SHARMA STORES. Do not share it with anyone.',
  },
];

/** Practice mode only: shows what automatic tracking does, without a bank account or a real payment. */
export function TryTracking({ tracking }: { tracking: ReturnType<typeof useTracking> }) {
  const [example, setExample] = useState(EXAMPLES[0]);
  const [text, setText] = useState(() => EXAMPLES[0].write());
  const [wasFound, setWasFound] = useState<boolean | null>(null);

  return (
    <section className="space-y-3 rounded-3xl border border-border bg-card p-5">
      <div>
        <h2 className="font-medium">Try a test payment</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pretend this bank message just arrived. No money moves. You can also paste a message of your own.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <button
            key={e.label}
            type="button"
            onClick={() => {
              setExample(e);
              setText(e.write());
              setWasFound(null);
            }}
            className={chip(e === example)}
          >
            {e.label}
          </button>
        ))}
      </div>
      <textarea
        rows={4}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setWasFound(null);
        }}
        maxLength={1200}
        aria-label="Bank message"
        className={`${FIELD} resize-none`}
      />
      <button
        type="button"
        disabled={tracking.busy || !text.trim()}
        onClick={async () => setWasFound(await tracking.tryMessage(example.sender, text))}
        className={`${SECONDARY_BUTTON} w-full`}
      >
        Pretend it arrived
      </button>
      {wasFound !== null && (
        <p role="status" className="rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          {wasFound ? (
            <>
              ONE found a payment in it.{' '}
              <Link href="/activity" className="font-semibold underline underline-offset-4">
                See it in Activity
              </Link>
            </>
          ) : (
            'ONE found no payment in this message, so nothing was saved.'
          )}
        </p>
      )}
    </section>
  );
}
