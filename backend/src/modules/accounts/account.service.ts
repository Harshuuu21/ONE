import { prisma } from '../../config/database.js';
import { num } from '../../shared/utils/money.js';

/** Read-only balances. Accounts are added and removed through the bank linking flow. */
export class AccountService {
  static async list(userId: string) {
    const rows = await prisma.account.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    return rows.map((a) => ({ ...a, balance: num(a.balance) }));
  }
}
