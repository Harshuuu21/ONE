import { route } from '../../shared/utils/route.js';
import { UserService } from './user.service.js';

export const UserController = {
  getProfile: route((req) => UserService.getProfile(req.user!.id), 'Profile retrieved'),
  updateProfile: route((req) => UserService.updateProfile(req.user!.id, req.body), 'Profile updated'),
  deleteAccount: route((req) => UserService.deleteAccount(req.user!.id), 'Account deleted'),
};
