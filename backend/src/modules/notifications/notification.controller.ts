import { param, route } from '../../shared/utils/route.js';
import { NotificationService } from './notification.service.js';

export const NotificationController = {
  list: route(
    (req) => NotificationService.list(req.user!.id, { unreadOnly: req.query.unread === 'true' }),
    'Notifications retrieved'
  ),
  markRead: route((req) => NotificationService.markRead(req.user!.id, param(req, 'id')), 'Notification marked as read'),
  markAllRead: route((req) => NotificationService.markAllRead(req.user!.id), 'All notifications marked as read'),
};
