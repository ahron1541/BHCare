import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Development simulation only: no SMS provider, network call, console log, or HTTP outbox. */
@Injectable()
export class MockSmsService {
  private readonly outbox = new Map<number, { code: string; expiresAt: number }>();

  constructor(private readonly config: ConfigService) {}

  private allowedIds(): number[] {
    return (this.config.get<string>('PASSWORD_RECOVERY_TEST_USER_IDS') ?? '')
      .split(',').filter(id => /^[1-9][0-9]*$/.test(id.trim())).map(id => Number(id.trim()));
  }

  assertEnabled(): void {
    if (this.config.get<string>('PASSWORD_RECOVERY_MODE') !== 'mock' ||
        !['development', 'test'].includes(this.config.get<string>('NODE_ENV') ?? '') ||
        this.allowedIds().length === 0) {
      throw new ServiceUnavailableException('Password recovery is unavailable.');
    }
  }

  allows(userId: number): boolean {
    this.assertEnabled();
    return this.allowedIds().includes(userId);
  }

  send(userId: number, code: string, expiresAt: Date): void {
    if (!this.allows(userId)) throw new ServiceUnavailableException('Password recovery is unavailable.');
    for (const [id, message] of this.outbox) {
      if (message.expiresAt <= Date.now()) this.outbox.delete(id);
    }
    this.outbox.set(userId, { code, expiresAt: expiresAt.getTime() });
  }

  /** In-process test harness only. Never expose this through a controller. */
  takeCodeForTesting(userId: number): string | undefined {
    this.assertEnabled();
    if (this.config.get<string>('NODE_ENV') !== 'test') {
      throw new ServiceUnavailableException('Test outbox is unavailable.');
    }
    const message = this.outbox.get(userId);
    this.outbox.delete(userId);
    return message && message.expiresAt > Date.now() ? message.code : undefined;
  }
}
