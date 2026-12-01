import { randomUUID } from 'crypto';
import { prisma } from '../../config/database.js';
import { CreateGoalInput, UpdateGoalInput } from './goal.schema.js';
import { NotFoundError } from '../../shared/errors/index.js';

export interface LifeGoalTemplate {
  title: string;
  category: string;
  emoji: string;
  image: string;
  minTarget: number;
  maxTarget: number;
  monthsToDeadline: number;
  description: string;
  tonePrefix: string;
}

export const DIVERSE_GOAL_CATALOG: LifeGoalTemplate[] = [
  {
    title: 'Northern lights in Tromsø',
    category: 'Travel',
    emoji: '🌌',
    image: 'https://images.unsplash.com/photo-1579033461380-adb47c3eb938?w=800&auto=format&fit=crop&q=80',
    minTarget: 120000,
    maxTarget: 220000,
    monthsToDeadline: 13,
    description: 'Chasing the aurora borealis across northern Norway during peak winter season',
    tonePrefix: 'On pace for Dec',
  },
  {
    title: 'Cherry Blossoms in Kyoto & Tokyo',
    category: 'Travel',
    emoji: '🌸',
    image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&auto=format&fit=crop&q=80',
    minTarget: 160000,
    maxTarget: 280000,
    monthsToDeadline: 9,
    description: 'Spring holiday through traditional ryokans, bamboo groves, and bullet trains',
    tonePrefix: 'Spring blossoms in Kyoto',
  },
  {
    title: '6-Month Runway Emergency Fund',
    category: 'Emergency',
    emoji: '🛡️',
    image: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80',
    minTarget: 200000,
    maxTarget: 450000,
    monthsToDeadline: 12,
    description: 'Liquid high-yield buffer covering six full months of mandatory living costs',
    tonePrefix: 'Six months of breathing room',
  },
  {
    title: 'First Apartment Deposit',
    category: 'Living',
    emoji: '🏡',
    image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&auto=format&fit=crop&q=80',
    minTarget: 250000,
    maxTarget: 500000,
    monthsToDeadline: 18,
    description: 'Security deposit and initial interior staging for a modern sunlit city apartment',
    tonePrefix: 'Stepping into your own space',
  },
  {
    title: 'Artisan Coffee Roaster & Micro-Cafe',
    category: 'Passion',
    emoji: '☕',
    image: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=800&auto=format&fit=crop&q=80',
    minTarget: 150000,
    maxTarget: 320000,
    monthsToDeadline: 20,
    description: 'Commercial dual-boiler espresso machine, grinder, and weekend pop-up bar seed',
    tonePrefix: 'First real step toward independence',
  },
  {
    title: 'M3 Max Creative Workstation',
    category: 'Tech',
    emoji: '💻',
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80',
    minTarget: 180000,
    maxTarget: 260000,
    monthsToDeadline: 7,
    description: 'High-performance computing setup for 3D rendering, coding, and distributed AI modeling',
    tonePrefix: 'Hardware upgrade on schedule',
  },
  {
    title: 'Scuba Diving Certification in Andaman',
    category: 'Travel',
    emoji: '🤿',
    image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&auto=format&fit=crop&q=80',
    minTarget: 45000,
    maxTarget: 85000,
    monthsToDeadline: 5,
    description: 'PADI Open Water and Advanced certification dives at Havelock coral reefs',
    tonePrefix: 'Ready for the clear waters',
  },
  {
    title: 'Electric Vehicle Downpayment',
    category: 'Vehicle',
    emoji: '⚡',
    image: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800&auto=format&fit=crop&q=80',
    minTarget: 220000,
    maxTarget: 420000,
    monthsToDeadline: 14,
    description: 'Downpayment for Nexon EV to eliminate monthly petrol and commute stress',
    tonePrefix: 'Green commute in reach',
  },
  {
    title: 'Executive AI & Systems Credential',
    category: 'Education',
    emoji: '🎓',
    image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80',
    minTarget: 75000,
    maxTarget: 160000,
    monthsToDeadline: 6,
    description: 'Comprehensive software architecture and machine learning engineering credential',
    tonePrefix: 'Career accelerating smoothly',
  },
  {
    title: 'Himalayan Tourer Motorcycle (450)',
    category: 'Vehicle',
    emoji: '🏍️',
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&auto=format&fit=crop&q=80',
    minTarget: 140000,
    maxTarget: 240000,
    monthsToDeadline: 8,
    description: 'Adventure touring motorcycle for mountain passes and coastal road expeditions',
    tonePrefix: 'Pacing for Ladakh highway season',
  },
  {
    title: 'Monsoon Family Medical Reserve',
    category: 'Emergency',
    emoji: '🏥',
    image: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=800&auto=format&fit=crop&q=80',
    minTarget: 90000,
    maxTarget: 180000,
    monthsToDeadline: 6,
    description: 'Dedicated healthcare deductible pot ensuring zero delay for family treatments',
    tonePrefix: 'Immediate peace of mind',
  },
  {
    title: '4K Cinema Camera & Prime Lens Rig',
    category: 'Tech',
    emoji: '🎥',
    image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&auto=format&fit=crop&q=80',
    minTarget: 130000,
    maxTarget: 250000,
    monthsToDeadline: 8,
    description: 'Cinema-grade full frame sensor, fast prime lenses, and gimbal stabilizer',
    tonePrefix: 'Creative studio taking shape',
  },
  {
    title: 'Swiss Alps Hiking & Glacier Trek',
    category: 'Travel',
    emoji: '🏔️',
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80',
    minTarget: 190000,
    maxTarget: 340000,
    monthsToDeadline: 11,
    description: 'Trekking from Zermatt to Grindelwald with views of the Matterhorn',
    tonePrefix: 'Summer mountain itinerary locked',
  },
  {
    title: "Sister's Dream Wedding Gift Fund",
    category: 'Milestone',
    emoji: '💍',
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800&auto=format&fit=crop&q=80',
    minTarget: 100000,
    maxTarget: 250000,
    monthsToDeadline: 10,
    description: 'Special bespoke jewellery and honeymoon experience gift for sister',
    tonePrefix: 'Celebration fund ahead of target',
  },
  {
    title: "Parents' 30th Anniversary Golden Cruise",
    category: 'Milestone',
    emoji: '🚢',
    image: 'https://images.unsplash.com/photo-1548574505-5e239809ee19?w=800&auto=format&fit=crop&q=80',
    minTarget: 150000,
    maxTarget: 300000,
    monthsToDeadline: 15,
    description: 'Luxury ocean suite booking celebrating three decades together',
    tonePrefix: 'A milestone well worth saving for',
  },
  {
    title: 'Independent Design Studio Launch',
    category: 'Passion',
    emoji: '🎨',
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80',
    minTarget: 180000,
    maxTarget: 350000,
    monthsToDeadline: 16,
    description: 'Brand identity, website domain, client onboarding legalities, and initial runway',
    tonePrefix: 'Moving steadily toward launch day',
  },
  {
    title: 'Modular Kitchen & Home Sanctuary',
    category: 'Living',
    emoji: '🍳',
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=800&auto=format&fit=crop&q=80',
    minTarget: 160000,
    maxTarget: 320000,
    monthsToDeadline: 10,
    description: 'Quartz countertops, energy-efficient induction appliances, and warm lighting',
    tonePrefix: 'Comfort upgrade taking shape',
  },
  {
    title: 'Stanford Machine Learning Spec',
    category: 'Education',
    emoji: '📚',
    image: 'https://images.unsplash.com/photo-1501504905252-473c47e087f8?w=800&auto=format&fit=crop&q=80',
    minTarget: 50000,
    maxTarget: 110000,
    monthsToDeadline: 4,
    description: 'Hands-on graduate-level specialization in neural architectures and cloud deployment',
    tonePrefix: 'Course milestones on track',
  },
  {
    title: 'Off-grid Solar Home Energy Setup',
    category: 'Living',
    emoji: '☀️',
    image: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?w=800&auto=format&fit=crop&q=80',
    minTarget: 140000,
    maxTarget: 260000,
    monthsToDeadline: 9,
    description: '5kW rooftop solar panels and lithium storage battery for 100% clean power independence',
    tonePrefix: 'Energy independence coming soon',
  },
  {
    title: 'Annual Index Fund Compounding Lump Sum',
    category: 'Investment',
    emoji: '📈',
    image: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&auto=format&fit=crop&q=80',
    minTarget: 100000,
    maxTarget: 300000,
    monthsToDeadline: 6,
    description: 'Annual year-end lump sum allocation into Nifty 50 and global index baskets',
    tonePrefix: 'Compounding engine working quietly',
  },
];

export class GoalService {
  // In-memory cache for disconnected DB / offline fallback
  private static userGoalsCache = new Map<string, any[]>();

  /**
   * Helper: parses stored metadata from description JSON or fallback
   */
  private static parseMeta(goal: any) {
    let meta: Record<string, any> = {};
    if (goal.description && typeof goal.description === 'string' && goal.description.startsWith('{')) {
      try {
        meta = JSON.parse(goal.description);
      } catch {
        meta = {};
      }
    }

    const target = Number(goal.targetAmount);
    const saved = Number(goal.currentAmount);
    const remaining = Math.max(0, target - saved);

    // Calculate etaMonths
    let etaMonths = 12;
    if (goal.deadline) {
      const diffMs = new Date(goal.deadline).getTime() - Date.now();
      etaMonths = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30)));
    } else if (meta.etaMonths) {
      etaMonths = meta.etaMonths;
    }

    const monthly = meta.monthly || Math.max(500, Math.round(remaining / etaMonths));

    const deadlineDate = goal.deadline ? new Date(goal.deadline) : new Date(Date.now() + etaMonths * 30 * 86400000);
    const monthYear = deadlineDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

    return {
      id: goal.id,
      userId: goal.userId,
      title: goal.title,
      description: meta.description || (goal.description && !goal.description.startsWith('{') ? goal.description : ''),
      targetAmount: target,
      currentAmount: saved,
      target, // frontend alias
      saved,  // frontend alias
      category: goal.category && goal.category.toLowerCase() !== 'general' ? goal.category : 'Savings',
      deadline: goal.deadline,
      status: goal.status || (saved >= target ? 'COMPLETED' : 'IN_PROGRESS'),
      isCompleted: goal.isCompleted || saved >= target,
      isDemo: Boolean(goal.isDemo),
      monthly,
      etaMonths,
      image: meta.image || GoalService.defaultImageForCategory(goal.category),
      emoji: meta.emoji || GoalService.defaultEmojiForCategory(goal.category),
      tone: meta.tone || `On pace for ${monthYear}`,
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
    };
  }

  static defaultImageForCategory(category: string): string {
    const cat = category.toLowerCase();
    if (cat.includes('travel')) return 'https://images.unsplash.com/photo-1579033461380-adb47c3eb938?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('emergency')) return 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('tech')) return 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('living')) return 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('passion')) return 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('vehicle')) return 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('education')) return 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80';
    if (cat.includes('milestone')) return 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800&auto=format&fit=crop&q=80';
    return 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80';
  }

  static defaultEmojiForCategory(category: string): string {
    const cat = category.toLowerCase();
    if (cat.includes('travel')) return '✈️';
    if (cat.includes('emergency')) return '🛡️';
    if (cat.includes('tech')) return '💻';
    if (cat.includes('living')) return '🏡';
    if (cat.includes('passion')) return '☕';
    if (cat.includes('vehicle')) return '⚡';
    if (cat.includes('education')) return '🎓';
    if (cat.includes('milestone')) return '🎉';
    return '🎯';
  }

  /**
   * Generates a unique, personalized set of 3 to 4 distinct life goals for a user
   * Guarantees distinct categories and varied numbers on every new user generation
   */
  static generateUniqueUserGoals(userId: string, count: number = 4) {
    // Shuffle the catalog
    const shuffled = [...DIVERSE_GOAL_CATALOG].sort(() => Math.random() - 0.5);

    // Pick templates with distinct categories
    const selected: LifeGoalTemplate[] = [];
    const usedCategories = new Set<string>();

    for (const tpl of shuffled) {
      if (!usedCategories.has(tpl.category)) {
        selected.push(tpl);
        usedCategories.add(tpl.category);
        if (selected.length >= count) break;
      }
    }

    // In case categories were fewer than count, fill up
    if (selected.length < count) {
      for (const tpl of shuffled) {
        if (!selected.includes(tpl)) {
          selected.push(tpl);
          if (selected.length >= count) break;
        }
      }
    }

    const now = Date.now();

    return selected.map((tpl, idx) => {
      // Natural jitter around target amount (rounded to nearest 5,000)
      const rawTarget = tpl.minTarget + Math.random() * (tpl.maxTarget - tpl.minTarget);
      const targetAmount = Math.max(25000, Math.round(rawTarget / 5000) * 5000);

      // Realistic progress percentage between 22% and 72%
      const progressFraction = 0.22 + Math.random() * 0.50;
      const currentAmount = Math.round((targetAmount * progressFraction) / 500) * 500;

      // Realistic deadline (in months) with small jitter
      const etaMonths = Math.max(3, tpl.monthsToDeadline + (idx % 3) - 1);
      const deadline = new Date(now + etaMonths * 30 * 86400000);
      const monthYear = deadline.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

      const remaining = targetAmount - currentAmount;
      const monthly = Math.max(500, Math.round((remaining / etaMonths) / 100) * 100);

      const tone = `${tpl.tonePrefix} (${monthYear})`;

      const metadata = {
        description: tpl.description,
        monthly,
        etaMonths,
        image: tpl.image,
        emoji: tpl.emoji,
        tone,
      };

      return {
        id: `goal_${userId.slice(-6)}_${idx + 1}_${Math.floor(Math.random() * 8999 + 1000)}`,
        userId,
        title: tpl.title,
        description: JSON.stringify(metadata),
        targetAmount,
        currentAmount,
        category: tpl.category,
        deadline,
        status: currentAmount >= targetAmount ? 'COMPLETED' : 'IN_PROGRESS',
        isCompleted: currentAmount >= targetAmount,
        isDemo: true,
        createdAt: new Date(now - (idx + 1) * 86400000),
        updatedAt: new Date(),
      };
    });
  }

  /**
   * Retrieves goals for the user. If user has no goals, automatically seeds a unique set!
   */
  static async listUserGoals(userId: string) {
    // 1. Check in-memory cache first if already loaded
    if (this.userGoalsCache.has(userId) && this.userGoalsCache.get(userId)!.length > 0) {
      return this.userGoalsCache.get(userId)!.map((g) => this.parseMeta(g));
    }

    // 2. Query Database
    let dbGoals: any[] = [];
    try {
      dbGoals = await prisma.goal.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      dbGoals = [];
    }

    // If goals exist in DB, format and cache
    if (dbGoals.length > 0) {
      this.userGoalsCache.set(userId, dbGoals);
      return dbGoals.map((g) => this.parseMeta(g));
    }

    // 3. User is brand new and has no goals -> generate unique, varied goals!
    const generated = this.generateUniqueUserGoals(userId, 4);

    // Save to cache
    this.userGoalsCache.set(userId, generated);

    // Save to DB in background
    try {
      for (const g of generated) {
        await prisma.goal.upsert({
          where: { id: g.id },
          update: g,
          create: g,
        });
      }
    } catch {
      // offline fallback
    }

    return generated.map((g) => this.parseMeta(g));
  }

  /**
   * Creates a new goal for the user
   */
  static async createGoal(userId: string, input: CreateGoalInput) {
    const target = input.targetAmount || input.target || 50000;
    const current = input.currentAmount || input.saved || 0;
    const monthly = input.monthly || input.monthlyPace || Math.max(500, Math.round((target - current) / 12));
    const etaMonths = monthly > 0 ? Math.ceil((target - current) / monthly) : 12;

    const deadline = input.deadline
      ? new Date(input.deadline)
      : new Date(Date.now() + etaMonths * 30 * 86400000);

    const monthYear = deadline.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

    const metadata = {
      description: input.description || '',
      monthly,
      etaMonths,
      image: input.image || GoalService.defaultImageForCategory(input.category || 'Savings'),
      emoji: input.emoji || GoalService.defaultEmojiForCategory(input.category || 'Savings'),
      tone: input.tone || `Targeting ${monthYear}`,
    };

    const newGoal = {
      id: `goal_${randomUUID()}`,
      userId,
      title: input.title,
      description: JSON.stringify(metadata),
      targetAmount: target,
      currentAmount: current,
      category: input.category && input.category.toLowerCase() !== 'general' ? input.category : 'Savings',
      deadline,
      status: current >= target ? 'COMPLETED' : 'IN_PROGRESS',
      isCompleted: current >= target,
      isDemo: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Update in-memory cache
    const currentList = this.userGoalsCache.get(userId) || [];
    this.userGoalsCache.set(userId, [newGoal, ...currentList]);

    // Save to database
    try {
      await prisma.goal.create({
        data: newGoal,
      });
    } catch {
      // offline fallback
    }

    return this.parseMeta(newGoal);
  }

  /**
   * Updates an existing goal
   */
  static async updateGoal(userId: string, goalId: string, input: UpdateGoalInput) {
    let existingGoal: any = null;

    try {
      existingGoal = await prisma.goal.findFirst({
        where: { id: goalId, userId },
      });
    } catch {
      // fallback to memory
    }

    if (!existingGoal) {
      const list = this.userGoalsCache.get(userId) || [];
      existingGoal = list.find((g) => g.id === goalId);
    }

    if (!existingGoal) {
      throw new NotFoundError('Goal not found');
    }

    // Merge existing meta
    let currentMeta: Record<string, any> = {};
    if (existingGoal.description && existingGoal.description.startsWith('{')) {
      try {
        currentMeta = JSON.parse(existingGoal.description);
      } catch {
        currentMeta = {};
      }
    }

    const updatedTarget = input.targetAmount ?? input.target ?? Number(existingGoal.targetAmount);
    const updatedCurrent = input.currentAmount ?? input.saved ?? Number(existingGoal.currentAmount);
    const updatedMonthly = input.monthly ?? input.monthlyPace ?? currentMeta.monthly ?? Math.max(500, Math.round((updatedTarget - updatedCurrent) / 12));
    const updatedEta = updatedMonthly > 0 ? Math.ceil((updatedTarget - updatedCurrent) / updatedMonthly) : 12;

    const updatedDeadline = input.deadline
      ? new Date(input.deadline)
      : existingGoal.deadline;

    const updatedMeta = {
      ...currentMeta,
      description: input.description ?? currentMeta.description ?? '',
      monthly: updatedMonthly,
      etaMonths: updatedEta,
      image: input.image ?? currentMeta.image ?? GoalService.defaultImageForCategory(input.category ?? existingGoal.category),
      emoji: input.emoji ?? currentMeta.emoji ?? GoalService.defaultEmojiForCategory(input.category ?? existingGoal.category),
      tone: input.tone ?? currentMeta.tone,
    };

    const isCompleted = input.isCompleted !== undefined ? input.isCompleted : updatedCurrent >= updatedTarget;

    const updatedGoal = {
      ...existingGoal,
      title: input.title ?? existingGoal.title,
      description: JSON.stringify(updatedMeta),
      targetAmount: updatedTarget,
      currentAmount: updatedCurrent,
      category: input.category ?? existingGoal.category,
      deadline: updatedDeadline,
      status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      isCompleted,
      updatedAt: new Date(),
    };

    // Update memory
    const list = this.userGoalsCache.get(userId) || [];
    this.userGoalsCache.set(
      userId,
      list.map((g) => (g.id === goalId ? updatedGoal : g))
    );

    // Update database
    try {
      await prisma.goal.update({
        where: { id: goalId },
        data: {
          title: updatedGoal.title,
          description: updatedGoal.description,
          targetAmount: updatedGoal.targetAmount,
          currentAmount: updatedGoal.currentAmount,
          category: updatedGoal.category,
          deadline: updatedGoal.deadline,
          status: updatedGoal.status,
          isCompleted: updatedGoal.isCompleted,
        },
      });
    } catch {
      // offline fallback
    }

    return this.parseMeta(updatedGoal);
  }

  /**
   * Contributes an amount to a specific goal
   */
  static async contributeGoal(userId: string, goalId: string, amount: number) {
    let goal: any = null;

    try {
      goal = await prisma.goal.findFirst({
        where: { id: goalId, userId },
      });
    } catch {
      // fallback
    }

    if (!goal) {
      const list = this.userGoalsCache.get(userId) || [];
      goal = list.find((g) => g.id === goalId);
    }

    if (!goal) {
      throw new NotFoundError('Goal not found');
    }

    const newSaved = Number(goal.currentAmount) + amount;
    return this.updateGoal(userId, goalId, {
      currentAmount: newSaved,
      saved: newSaved,
    });
  }

  /**
   * Deletes a goal
   */
  static async deleteGoal(userId: string, goalId: string) {
    // Delete from memory
    const list = this.userGoalsCache.get(userId) || [];
    this.userGoalsCache.set(
      userId,
      list.filter((g) => g.id !== goalId)
    );

    // Delete from database
    try {
      await prisma.goal.delete({
        where: { id: goalId },
      });
    } catch {
      // offline fallback
    }

    return true;
  }

  /**
   * Regenerates a brand new distinct set of goals for development/demo testing
   */
  static async regenerateGoals(userId: string) {
    // Purge existing demo goals from database
    try {
      await prisma.goal.deleteMany({
        where: { userId, isDemo: true },
      });
    } catch {
      // offline fallback
    }

    // Generate 4 fresh random goals
    const fresh = this.generateUniqueUserGoals(userId, 4);
    this.userGoalsCache.set(userId, fresh);

    try {
      for (const g of fresh) {
        await prisma.goal.create({ data: g });
      }
    } catch {
      // offline fallback
    }

    return fresh.map((g) => this.parseMeta(g));
  }
}
