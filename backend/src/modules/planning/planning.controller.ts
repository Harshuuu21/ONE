import { route } from '../../shared/utils/route.js';
import { PlanningService } from './planning.service.js';

export const PlanningController = {
  overview: route((req) => PlanningService.overview(req.user!.id), 'Plan calculated'),
  budget: route((req) => PlanningService.recommendedBudget(req.user!.id), 'Budget calculated'),
  emergencyFund: route((req) => PlanningService.emergencyFund(req.user!.id), 'Emergency fund calculated'),
  canAffordTrip: route((req) => PlanningService.canAffordTrip(req.user!.id, req.body), 'Trip affordability calculated'),
  canCreateGoal: route((req) => PlanningService.canCreateGoal(req.user!.id, req.body), 'Goal affordability calculated'),
  canLendMoney: route((req) => PlanningService.canLendMoney(req.user!.id, req.body.amount), 'Lending capacity calculated'),
};
