import EmbeddedPostgres from 'embedded-postgres';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = resolve('.local-postgres');
const data = resolve(root, 'data-utf8');
const passwordFile = resolve(root, 'password');
const port = 55432;
mkdirSync(root, { recursive: true });
if (!existsSync(passwordFile)) writeFileSync(passwordFile, randomBytes(24).toString('hex'), { mode: 0o600 });
const password = readFileSync(passwordFile, 'utf8').trim();
const databaseUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
const pg = new EmbeddedPostgres({ databaseDir: data, user: 'postgres', password, port, persistent: true, initdbFlags: ['--encoding=UTF8'] });
let started = false;
let next;
let stopping = false;

async function stop(code) {
  if (stopping) return;
  stopping = true;
  if (next && next.exitCode === null) next.kill();
  if (started) await pg.stop().catch(() => {});
  process.exitCode = code;
}

process.on('SIGINT', () => { void stop(0); });
process.on('SIGTERM', () => { void stop(0); });

try {
  if (!existsSync(resolve(data, 'PG_VERSION'))) await pg.initialise();
  await pg.start();
  started = true;
  const env = { ...process.env, DATABASE_URL: databaseUrl, DATABASE_URL_UNPOOLED: databaseUrl };
  const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], { env, stdio: 'inherit' });
  if (migration.status !== 0) throw new Error('Local Prisma migration failed.');
  if (process.argv.includes('--check')) {
    const { PrismaClient } = require('@prisma/client');
    const { PrismaPg } = require('@prisma/adapter-pg');
    const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
    try {
      const conversation = await client.chatConversation.create({ data: { title: 'Local database check' } });
      await client.chatMessage.create({ data: { conversationId: conversation.id, role: 'user', content: 'Hello' } });
      await client.chatConversation.delete({ where: { id: conversation.id } });
      console.log('Local chat database write and cleanup: OK');
    } finally {
      await client.$disconnect();
    }
    await stop(0);
  } else {
    console.log('Local PostgreSQL ready. Starting KOKOMI with the local database.');
    next = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'dev'], { env, stdio: 'inherit' });
    next.on('exit', (code) => { void stop(code ?? 0); });
    next.on('error', (error) => { console.error(error.message); void stop(1); });
  }
} catch (error) {
  console.error(error.message);
  await stop(1);
}
