import { ConfigService } from '@nestjs/config';
import { DataSourceOptions } from 'typeorm';
import { entities } from './entities';

export function databaseConfig(config: ConfigService): DataSourceOptions {
  for (const key of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USERNAME']) {
    if (!config.get<string>(key)?.trim()) {
      throw new Error(`Set ${key} in backend/.env before starting BHCare.`);
    }
  }
  if (config.get<string>('DB_PASSWORD') === undefined) {
    throw new Error('Set DB_PASSWORD in backend/.env (empty only if your account has no password).');
  }
  const port = Number(config.get<string>('DB_PORT'));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535.');
  }

  return {
    type: 'mysql',
    host: config.getOrThrow<string>('DB_HOST'),
    port,
    username: config.getOrThrow<string>('DB_USERNAME'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database: config.getOrThrow<string>('DB_NAME'),
    entities,
    synchronize: false,
    dropSchema: false,
    migrationsRun: false,
    logging: false,
    connectTimeout: 10000,
  };
}
