import { Router } from 'express';
import aaRoutes from '../modules/account-aggregator/routes/aa.routes.js';
import accountRoutes from '../modules/accounts/account.routes.js';
import assistantRoutes from '../modules/assistant/assistant.routes.js';
import authRoutes from '../modules/authentication/auth.routes.js';
import bankAccountsRoutes from '../modules/bank-accounts/bank-accounts.routes.js';
import communityRoutes from '../modules/community/community.routes.js';
import consentRoutes from '../modules/consent/consent.routes.js';
import dashboardRoutes from '../modules/dashboard/dashboard.routes.js';
import demoDataRoutes from '../modules/demo-data/demo-data.routes.js';
import eventsAdminRoutes from '../modules/events-admin/events-admin.routes.js';
import featureFlagRoutes from '../modules/feature-flags/feature-flag.routes.js';
import financialIdentityRoutes from '../modules/financial-identity/financial-identity.routes.js';
import intelligenceRoutes from '../modules/financial-intelligence/financial-intelligence.routes.js';
import goalRoutes from '../modules/goals/goal.routes.js';
import lendingRoutes from '../modules/lending/lending.routes.js';
import notificationRoutes from '../modules/notifications/notification.routes.js';
import passkeyRoutes from '../modules/passkeys/passkey.routes.js';
import planningRoutes from '../modules/planning/planning.routes.js';
import policyRoutes from '../modules/policies/policy.routes.js';
import recommendationRoutes from '../modules/recommendations/recommendation.routes.js';
import reputationRoutes from '../modules/reputation/reputation.routes.js';
import searchRoutes from '../modules/search/search.routes.js';
import settingsRoutes from '../modules/settings/settings.routes.js';
import spendingRoutes from '../modules/spending-analytics/spending.routes.js';
import captureRoutes from '../modules/capture/capture.routes.js';
import cashRoutes from '../modules/cash/cash.routes.js';
import categorizationRoutes from '../modules/spending-categorization/spending-categorization.routes.js';
import transactionRoutes from '../modules/transactions/transaction.routes.js';
import tripRoutes from '../modules/trips/trip.routes.js';
import userRoutes from '../modules/users/user.routes.js';

const router = Router();

// Identity and access
router.use('/auth/passkey', passkeyRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/settings', settingsRoutes);

// Bank linking and consent
router.use('/aa', aaRoutes);
router.use('/banks', bankAccountsRoutes);
router.use('/consents', consentRoutes);
router.use('/accounts', accountRoutes);

// Money records
router.use('/transactions', transactionRoutes);
router.use('/capture', captureRoutes);
router.use('/cash', cashRoutes);
router.use('/categorization', categorizationRoutes);
router.use('/spending', spendingRoutes);
router.use('/demo-data', demoDataRoutes);

// Engines
router.use('/financial-identity', financialIdentityRoutes);
router.use('/intelligence', intelligenceRoutes);
router.use('/planning', planningRoutes);
router.use('/recommendations', recommendationRoutes);
router.use('/reputation', reputationRoutes);

// Products
router.use('/dashboard', dashboardRoutes);
router.use('/goals', goalRoutes);
router.use('/trips', tripRoutes);
router.use('/community', communityRoutes);
router.use('/lending', lendingRoutes);
router.use('/assistant', assistantRoutes);
router.use('/search', searchRoutes);
router.use('/notifications', notificationRoutes);

// Operations
router.use('/feature-flags', featureFlagRoutes);
router.use('/policies', policyRoutes);
router.use('/admin', eventsAdminRoutes);

export default router;
