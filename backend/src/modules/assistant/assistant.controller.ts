import { route } from '../../shared/utils/route.js';
import { AssistantService } from './assistant.service.js';

export const AssistantController = {
  history: route((req) => AssistantService.history(req.user!.id), 'Messages retrieved'),
  send: route((req) => AssistantService.send(req.user!.id, req.body.content), 'Answer ready', 201),
  clear: route((req) => AssistantService.clear(req.user!.id), 'Conversation cleared'),
};
