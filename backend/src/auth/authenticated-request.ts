import { User } from '../users/entities/user.entity';

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  token?: { hash: string; expiresAt: Date };
  user?: { userId: number; role: User['role'] };
}
