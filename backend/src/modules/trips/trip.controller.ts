import { param, route } from '../../shared/utils/route.js';
import { TripService } from './trip.service.js';
import { suggestionsSchema } from './trip.schema.js';

export const TripController = {
  list: route((req) => TripService.listUserTrips(req.user!.id), 'Trips retrieved'),
  suggestions: route(
    (req) => TripService.suggestions(suggestionsSchema.parse({ query: req.query }).query),
    'Destination ideas with rough cost estimates'
  ),
  create: route((req) => TripService.createTrip(req.user!.id, req.body), 'Trip created', 201),
  update: route((req) => TripService.updateTrip(req.user!.id, param(req, 'id'), req.body), 'Trip updated'),
  fund: route((req) => TripService.fundTrip(req.user!.id, param(req, 'id'), req.body.amount), 'Trip funded'),
  addExpense: route((req) => TripService.addExpense(req.user!.id, param(req, 'id'), req.body), 'Expense added', 201),
  remove: route((req) => TripService.deleteTrip(req.user!.id, param(req, 'id')), 'Trip deleted'),
};
