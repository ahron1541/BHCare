import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { join } from 'node:path';
import { databaseConfig } from './config/database.config';

// CLI commands load backend/.env with Node's --env-file option.
export default new DataSource({
  ...databaseConfig(new ConfigService()),
  migrations: [join(__dirname, 'migrations', '*.js')],
  migrationsTableName: 'migrations',
  migrationsTransactionMode: 'none', // MySQL DDL implicitly commits.
});
