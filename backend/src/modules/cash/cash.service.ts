import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { startOfMonth } from '../../shared/utils/dates.js';
import { num, round2, sum } from '../../shared/utils/money.js';
import { cashInHand } from './cash.engine.js';

/** ATM withdrawals and deposits move money between the bank and the pocket. They are not spending. */
const cashRows = (userId: string) => ({
  userId,
  isDemo: false,
  status: 'COMPLETED',
  OR: [{ paymentMethod: 'CASH' }, { type: 'TRANSFER' as const, category: { in: ['CASH_WITHDRAWAL', 'CASH_DEPOSIT'] } }],
});

export class CashService {
  static async overview(userId: string) {
    const rows = await prisma.transaction.findMany({
      where: cashRows(userId),
      select: { id: true, title: true, type: true, category: true, amount: true, date: true },
      orderBy: { date: 'desc' },
    });
    const moves = rows.map((r) => ({ ...r, amount: num(r.amount) }));
    const monthStart = startOfMonth(new Date());
    return {
      /** Below zero means more cash was spent than ONE knew about. */
      inHand: cashInHand(moves),
      spentThisMonth: sum(moves.filter((m) => m.type === 'EXPENSE' && m.date >= monthStart).map((m) => m.amount)),
      withdrawnThisMonth: sum(
        moves.filter((m) => m.category === 'CASH_WITHDRAWAL' && m.date >= monthStart).map((m) => m.amount)
      ),
      recent: moves.slice(0, 10),
    };
  }

  /** The member counted their cash. The difference is stored as a transfer, never as spending. */
  static async count(userId: string, amount: number) {
    const { inHand } = await this.overview(userId);
    const difference = round2(amount - inHand);
    if (difference !== 0) {
      await EventBus.transaction((tx) =>
        tx.transaction.create({
          data: {
            userId,
            title: 'Cash counted',
            amount: Math.abs(difference),
            type: 'TRANSFER',
            category: difference > 0 ? 'CASH_COUNTED_UP' : 'CASH_COUNTED_DOWN',
            paymentMethod: 'CASH',
            source: 'MANUAL',
          },
        })
      );
    }
    return this.overview(userId);
  }
}
