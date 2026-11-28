import assert from 'assert';
import {
  extractToken,
  verifyAndPopulateUser,
  requireAuth,
  optionalAuth,
  requireRole,
  requirePermission,
  requireOwnership,
  requireStepUp,
} from '../../middleware/authMiddleware.js';
import { SessionService } from './services/session.service.js';
import { AuditService } from './services/audit.service.js';
import { AuthenticatedRequest, UserRole, Permission, ROLE_PERMISSIONS } from '../../shared/types/index.js';
import { UnauthorizedError, ForbiddenError } from '../../shared/errors/index.js';

async function runAuthSecurityTests() {
  console.log('=== STARTING INDUSTRY-STANDARD AUTH & AUTHORIZATION SECURITY TESTS ===\n');

  const userId = 'usr_test_fintech_' + Date.now();
  const adminId = 'usr_admin_fintech_' + Date.now();

  // -------------------------------------------------------------
  // Test 1: Session Creation & JWT Verification
  // -------------------------------------------------------------
  console.log('1. Testing Session Creation with Claims (Role, Permissions, DeviceId, SessionId)...');
  const tokens = await SessionService.createSession(userId, 'USER', '127.0.0.1', 'Mozilla/5.0');
  assert(tokens.accessToken, 'Access token should be issued');
  assert(tokens.refreshToken, 'Refresh token should be issued');

  const verifiedUser = await verifyAndPopulateUser(tokens.accessToken);
  assert.strictEqual(verifiedUser.id, userId);
  assert.strictEqual(verifiedUser.role, 'USER');
  assert(verifiedUser.sessionId, 'Session ID should be embedded in JWT');
  assert(verifiedUser.permissions?.includes('financial:read'), 'Default USER role should have financial:read');
  assert(!verifiedUser.permissions?.includes('financial:transfer'), 'Regular USER should not have financial:transfer by default');
  console.log('  ✓ Session created and claims verified with 100% integrity.');

  // -------------------------------------------------------------
  // Test 2: Dual Transport Extraction (Bearer Header vs Cookie)
  // -------------------------------------------------------------
  console.log('2. Testing Dual Transport Extraction (Header vs Cookie)...');
  const mockReqHeader = {
    headers: { authorization: `Bearer ${tokens.accessToken}` },
    cookies: {},
  } as unknown as AuthenticatedRequest;
  const tokenFromHeader = extractToken(mockReqHeader);
  assert.strictEqual(tokenFromHeader, tokens.accessToken, 'Token should be extracted from Authorization header');

  const mockReqCookie = {
    headers: {},
    cookies: { one_access_token: tokens.accessToken },
  } as unknown as AuthenticatedRequest;
  const tokenFromCookie = extractToken(mockReqCookie);
  assert.strictEqual(tokenFromCookie, tokens.accessToken, 'Token should be extracted from secure cookie');

  const mockReqBoth = {
    headers: { authorization: `Bearer ${tokens.accessToken}` },
    cookies: { one_access_token: 'cookie_token_fallback' },
  } as unknown as AuthenticatedRequest;
  assert.strictEqual(extractToken(mockReqBoth), tokens.accessToken, 'Authorization header should take precedence');
  console.log('  ✓ Dual transport extraction verified.');

  // -------------------------------------------------------------
  // Test 3: Role-Based Access Control (RBAC) Guard
  // -------------------------------------------------------------
  console.log('3. Testing Role-Based Access Control (RBAC)...');
  const adminTokens = await SessionService.createSession(adminId, 'ADMIN', '127.0.0.1', 'AdminDevice');
  const verifiedAdmin = await verifyAndPopulateUser(adminTokens.accessToken);

  const adminReq = { user: verifiedAdmin, headers: {}, ip: '127.0.0.1' } as unknown as AuthenticatedRequest;
  const userReq = { user: verifiedUser, headers: {}, ip: '127.0.0.1' } as unknown as AuthenticatedRequest;

  // Admin access to admin route
  let adminPassed = false;
  requireRole('ADMIN')(adminReq, {} as any, (err?: any) => {
    if (!err) adminPassed = true;
  });
  assert(adminPassed, 'ADMIN user should be allowed to access ADMIN routes');

  // Regular user access to admin route (must be rejected with 403 Forbidden)
  let userBlockedWithForbidden = false;
  requireRole('ADMIN')(userReq, {} as any, (err?: any) => {
    if (err instanceof ForbiddenError) userBlockedWithForbidden = true;
  });
  assert(userBlockedWithForbidden, 'USER role must be blocked from ADMIN route with ForbiddenError (403)');
  console.log('  ✓ RBAC guard verified: ADMIN granted, USER blocked.');

  // -------------------------------------------------------------
  // Test 4: Permission-Based Access Control (PBAC) Guard
  // -------------------------------------------------------------
  console.log('4. Testing Permission-Based Access Control (PBAC)...');
  // Regular user has 'financial:read'
  let readAllowed = false;
  requirePermission('financial:read')(userReq, {} as any, (err?: any) => {
    if (!err) readAllowed = true;
  });
  assert(readAllowed, 'USER should have financial:read permission');

  // Regular user lacks 'financial:transfer'
  let transferBlocked = false;
  requirePermission('financial:transfer')(userReq, {} as any, (err?: any) => {
    if (err instanceof ForbiddenError) transferBlocked = true;
  });
  assert(transferBlocked, 'USER lacking financial:transfer must be rejected with ForbiddenError (403)');

  // ADMIN bypasses specific permission requirements
  let adminBypass = false;
  requirePermission('financial:transfer')(adminReq, {} as any, (err?: any) => {
    if (!err) adminBypass = true;
  });
  assert(adminBypass, 'ADMIN should bypass or satisfy high-privilege permissions');
  console.log('  ✓ PBAC guard verified.');

  // -------------------------------------------------------------
  // Test 5: Attribute-Based Ownership Guard (ABAC / IDOR Protection)
  // -------------------------------------------------------------
  console.log('5. Testing Attribute-Based Ownership Guard (ABAC / Anti-IDOR)...');
  const ownerReq = {
    user: verifiedUser,
    params: { userId: verifiedUser.id },
    headers: {},
    ip: '127.0.0.1',
  } as unknown as AuthenticatedRequest;

  let ownerPassed = false;
  requireOwnership((req) => req.params.userId)(ownerReq, {} as any, (err?: any) => {
    if (!err) ownerPassed = true;
  });
  assert(ownerPassed, 'Resource owner must be permitted to access own resource');

  const attackerReq = {
    user: verifiedUser,
    params: { userId: 'victim_user_999' },
    headers: {},
    ip: '127.0.0.1',
  } as unknown as AuthenticatedRequest;

  let attackerBlocked = false;
  requireOwnership((req) => req.params.userId)(attackerReq, {} as any, (err?: any) => {
    if (err instanceof ForbiddenError) attackerBlocked = true;
  });
  assert(attackerBlocked, 'Attacker attempting IDOR on different userId must be blocked with 403');

  const adminCrossReq = {
    user: verifiedAdmin,
    params: { userId: 'victim_user_999' },
    headers: {},
    ip: '127.0.0.1',
  } as unknown as AuthenticatedRequest;

  let adminCrossAllowed = false;
  requireOwnership((req) => req.params.userId, true)(adminCrossReq, {} as any, (err?: any) => {
    if (!err) adminCrossAllowed = true;
  });
  assert(adminCrossAllowed, 'ADMIN with adminBypass=true should be permitted cross-tenant access');
  console.log('  ✓ ABAC anti-IDOR guard verified.');

  // -------------------------------------------------------------
  // Test 6: Step-Up Authentication Guard (MFA / Recent Auth Requirement)
  // -------------------------------------------------------------
  console.log('6. Testing Step-Up Authentication Guard for High-Stakes Operations...');
  const freshAuthReq = {
    user: {
      ...verifiedUser,
      authTime: Math.floor(Date.now() / 1000) - 30, // 30 seconds ago
    },
    headers: {},
    ip: '127.0.0.1',
  } as unknown as AuthenticatedRequest;

  let freshPassed = false;
  requireStepUp(300)(freshAuthReq, {} as any, (err?: any) => {
    if (!err) freshPassed = true;
  });
  assert(freshPassed, 'Fresh session (<300s) should satisfy Step-Up check');

  const staleAuthReq = {
    user: {
      ...verifiedUser,
      authTime: Math.floor(Date.now() / 1000) - 600, // 10 minutes ago
    },
    headers: {},
    ip: '127.0.0.1',
  } as unknown as AuthenticatedRequest;

  let staleBlocked = false;
  requireStepUp(300)(staleAuthReq, {} as any, (err?: any) => {
    if (err instanceof ForbiddenError) {
      staleBlocked = true;
      assert.strictEqual((err as any).details?.reauthRequired, true);
    }
  });
  assert(staleBlocked, 'Stale session (>300s) must trigger re-auth requirement');
  console.log('  ✓ Step-Up authentication guard verified.');

  // -------------------------------------------------------------
  // Test 7: RFC 6819 Refresh Token Rotation (RTR)
  // -------------------------------------------------------------
  console.log('7. Testing RFC 6819 Refresh Token Rotation...');
  const rotatedTokens = await SessionService.rotateSession(tokens.refreshToken, '127.0.0.1', 'Mozilla/5.0');
  assert(rotatedTokens.accessToken, 'Rotated access token must be issued');
  assert(rotatedTokens.refreshToken, 'Rotated refresh token must be issued');
  assert.notStrictEqual(rotatedTokens.refreshToken, tokens.refreshToken, 'Old refresh token must be replaced');
  console.log('  ✓ Refresh token rotation verified.');

  // -------------------------------------------------------------
  // Test 8: RFC 6819 Token Reuse Detection & Global Invalidation
  // -------------------------------------------------------------
  console.log('8. Testing RFC 6819 Token Reuse Detection (Replay Attack Defense)...');
  let reuseDetected = false;
  try {
    // Attempt to present the already-consumed old refresh token!
    await SessionService.rotateSession(tokens.refreshToken, '127.0.0.1', 'AttackerAgent/1.0');
  } catch (err: any) {
    if (err instanceof UnauthorizedError) {
      reuseDetected = true;
    }
  }
  assert(reuseDetected, 'Replaying a consumed refresh token must throw UnauthorizedError');

  // Verify that ALL sessions for this user were invalidated as a consequence of the reuse attack
  let userSessionInvalidated = false;
  try {
    // Even the legitimately rotated token should now be revoked because of reuse detection!
    await SessionService.rotateSession(rotatedTokens.refreshToken, '127.0.0.1', 'Mozilla/5.0');
  } catch (err: any) {
    if (err instanceof UnauthorizedError) {
      userSessionInvalidated = true;
    }
  }
  assert(userSessionInvalidated, 'Token reuse detection must globally revoke all sessions in the user family');
  console.log('  ✓ RFC 6819 Token Reuse Detection verified: all user sessions revoked upon replay.');

  // -------------------------------------------------------------
  // Test 9: Active Session Revocation (Logout)
  // -------------------------------------------------------------
  console.log('9. Testing Active Session Revocation & Logout...');
  const newSessionTokens = await SessionService.createSession(userId, 'USER', '127.0.0.1', 'Device-B');
  const userB = await verifyAndPopulateUser(newSessionTokens.accessToken);
  assert(userB.sessionId, 'SessionId should exist');

  // Revoke session
  await SessionService.revokeSession(newSessionTokens.refreshToken);

  let revokedBlocked = false;
  try {
    await verifyAndPopulateUser(newSessionTokens.accessToken);
  } catch (err: any) {
    if (err instanceof UnauthorizedError) {
      revokedBlocked = true;
    }
  }
  assert(revokedBlocked, 'Access token belonging to a revoked session must be rejected with 401');
  console.log('  ✓ Active session revocation verified.');

  console.log('\n=== ALL 9 AUTH & AUTHORIZATION SECURITY TESTS PASSED WITH 100% SUCCESS! ===');
}

runAuthSecurityTests().catch((err) => {
  console.error('Test failure:', err);
  process.exit(1);
});
