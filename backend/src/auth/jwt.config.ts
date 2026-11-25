import { ConfigService } from '@nestjs/config';
import { JwtModuleOptions } from '@nestjs/jwt';

export function jwtConfig(config: ConfigService): JwtModuleOptions {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret || Buffer.byteLength(secret) < 32 || secret.trim().length < 32) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes in backend/.env.');
  }
  return {
    secret,
    signOptions: { algorithm: 'HS256', expiresIn: '1h', issuer: 'bhcare', audience: 'bhcare-api' },
    verifyOptions: { algorithms: ['HS256'], issuer: 'bhcare', audience: 'bhcare-api' },
  };
}
