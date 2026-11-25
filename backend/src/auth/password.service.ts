import { Injectable, OnModuleInit } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash!: string;

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hash(randomBytes(32).toString('hex'));
  }

  private derive(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
        (error, key) => error ? reject(error) : resolve(key));
    });
  }

  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await this.derive(password, salt);
    return `scrypt$32768$8$3$${salt.toString('hex')}$${key.toString('hex')}`;
  }

  async verify(password: string, hash: string): Promise<boolean> {
    const parts = hash.split('$');
    if (parts.length !== 6 || parts.slice(0, 4).join('$') !== 'scrypt$32768$8$3' ||
        !/^[a-f0-9]{32}$/.test(parts[4]) || !/^[a-f0-9]{128}$/.test(parts[5])) return false;
    const key = await this.derive(password, Buffer.from(parts[4], 'hex'));
    return timingSafeEqual(key, Buffer.from(parts[5], 'hex'));
  }

  async checkMissingUser(password: string): Promise<void> {
    // Spend the same password-hashing work for an unknown email.
    await this.verify(password, this.dummyHash);
  }
}
