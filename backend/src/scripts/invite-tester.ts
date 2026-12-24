/** Makes INVITED_TESTERS entries with random codes: npm run tester:invite -- 9876543210 9123456780 */
import crypto from 'node:crypto';
import { OtpService } from '../modules/authentication/services/otp.service.js';

const numbers = process.argv.slice(2).map((n) => OtpService.normalizeMobile(n).slice(3));
if (numbers.length === 0) {
  console.error('Usage: npm run tester:invite -- <mobile number> [more numbers]');
  process.exitCode = 1;
} else {
  console.log(numbers.map((n) => `${n}:${crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')}`).join(','));
}
