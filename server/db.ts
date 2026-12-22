import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/client.ts';

export const DB_URL = process.env.DATABASE_URL ?? 'file:./perpetua.db';
export const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: DB_URL }) });
