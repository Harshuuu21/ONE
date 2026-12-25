import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { CIRCLE_TOPICS } from './community.schema.js';

const DESCRIPTIONS: Record<(typeof CIRCLE_TOPICS)[number], string> = {
  'Everyday saving': 'Small habits that leave a little more at the end of the month.',
  'First salary': 'What to do with your first few pay days, and what others wish they had known.',
  'Clearing debt': 'Paying off cards and loans, one step at a time. No judgement here.',
  Home: 'Rent, deposits, buying, repairs and running a home.',
  'Budget travel': 'Seeing more for less: trips, stays, trains and food.',
  Students: 'Living on a student budget, fees and part-time work.',
  Freelancers: 'Uneven income, late clients and planning for slow months.',
  Family: 'Household money, children, parents and shared costs.',
};

/** One open circle per topic, so the first members have somewhere to talk. They have no owner and no made-up posts. */
export async function ensureStarterCircles() {
  await prisma.circle.createMany({
    data: CIRCLE_TOPICS.map(
      (topic): Prisma.CircleCreateManyInput => ({
        id: `starter_${topic.toLowerCase().replace(/ /g, '_')}`,
        name: topic,
        topic,
        description: DESCRIPTIONS[topic],
      })
    ),
    skipDuplicates: true,
  });
}
