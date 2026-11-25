import { SetMetadata } from '@nestjs/common';
import { User } from '../../users/entities/user.entity';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: User['role'][]) => SetMetadata(ROLES_KEY, roles);
