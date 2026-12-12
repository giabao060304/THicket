import type { PoolConfig } from 'pg';
import { ConfigurationExceptions } from '../common/exceptions/configuration.exceptions';

export function getDatabaseOptions(): PoolConfig {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !URL.canParse(connectionString)) {
    throw ConfigurationExceptions.invalidDatabaseUrl();
  }

  const url = new URL(connectionString);
  const { protocol, hostname, pathname } = url;
  if (
    (protocol !== 'postgres:' && protocol !== 'postgresql:') ||
    !hostname ||
    pathname.length <= 1
  ) {
    throw ConfigurationExceptions.invalidDatabaseTarget();
  }

  const isNeon = hostname.endsWith('.neon.tech');
  if (isNeon) {
    url.searchParams.set('sslmode', 'verify-full');
  }

  return {
    connectionString: isNeon ? url.toString() : connectionString,
    connectionTimeoutMillis: isNeon ? 15_000 : 5_000,
    enableChannelBinding: isNeon,
  };
}

export function getMigrationDatabaseUrl(): string | undefined {
  return process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
}
