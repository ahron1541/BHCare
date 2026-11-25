import { User } from '../users/entities/user.entity';

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  user?: { userId: number; role: User['role'] };
}
