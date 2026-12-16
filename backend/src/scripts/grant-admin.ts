/** Gives a member the ADMIN role: npm run admin:grant -- <mobile number> */
import { prisma } from '../config/database.js';
import { AuditTrail } from '../modules/audit/audit.service.js';
import { OtpService } from '../modules/authentication/services/otp.service.js';

async function main() {
  const mobile = process.argv[2];
  if (!mobile) throw new Error('Usage: npm run admin:grant -- <mobile number>');
  const user = await prisma.user.findUnique({ where: { mobileNumber: OtpService.normalizeMobile(mobile) } });
  if (!user) throw new Error('No member has that mobile number. Sign in once first.');
  await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
  await AuditTrail.record({ userId: user.id, action: 'ADMIN_GRANTED', resource: 'user', resourceId: user.id });
  console.log('Admin role granted.');
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
