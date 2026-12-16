import { param, route } from '../../shared/utils/route.js';
import { DemoDataService } from '../demo-data/demo-data.service.js';
import { GoalService } from './goal.service.js';

export const GoalController = {
  list: route((req) => GoalService.listUserGoals(req.user!.id), 'Goals retrieved'),
  get: route((req) => GoalService.getGoal(req.user!.id, param(req, 'id')), 'Goal retrieved'),
  create: route((req) => GoalService.createGoal(req.user!.id, req.body), 'Goal created', 201),
  update: route((req) => GoalService.updateGoal(req.user!.id, param(req, 'id'), req.body), 'Goal updated'),
  contribute: route((req) => GoalService.contributeGoal(req.user!.id, param(req, 'id'), req.body), 'Contribution added'),
  remove: route((req) => GoalService.deleteGoal(req.user!.id, param(req, 'id')), 'Goal deleted'),
  regenerateDemo: route(async (req) => {
    await DemoDataService.regenerateGoals(req.user!.id);
    return GoalService.listUserGoals(req.user!.id);
  }, 'Demo goals regenerated; your own goals were not changed'),
};
