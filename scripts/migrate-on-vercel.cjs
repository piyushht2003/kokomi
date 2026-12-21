const { spawnSync } = require('node:child_process');

// Local and preview builds must not modify the production database.
if (process.env.VERCEL_ENV !== 'production') {
  console.log('Skipping database migrations outside Vercel production.');
  process.exit(0);
}

if (!process.env.DATABASE_URL_UNPOOLED) {
  console.error('DATABASE_URL_UNPOOLED is required for production migrations.');
  process.exit(1);
}

console.log('Applying Prisma migrations to the configured production database.');
const result = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
  stdio: 'inherit',
  env: process.env,
});
if (result.error) console.error('Could not start Prisma migration:', result.error.message);
process.exit(result.status ?? 1);
