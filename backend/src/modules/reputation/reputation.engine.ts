import { PolicyConfig } from '../policies/policy.registry.js';
import { clamp } from '../../shared/utils/money.js';

export const DIMENSIONS = [
  'contribution',
  'reliability',
  'knowledge',
  'engagement',
  'collaboration',
  'leadership',
  'moderation',
] as const;

export type Dimension = (typeof DIMENSIONS)[number];
export type Dimensions = Record<Dimension, number>;

/** Reliability can fall below zero, so a default costs more than never having borrowed. */
export const dimensionFloor = (dimension: Dimension) => (dimension === 'reliability' ? -100 : 0);

/** score = baseline + (1000 - baseline) x (sum of weight x dimension / 100), clamped to 0-1000. */
export function reputationScore(dimensions: Dimensions, policy: PolicyConfig<'reputation'>): number {
  const weighted = DIMENSIONS.reduce((total, d) => total + policy.weights[d] * (dimensions[d] / 100), 0);
  return Math.round(clamp(policy.baseline + (1000 - policy.baseline) * weighted, 0, 1000));
}

const TITLES: [number, string][] = [
  [850, 'Community Pillar'],
  [750, 'Trusted Supporter'],
  [650, 'Reliable Peer'],
  [550, 'Active Member'],
  [500, 'New Member'],
  [0, 'Rebuilding Trust'],
];

export const reputationTitle = (score: number): string => TITLES.find(([min]) => score >= min)![1];
