# Algorithms

Every figure in ONE comes from plain, repeatable calculations. The assistant only puts those figures into sentences. It never calculates them and never approves a loan.

**All weights and thresholds below are provisional.** They are sensible starting points and have not been checked against real outcomes. They live in `backend/src/modules/policies/policy.registry.ts` as versioned policies, so an administrator can publish new values without a deploy. Each result stores the policy version it used.

Amounts are in INR, rounded to paise. Days and months follow Indian time.

## Financial picture

Code: `financial-intelligence/financial-intelligence.engine.ts`

Input: settled income and expenses from the last 90 days. Transfers, refunds, and failed or pending payments are left out.

| Figure | Formula |
| --- | --- |
| Monthly income or expenses | `total of the last n x 30 days / n`, where n is the number of whole 30-day months of history (at least 1) |
| Monthly essentials | The same, for rent, groceries, bills, medicine, insurance, transport, petrol and education |
| Monthly surplus | `income - expenses - loan payments` |
| Savings rate | `surplus / income` |
| Debt to income | `loan payments / income` |
| Available balance | `max(0, linked balances - money set aside)` |
| Emergency months | `available balance / (essentials + loan payments)` |
| Income or spending variation | Standard deviation / mean of complete 30-day blocks |
| Confidence (0 to 100) | `60 x min(1, days / 60) + 25 x min(1, transactions / 30) + 15 if a balance is known` |

Edge cases: less than a month of history counts as one month, so one salary is not multiplied up. Part months are left out, so two salaries within 35 days are not read as a doubled income. Without any essential costs there is no emergency target. Without income, the ratios are empty rather than zero. Variation needs at least two blocks.

### Health score (0 to 100)

Each part runs in a straight line from 0 to 100, then the weighted average is taken.

| Part | Weight | 0 points at | 100 points at |
| --- | --- | --- | --- |
| Savings rate | 0.25 | 0% | 30% |
| Emergency fund | 0.25 | 0 months | 6 months |
| Debt to income | 0.20 | 50% | 0% |
| Income stability | 0.15 | 60% variation | 0% |
| Spending stability | 0.15 | 60% variation | 0% |

Unknown parts are left out and the rest re-weighted. If the known parts weigh less than 0.4, there is no score. Labels: Strong from 75, Good from 55, Fair from 35.

### Signals

| Signal | Raised when |
| --- | --- |
| Spending spike | A category's last 30 days are at least 1.4 times its usual level and at least ₹1,500 higher |
| Negative cashflow | The monthly surplus is below zero |
| Low buffer | Less than 2 emergency months |
| High debt load | Loan payments take more than 40% of income |
| Strong savings | The savings rate is 30% or more |
| Large payment | A payment in the last 7 days, other than rent, is 25% or more of monthly income |

### Recurring payments

The same merchant, paid at least twice, 24 to 35 days apart, with every amount within 35% of the average. A payment more than 10 days late is treated as stopped.

## Planning

Code: `planning/planning.engine.ts`. Answers are `YES`, `CAUTION`, `NO` or `INSUFFICIENT_DATA` (confidence below 30, or no income).

| Question | Rule |
| --- | --- |
| Budget | 50% needs, 30% wants, 20% savings |
| Emergency fund target | 6 months of essentials and loan payments, or 9 when income variation is above 0.35 |
| Safe to spend | `income - loan payments - goal savings - spent this month - essentials for the days left`, between 0 and the available balance |
| Trip | `YES` if the remaining cost is at most half of the balance above 3 months of essentials. Otherwise by the share of surplus needed each month: up to 50% `YES`, up to 90% `CAUTION`, above `NO` |
| Goal | The same shares, measured against the surplus left after other goals |
| Lending money | Up to 5% of the available balance `YES`, up to 15% `CAUTION`. `NO` above that, or if less than 1 emergency month would remain |

## Reputation (0 to 1000)

Code: `reputation/reputation.engine.ts`. This is not a credit score.

`score = 500 + 500 x sum(weight x dimension / 100)`, kept between 0 and 1000.

| Dimension | Weight | Grows from |
| --- | --- | --- |
| Reliability | 0.30 | On-time repayment +10, finished loan +15, finished goal +5, late repayment -10, default -60 |
| Contribution | 0.20 | Backing a loan +8 |
| Knowledge | 0.15 | A helpful vote received +5 |
| Engagement | 0.10 | A post +4 |
| Collaboration | 0.10 | A reply +4, joining a circle +3 |
| Leadership | 0.08 | Creating a circle +8 |
| Moderation | 0.07 | Nothing awards it yet |

Each dimension gains at most 20 points a day and stops at 100. Reliability can fall to -100, so a default costs more than never having borrowed. One event can only be counted once.

## Lending (sandbox only, no real money)

Code: `lending/lending.engine.ts`

1. **Eligibility.** Identity verified, bank linked, AutoPay active, reputation of at least 450, no open request, no default, loan payments up to 50% of income, ₹500 to ₹50,000, 1 to 12 months, at most 5 requests a day. Every failed rule is returned.
2. **Risk score.** `0.30 x reputation + 0.25 x debt load + 0.25 x health + 0.20 x repayment history`. Unknown parts count as a cautious 40.
3. **Band, rate and limit.**

| Band | Score from | Yearly rate | Limit |
| --- | --- | --- | --- |
| Low risk | 70 | 6% | ₹50,000 |
| Medium risk | 50 | 9% | ₹25,000 |
| High risk | 35 | 12% | ₹10,000 |
| Refused | below 35 | | |

The limit is also capped at `surplus x min(2, months)`, or ₹5,000 when there is too little data.

4. **Repayment.** Equal instalments: `P x r / (1 - (1 + r)^-n)`, where `r` is the yearly rate / 12. The last instalment absorbs rounding.
5. **Late payment.** 3 days of grace, then 1% a month. After 60 days the loan is in default.

Status changes are fixed in `TRANSITIONS`, so a step cannot be skipped.

## Automatic tracking

**On the phone** (`frontend/android/app/src/main/java/app/one/AlertParser.java`): messages from phone numbers and adverts are dropped by their sender. OTPs, bills that are due, requests and offers are dropped by their wording. From the rest it reads the amount, direction, method, shop, reference, account digits and balance. The rules are fixed patterns; no language model is used.

**On the server** (`capture/capture.engine.ts`, policy `capture`): one payment often raises several alerts, so each one is compared with recent payments of the same amount.

1. The same reference number means the same payment.
2. Otherwise, alerts from different senders within 10 minutes are the same payment, unless their references or accounts differ. Two alerts from one sender are two payments.
3. A failed or reversed alert changes the status of the payment it belongs to. A refund does the same when the original is known.
4. Cash withdrawals, card bills, wallet top-ups and money between own accounts are transfers, not spending.
5. A foreign amount is never converted with a guessed rate. It waits for the bank or the member.

Cash in hand: `last count + cash taken out + cash received - cash spent` since that count.

**Receipts** (`ReceiptParser.java`): text is read on the phone, lines are rebuilt from their position, and the best label wins: grand total, then total, then amount. The member checks the result before saving.

## Transaction categories

Code: `spending-categorization/`. The member's own correction comes first, then known merchants, then keyword rules. Anything unmatched is Miscellaneous. Corrections can be remembered per merchant.
