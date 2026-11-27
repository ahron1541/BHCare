import { createHash } from 'node:crypto';
import { TokenRevocationService } from '../token-revocation.service';
import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedRequest } from '../authenticated-request';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly revocations: TokenRevocationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [context.getHandler(), context.getClass()])) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match = typeof authorization === 'string' ? /^Bearer ([^\s]+)$/i.exec(authorization) : null;
    if (!match) throw new UnauthorizedException('Authentication required.');
    let payload: { sub: number; role: User['role']; exp: number };
    try {
      payload = await this.jwt.verifyAsync(match[1]);
      if (!Number.isSafeInteger(payload.sub) || payload.sub < 1 ||
          !['Patient', 'Staff', 'Admin'].includes(payload.role) || !Number.isInteger(payload.exp)) {
        throw new Error('Invalid claims');
      }
    } catch { throw new UnauthorizedException('Invalid or expired token.'); }

    const hash = createHash('sha256').update(match[1]).digest('hex');
    if (await this.revocations.isRevoked(hash)) throw new UnauthorizedException('Invalid or expired token.');
    request.token = { hash, expiresAt: new Date(payload.exp * 1000) };

    let user: User | null;
    try {
      user = await this.users.findOne({ where: { userId: payload.sub }, select: { userId: true, role: true } });
    } catch { throw new ServiceUnavailableException('Authentication is temporarily unavailable.'); }
    if (!user || !['Patient', 'Staff', 'Admin'].includes(user.role)) {
      throw new UnauthorizedException('Invalid or expired token.');
    }
    request.user = { userId: user.userId, role: user.role };
    return true;
  }
}
