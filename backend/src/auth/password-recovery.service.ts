import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { randomInt } from 'node:crypto';
import { User } from '../users/entities/user.entity';
import { PasswordReset } from './entities/password-reset.entity';
import { PasswordService } from './password.service';
import { MockSmsService } from './mock-sms.service';
import { RecoveryThrottle } from './recovery-throttle';
import { ResetPasswordDto } from './dto/reset-password.dto';

const LIFETIME_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

@Injectable()
export class PasswordRecoveryService {
  constructor(private readonly dataSource: DataSource, private readonly passwords: PasswordService,
    private readonly sms: MockSmsService, private readonly throttle: RecoveryThrottle) {}

  private async lockTestUser(manager: EntityManager, phoneNumber: string): Promise<User | null> {
    // Phone numbers are not unique in Lab 04. Never guess which shared account to reset.
    const matches = await manager.find(User, {
      where: { phoneNumber }, select: { userId: true }, take: 2,
    });
    if (matches.length !== 1) return null;
    const user = await manager.findOne(User, {
      where: { userId: matches[0].userId },
      select: { userId: true, phoneNumber: true, email: true, role: true },
      lock: { mode: 'pessimistic_write' },
    });
    // Mock delivery cannot establish phone ownership. Only explicitly allowlisted fixtures qualify.
    if (!user || user.phoneNumber !== phoneNumber || user.role !== 'Patient' ||
        !user.email.toLowerCase().endsWith('@example.com') || !this.sms.allows(user.userId)) return null;
    return user;
  }

  async forgot(phoneNumber: string, clientIp: string) {
    this.sms.assertEnabled();
    this.throttle.check(clientIp);
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    // Hash even for unknown numbers, reducing timing differences without revealing the account.
    const codeHash = await this.passwords.hash(code);
    try {
      const delivery = await this.dataSource.transaction('READ COMMITTED', async manager => {
        const user = await this.lockTestUser(manager, phoneNumber);
        if (!user) return null;
        const previous = await manager.findOne(PasswordReset, {
          where: { userId: user.userId }, lock: { mode: 'pessimistic_write' },
        });
        const now = Date.now();
        // One issuance per user per ten minutes, even after use or five wrong attempts.
        if (previous && previous.expiresAt.getTime() > now) return null;
        const reset = previous ?? manager.create(PasswordReset, { userId: user.userId });
        reset.codeHash = codeHash;
        reset.expiresAt = new Date(now + LIFETIME_MS);
        reset.usedAt = null;
        reset.attempts = 0;
        await manager.save(PasswordReset, reset);
        return { userId: user.userId, expiresAt: reset.expiresAt };
      });
      if (delivery) this.sms.send(delivery.userId, code, delivery.expiresAt);
    } catch {
      throw new ServiceUnavailableException('Password recovery is temporarily unavailable.');
    }
    return { message: 'If this account is eligible, a verification code has been prepared.', delivery: 'development-mock' };
  }

  async reset(dto: ResetPasswordDto, clientIp: string) {
    this.sms.assertEnabled();
    this.throttle.check(clientIp);
    // No hash or password is ever included in an error, log, or public response.
    const passwordHash = await this.passwords.hash(dto.newPassword);
    let accepted: boolean;
    try {
      accepted = await this.dataSource.transaction('READ COMMITTED', async manager => {
        const user = await this.lockTestUser(manager, dto.phoneNumber);
        const reset = user ? await manager.findOne(PasswordReset, {
          where: { userId: user.userId },
          select: { resetId: true, userId: true, codeHash: true, expiresAt: true, usedAt: true, attempts: true },
          lock: { mode: 'pessimistic_write' },
        }) : null;
        if (!user || !reset || reset.usedAt || reset.expiresAt.getTime() <= Date.now() || reset.attempts >= MAX_ATTEMPTS) {
          await this.passwords.checkMissingUser(dto.code);
          return false;
        }
        if (!await this.passwords.verify(dto.code, reset.codeHash)) {
          reset.attempts++;
          await manager.save(PasswordReset, reset);
          // Return false so the failed-attempt update commits before the public 400 response.
          return false;
        }
        // Recheck after hashing so a code that expired during work cannot be accepted.
        if (reset.expiresAt.getTime() <= Date.now()) return false;
        await manager.update(User, { userId: user.userId }, { passwordHash });
        reset.usedAt = new Date();
        await manager.save(PasswordReset, reset);
        return true;
      });
    } catch {
      // The transaction rolls back both the password and UsedAt on an unexpected error.
      throw new ServiceUnavailableException('Password recovery is temporarily unavailable.');
    }
    if (!accepted) throw new BadRequestException('Invalid or expired verification code.');
    return { message: 'Password reset successfully.' };
  }
}
