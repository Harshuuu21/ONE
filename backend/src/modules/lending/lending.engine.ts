import { LendingStatus } from '@prisma/client';
import { PolicyConfig } from '../policies/policy.registry.js';
import { FinancialPicture } from '../financial-intelligence/financial-intelligence.types.js';
import { Decision, DecisionContext, Risk } from '../planning/planning.types.js';
import { clamp, inr, round2 } from '../../shared/utils/money.js';
import { addMonths, daysBetween } from '../../shared/utils/dates.js';

/** Pure lending rules. Every approval and rejection comes from here, never from AI. */
type Policy = PolicyConfig<'lending'>;
export type RiskBand = 'LOW' | 'MEDIUM' | 'HIGH';

/** The only status changes allowed. */
const TRANSITIONS: Record<LendingStatus, LendingStatus[]> = {
  REQUESTED: ['ELIGIBILITY_CHECK', 'CANCELLED'],
  ELIGIBILITY_CHECK: ['RISK_EVALUATION', 'REJECTED'],
  RISK_EVALUATION: ['MATCHING', 'REJECTED'],
  MATCHING: ['AGREEMENT_PENDING', 'CANCELLED'],
  AGREEMENT_PENDING: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['REPAYMENT', 'COMPLETED', 'DEFAULTED', 'DISPUTED'],
  REPAYMENT: ['COMPLETED', 'DEFAULTED', 'DISPUTED'],
  DEFAULTED: ['COMPLETED'],
  DISPUTED: ['ACTIVE', 'REPAYMENT', 'DEFAULTED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export const canTransition = (from: LendingStatus, to: LendingStatus) => TRANSITIONS[from].includes(to);

export interface BorrowerFacts {
  identityVerified: boolean;
  bankLinked: boolean;
  mandateActive: boolean;
  reputation: number;
  openRequests: number;
  requestsToday: number;
  hasDefault: boolean;
  paidOnTime: number;
  paidLate: number;
  picture: FinancialPicture;
}

export interface LoanTerms {
  amount: number;
  termMonths: number;
}

const hasUsableData = (picture: FinancialPicture) => picture.monthlyIncome > 0 && picture.confidence >= 30;

/** Returns every failed rule, so the borrower sees the full list rather than one at a time. */
export function eligibilityFailures(facts: BorrowerFacts, loan: LoanTerms, policy: Policy): string[] {
  const failures: string[] = [];
  if (!facts.identityVerified) failures.push('Verify your identity under Settings, Security first.');
  if (!facts.bankLinked) failures.push('Link a bank account in Wallet first.');
  if (!facts.mandateActive) failures.push('Set up AutoPay under Settings, Security first.');
  if (loan.amount < policy.minAmount || loan.amount > policy.maxAmount) {
    failures.push(`Requests can be between ${inr(policy.minAmount)} and ${inr(policy.maxAmount)}.`);
  }
  if (loan.termMonths < policy.minTermMonths || loan.termMonths > policy.maxTermMonths) {
    failures.push(`The term can be ${policy.minTermMonths} to ${policy.maxTermMonths} months.`);
  }
  if (facts.hasDefault) failures.push('An earlier community loan is in default.');
  if (facts.openRequests >= policy.maxOpenRequests) {
    failures.push('You already have an open community request or loan.');
  }
  if (facts.requestsToday >= policy.maxRequestsPerDay) {
    failures.push('Too many requests today. Please try again tomorrow.');
  }
  if (facts.reputation < policy.minReputation) {
    failures.push(`Your reputation score needs to be at least ${policy.minReputation}.`);
  }
  const { debtToIncome } = facts.picture;
  if (debtToIncome != null && debtToIncome > policy.maxDebtToIncome) {
    failures.push(`Loan payments already take ${Math.round(debtToIncome * 100)}% of your income.`);
  }
  return failures;
}

/** 0 (riskiest) to 100 (safest). Unknown inputs score a cautious 40. */
export function riskScore(facts: BorrowerFacts, policy: Policy): { score: number; band: RiskBand | null } {
  const UNKNOWN = 40;
  const { weights } = policy.risk;
  const { picture } = facts;
  const repayments = facts.paidOnTime + facts.paidLate;
  const parts = {
    reputation: clamp((facts.reputation - 300) / 5, 0, 100),
    debtToIncome:
      picture.debtToIncome == null ? UNKNOWN : clamp(1 - picture.debtToIncome / policy.maxDebtToIncome, 0, 1) * 100,
    health: picture.health.score ?? UNKNOWN,
    repaymentHistory: repayments === 0 ? UNKNOWN : (facts.paidOnTime / repayments) * 100,
  };
  const score = Math.round(
    parts.reputation * weights.reputation +
      parts.debtToIncome * weights.debtToIncome +
      parts.health * weights.health +
      parts.repaymentHistory * weights.repaymentHistory
  );
  const { lowFrom, mediumFrom, highFrom } = policy.risk;
  const band = score >= lowFrom ? 'LOW' : score >= mediumFrom ? 'MEDIUM' : score >= highFrom ? 'HIGH' : null;
  return { score, band };
}

/** The smallest of the platform limit, the risk band limit and what the surplus can support. */
export function creditLimit(picture: FinancialPicture, band: RiskBand, termMonths: number, policy: Policy): number {
  const ceiling = Math.min(policy.maxAmount, policy.bandLimit[band]);
  if (!hasUsableData(picture)) return Math.min(ceiling, policy.noDataCreditLimit);
  const fromSurplus = Math.max(0, picture.monthlySurplus) * Math.min(policy.surplusMultiplier, termMonths);
  return round2(Math.min(ceiling, fromSurplus));
}

export interface LendingDecision extends DecisionContext {
  approved: boolean;
  riskScore: number;
  riskBand: RiskBand | null;
  creditLimit: number;
}

export function evaluateRisk(facts: BorrowerFacts, loan: LoanTerms, policy: Policy, policyVersion: string): LendingDecision {
  const { score, band } = riskScore(facts, policy);
  const limit = band ? creditLimit(facts.picture, band, loan.termMonths, policy) : 0;
  const reasoning = [`Risk score ${score} of 100${band ? ` (${band.toLowerCase()} risk)` : ''}.`];
  let decision: Decision = 'YES';
  if (!band) {
    decision = 'NO';
    reasoning.push(`A score of at least ${policy.risk.highFrom} is needed.`);
  } else if (loan.amount > limit) {
    decision = 'NO';
    reasoning.push(
      limit < policy.minAmount
        ? 'Your monthly surplus cannot support repayments right now.'
        : `Based on your income and spending, you can request up to ${inr(limit)}.`
    );
  } else {
    reasoning.push(`The amount is within your limit of ${inr(limit)}.`);
  }
  const risk: Risk = band ?? 'HIGH';
  return {
    approved: decision === 'YES',
    decision,
    risk,
    confidence: facts.picture.confidence,
    reasoning,
    figures: { amount: loan.amount, creditLimit: limit, riskScore: score, monthlySurplus: facts.picture.monthlySurplus },
    policyVersion,
    dataSource: facts.picture.dataSource,
    riskScore: score,
    riskBand: band,
    creditLimit: limit,
  };
}

export interface ScheduledInstallment {
  number: number;
  dueDate: Date;
  principal: number;
  interest: number;
  amount: number;
}

/** Reducing-balance EMI = P x r x (1+r)^n / ((1+r)^n - 1). Computed in paise; the last row absorbs rounding. */
export function buildSchedule(principal: number, annualRate: number, termMonths: number, start: Date) {
  const rate = annualRate / 1200;
  const total = Math.round(principal * 100);
  const growth = (1 + rate) ** termMonths;
  const emi = Math.round(rate === 0 ? total / termMonths : (total * rate * growth) / (growth - 1));

  let balance = total;
  const installments: ScheduledInstallment[] = [];
  for (let number = 1; number <= termMonths; number++) {
    const interest = Math.round(balance * rate);
    const principalPart = number === termMonths ? balance : Math.min(balance, emi - interest);
    balance -= principalPart;
    installments.push({
      number,
      dueDate: addMonths(start, number),
      principal: principalPart / 100,
      interest: interest / 100,
      amount: (principalPart + interest) / 100,
    });
  }
  return {
    emi: emi / 100,
    totalRepayable: round2(installments.reduce((a, i) => a + i.amount, 0)),
    installments,
  };
}

/** Simple penalty, pro-rated by day, that starts after the grace period. */
export function latePenalty(amount: number, dueDate: Date, paidOn: Date, policy: Policy['overdue']): number {
  const daysLate = daysBetween(dueDate, paidOn);
  if (daysLate <= policy.graceDays) return 0;
  return round2((amount * policy.penaltyPercentPerMonth * daysLate) / (100 * 30));
}
