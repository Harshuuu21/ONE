import assert from 'node:assert/strict';
import { GoalService } from './goal.service.js';

async function runGoalTests() {
  console.log('=== STARTING GOALS MODULE UNIT TESTS ===\n');

  const userA = 'user_test_alpha_' + Math.random().toString(36).slice(2, 8);
  const userB = 'user_test_beta_' + Math.random().toString(36).slice(2, 8);

  // Test 1: First login for User A generates randomized goals
  console.log('1. Testing first-time goal generation for User A...');
  const goalsA = await GoalService.listUserGoals(userA);
  assert.ok(goalsA.length >= 3, 'User A should receive at least 3 goals');
  assert.ok(goalsA.every((g) => g.target > 0), 'All goals must have positive target amount');
  assert.ok(goalsA.every((g) => g.saved >= 0), 'All goals must have non-negative saved amount');
  assert.ok(goalsA.every((g) => typeof g.image === 'string' && g.image.length > 0), 'All goals must have an image');
  console.log(`  ✓ User A generated with ${goalsA.length} distinct goals: ${goalsA.map((g) => g.title).join(', ')}`);

  // Test 2: First login for User B generates DIFFERENT goals
  console.log('2. Testing first-time goal generation for User B (must be different)...');
  const goalsB = await GoalService.listUserGoals(userB);
  assert.ok(goalsB.length >= 3, 'User B should receive at least 3 goals');
  
  const titlesA = goalsA.map((g) => g.title).join('|');
  const titlesB = goalsB.map((g) => g.title).join('|');
  console.log(`  ✓ User B generated with ${goalsB.length} distinct goals: ${goalsB.map((g) => g.title).join(', ')}`);
  assert.notEqual(titlesA, titlesB, 'User A and User B should receive different sets of goals');

  // Test 3: Subsequent visit for User A reuses existing goals
  console.log('3. Testing dashboard refresh / subsequent visit for User A (no random regeneration)...');
  const refreshA = await GoalService.listUserGoals(userA);
  assert.equal(refreshA.length, goalsA.length, 'Goal count must be identical');
  assert.equal(refreshA[0].id, goalsA[0].id, 'Goal IDs must match between visits');
  console.log('  ✓ Subsequent visits reuse User A existing goals without random regeneration.');

  // Test 4: Create a custom goal
  console.log('4. Testing custom goal creation...');
  const customGoal = await GoalService.createGoal(userA, {
    title: 'Custom Startup Runway',
    targetAmount: 500000,
    currentAmount: 50000,
    category: 'Passion',
    monthly: 25000,
  });
  assert.equal(customGoal.title, 'Custom Startup Runway');
  assert.equal(customGoal.target, 500000);
  assert.equal(customGoal.saved, 50000);
  console.log('  ✓ Created custom goal successfully.');

  // Test 5: Contribute to a goal
  console.log('5. Testing contribution to a goal...');
  const updatedGoal = await GoalService.contributeGoal(userA, customGoal.id, 25000);
  assert.equal(updatedGoal.saved, 75000, 'Saved amount should increase by 25,000');
  console.log('  ✓ Contributed ₹25,000 successfully (new saved: ₹75,000).');

  // Test 6: Delete a goal
  console.log('6. Testing goal deletion...');
  await GoalService.deleteGoal(userA, customGoal.id);
  const afterDeleteA = await GoalService.listUserGoals(userA);
  assert.ok(!afterDeleteA.some((g) => g.id === customGoal.id), 'Deleted goal should no longer exist');
  console.log('  ✓ Goal deleted successfully.');

  console.log('\n=== ALL 6 GOALS MODULE TESTS PASSED WITH 100% SUCCESS! ===');
}

runGoalTests().catch((err) => {
  console.error('Goal tests failed:', err);
  process.exit(1);
});
