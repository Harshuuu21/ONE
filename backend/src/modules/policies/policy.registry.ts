import { z } from 'zod';

/**
 * Every number a deterministic engine relies on lives here as a versioned policy.
 * The defaults are PROVISIONAL: sensible starting points that have not been calibrated
 * against real outcomes. Administrators publish new versions without a deploy.
 */
const share = z.number().min(0).max(1);
const positive = z.number().positive();

const weightsSumToOne = (weights: Record<string, number>) =>
  Math.abs(Object.values(weights).reduce((a, b) => a + b, 0) - 1) < 0.001;

const intelligence = z.object({
  lookbackDays: positive.int(),
  fullConfidenceDays: positive.int(),
  fullConfidenceTransactions: positive.int(),
  essentialCategories: z.array(z.string()).min(1),
  health: z.object({
    weights: z
      .object({
        savingsRate: share,
        emergencyFund: share,
        debtToIncome: share,
        incomeStability: share,
        expenseStability: share,
      })
      .refine(weightsSumToOne, 'Health weights must add up to 1'),
    targetSavingsRate: share,
    targetEmergencyMonths: positive,
    maxDebtToIncome: share,
    maxIncomeVariation: positive,
    maxExpenseVariation: positive,
  }),
  signals: z.object({
    spikeRatio: positive,
    spikeMinAmount: positive,
    lowBufferMonths: positive,
    highDebtToIncome: share,
    strongSavingsRate: share,
    largeTransactionShareOfIncome: share,
  }),
  recurring: z.object({
    minOccurrences: positive.int(),
    amountTolerance: share,
    minGapDays: positive,
    maxGapDays: positive,
  }),
});

const capture = z.object({
  /** Two alerts for one payment arrive within this many minutes of each other. */
  sameMomentMinutes: positive,
  /** A bank statement line may carry only a date, so it is compared more loosely. */
  bankWindowHours: positive,
  /** A credit card confirms its bill payment within this many days. */
  cardBillDays: positive.int(),
  /** How long a reference number, cheque or refund is looked up for. */
  referenceDays: positive.int(),
  /** Alerts older than this are not accepted. */
  maxAgeDays: positive.int(),
});

const moderation = z.object({
  /** Separate members who must report a post before it is hidden until a moderator looks. */
  hideAfterReports: positive.int(),
});

const planning = z.object({
  budget: z
    .object({ needs: share, wants: share, savings: share })
    .refine(weightsSumToOne, 'Budget shares must add up to 1'),
  emergencyMonths: z.object({ stable: positive, variable: positive, minimum: positive }),
  variableIncomeThreshold: positive,
  minimumConfidence: z.number().min(0).max(100),
  trip: z.object({ safeShareOfSurplus: share, maxShareOfSurplus: share, safeShareOfAvailable: share }),
  goal: z.object({ safeShareOfSurplus: share, maxShareOfSurplus: share }),
  lend: z.object({ safeShareOfAvailable: share, maxShareOfAvailable: share, minEmergencyMonths: z.number().min(0) }),
});

const lending = z.object({
  minAmount: positive,
  maxAmount: positive,
  minTermMonths: positive.int(),
  maxTermMonths: positive.int(),
  minReputation: z.number().min(0).max(1000),
  maxOpenRequests: positive.int(),
  noDataCreditLimit: positive,
  surplusMultiplier: positive,
  maxDebtToIncome: share,
  risk: z.object({
    weights: z
      .object({ reputation: share, debtToIncome: share, health: share, repaymentHistory: share })
      .refine(weightsSumToOne, 'Risk weights must add up to 1'),
    lowFrom: z.number(),
    mediumFrom: z.number(),
    highFrom: z.number(),
  }),
  annualRate: z.object({ LOW: z.number().min(0), MEDIUM: z.number().min(0), HIGH: z.number().min(0) }),
  bandLimit: z.object({ LOW: positive, MEDIUM: positive, HIGH: positive }),
  maxRequestsPerDay: positive.int(),
  lender: z.object({ minContribution: positive, noDataExposureLimit: positive, maxTotalExposure: positive }),
  overdue: z.object({
    graceDays: z.number().min(0),
    penaltyPercentPerMonth: z.number().min(0),
    defaultAfterDays: positive.int(),
  }),
});

const DEFAULT_POINTS = {
  POST_CREATED: { dimension: 'engagement', points: 4 },
  REPLY_CREATED: { dimension: 'contribution', points: 4 },
  HELPFUL_VOTE_RECEIVED: { dimension: 'knowledge', points: 5 },
  CIRCLE_CREATED: { dimension: 'leadership', points: 8 },
  REPORT_UPHELD: { dimension: 'moderation', points: 5 },
  CIRCLE_JOINED: { dimension: 'collaboration', points: 3 },
  LOAN_BACKED: { dimension: 'contribution', points: 8 },
  GOAL_COMPLETED: { dimension: 'reliability', points: 5 },
  REPAID_ON_TIME: { dimension: 'reliability', points: 10 },
  REPAID_LATE: { dimension: 'reliability', points: -10 },
  LOAN_COMPLETED: { dimension: 'reliability', points: 15 },
  LOAN_DEFAULTED: { dimension: 'reliability', points: -60 },
};

const reputation = z.object({
  baseline: z.number().min(0).max(1000),
  weights: z
    .object({
      contribution: share,
      reliability: share,
      knowledge: share,
      engagement: share,
      collaboration: share,
      leadership: share,
      moderation: share,
    })
    .refine(weightsSumToOne, 'Reputation weights must add up to 1'),
  dailyCapPerDimension: positive.int(),
  /** A rule added after a policy was published keeps its default until a version sets it. */
  points: z
    .record(z.object({ dimension: z.string(), points: z.number().int() }))
    .transform((own): Record<string, { dimension: string; points: number }> => ({ ...DEFAULT_POINTS, ...own })),
});

export const POLICY_DEFINITIONS = {
  intelligence: {
    schema: intelligence,
    defaults: {
      lookbackDays: 90,
      fullConfidenceDays: 60,
      fullConfidenceTransactions: 30,
      essentialCategories: [
        'RENT', 'GROCERIES', 'BILLS_UTILITIES', 'MEDICINE', 'INSURANCE', 'TRANSPORT', 'PETROL', 'EDUCATION',
      ],
      health: {
        weights: {
          savingsRate: 0.25,
          emergencyFund: 0.25,
          debtToIncome: 0.2,
          incomeStability: 0.15,
          expenseStability: 0.15,
        },
        targetSavingsRate: 0.3,
        targetEmergencyMonths: 6,
        maxDebtToIncome: 0.5,
        maxIncomeVariation: 0.6,
        maxExpenseVariation: 0.6,
      },
      signals: {
        spikeRatio: 1.4,
        spikeMinAmount: 1500,
        lowBufferMonths: 2,
        highDebtToIncome: 0.4,
        strongSavingsRate: 0.3,
        largeTransactionShareOfIncome: 0.25,
      },
      recurring: { minOccurrences: 2, amountTolerance: 0.35, minGapDays: 24, maxGapDays: 35 },
    },
  },
  planning: {
    schema: planning,
    defaults: {
      budget: { needs: 0.5, wants: 0.3, savings: 0.2 },
      emergencyMonths: { stable: 6, variable: 9, minimum: 3 },
      variableIncomeThreshold: 0.35,
      minimumConfidence: 30,
      trip: { safeShareOfSurplus: 0.5, maxShareOfSurplus: 0.9, safeShareOfAvailable: 0.5 },
      goal: { safeShareOfSurplus: 0.5, maxShareOfSurplus: 0.9 },
      lend: { safeShareOfAvailable: 0.05, maxShareOfAvailable: 0.15, minEmergencyMonths: 1 },
    },
  },
  lending: {
    schema: lending,
    defaults: {
      minAmount: 500,
      maxAmount: 50000,
      minTermMonths: 1,
      maxTermMonths: 12,
      minReputation: 450,
      maxOpenRequests: 1,
      noDataCreditLimit: 5000,
      surplusMultiplier: 2,
      maxDebtToIncome: 0.5,
      risk: {
        weights: { reputation: 0.3, debtToIncome: 0.25, health: 0.25, repaymentHistory: 0.2 },
        lowFrom: 70,
        mediumFrom: 50,
        highFrom: 35,
      },
      annualRate: { LOW: 6, MEDIUM: 9, HIGH: 12 },
      bandLimit: { LOW: 50000, MEDIUM: 25000, HIGH: 10000 },
      maxRequestsPerDay: 5,
      lender: { minContribution: 100, noDataExposureLimit: 5000, maxTotalExposure: 50000 },
      overdue: { graceDays: 3, penaltyPercentPerMonth: 1, defaultAfterDays: 60 },
    },
  },
  capture: {
    schema: capture,
    defaults: { sameMomentMinutes: 10, bankWindowHours: 36, cardBillDays: 4, referenceDays: 45, maxAgeDays: 90 },
  },
  moderation: { schema: moderation, defaults: { hideAfterReports: 3 } },
  reputation: {
    schema: reputation,
    defaults: {
      baseline: 500,
      weights: {
        contribution: 0.2,
        reliability: 0.3,
        knowledge: 0.15,
        engagement: 0.1,
        collaboration: 0.1,
        leadership: 0.08,
        moderation: 0.07,
      },
      dailyCapPerDimension: 20,
      points: DEFAULT_POINTS,
    },
  },
} satisfies Record<string, { schema: z.ZodTypeAny; defaults: unknown }>;

export type PolicyKey = keyof typeof POLICY_DEFINITIONS;
export type PolicyConfig<K extends PolicyKey> = z.infer<(typeof POLICY_DEFINITIONS)[K]['schema']>;
export const POLICY_KEYS = Object.keys(POLICY_DEFINITIONS) as PolicyKey[];
