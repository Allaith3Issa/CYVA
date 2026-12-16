import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { setTimeout } from 'node:timers/promises';
import { getDatabaseUrl } from './config/env.js';
import { Prisma, PrismaClient } from './generated/prisma/client.js';

let client: PrismaClient | undefined;

class ConfiguredSqliteAdapter extends PrismaBetterSqlite3 {
  constructor(private readonly url: string) {
    super({ url, timeout: 5000 });
  }

  override async connect() {
    const connection = await super.connect();

    try {
      await connection.executeRaw({ sql: 'PRAGMA foreign_keys = ON', args: [], argTypes: [] });

      if (this.url !== 'file::memory:') {
        const journal = await connection.queryRaw({
          sql: 'PRAGMA journal_mode = WAL',
          args: [],
          argTypes: [],
        });
        if (journal.rows[0]?.[0] !== 'wal') {
          throw new Error('SQLite could not enable WAL mode.');
        }
      }

      return connection;
    } catch (error) {
      await connection.dispose();
      throw error;
    }
  }
}

export function getPrisma(): PrismaClient {
  client ??= new PrismaClient({
    adapter: new ConfiguredSqliteAdapter(getDatabaseUrl()),
  });

  return client;
}

// Pass one replay-safe database operation or a whole retryable transaction.
export async function withSqliteRetry<T>(operation: () => Promise<T>): Promise<T> {
  for (const delay of [50, 100]) {
    try {
      return await operation();
    } catch (error) {
      if (!isSqliteContention(error)) {
        throw error;
      }
      await setTimeout(delay);
    }
  }

  return operation();
}

function isSqliteContention(error: unknown): boolean {
  if (!(error instanceof Error) || !('code' in error) || typeof error.code !== 'string') {
    return false;
  }

  if (/^(P1008|P2034|SQLITE_BUSY(?:_[A-Z]+)?)$/.test(error.code)) return true;

  // Prisma wraps adapter failures from raw SQL as P2010.
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2010') {
    return false;
  }

  const adapterError = error.meta?.driverAdapterError;
  if (typeof adapterError !== 'object' || adapterError === null || !('cause' in adapterError)) {
    return false;
  }

  const cause = adapterError.cause;
  return (
    typeof cause === 'object' && cause !== null && 'kind' in cause && cause.kind === 'SocketTimeout'
  );
}

export async function disconnectPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = undefined;
  }
}
