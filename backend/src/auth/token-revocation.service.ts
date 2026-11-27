import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RevokedToken } from './entities/revoked-token.entity';

@Injectable()
export class TokenRevocationService {
  constructor(private readonly dataSource: DataSource) {}

  async isRevoked(tokenHash: string): Promise<boolean> {
    try {
      return !!await this.dataSource.getRepository(RevokedToken).findOneBy({ tokenHash });
    } catch { throw new ServiceUnavailableException('Authentication is temporarily unavailable.'); }
  }

  async revoke(tokenHash: string, expiresAt: Date): Promise<void> {
    try {
      await this.dataSource.getRepository(RevokedToken).insert({ tokenHash, expiresAt });
    } catch (error) {
      const code = (error as { driverError?: { code?: string }; code?: string }).driverError?.code ?? (error as { code?: string }).code;
      // The primary key makes concurrent logout inserts idempotent.
      if (code === 'ER_DUP_ENTRY') return;
      throw new ServiceUnavailableException('Logout is temporarily unavailable.');
    }
  }
}
