const fs = require('node:fs');
const ts = require('typescript');
require('@next/env').loadEnvConfig(process.cwd(), true);
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }
  }).outputText;
  module._compile(output, filename);
};

const { prisma } = require('../src/lib/db.ts');
const storage = require('../src/lib/resume/storage.ts');

async function main() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('Neon Postgres connection: OK');
    await prisma.chatConversation.count();
    console.log('KOKOMI chat table: OK');
  } catch (error) {
    console.error('Neon Postgres check failed:', error.code || error.name);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }

  let name;
  try {
    const bytes = Buffer.from('KOKOMI temporary storage check');
    const saved = await storage.saveResumeFile(bytes);
    name = saved.storedName;
    const downloaded = await storage.readResumeFile(name);
    if (!downloaded || !downloaded.equals(bytes)) throw new Error('Object contents differ');
    console.log('Neon Object Storage upload and download: OK');
  } catch (error) {
    console.error('Neon Object Storage check failed:', error.code || error.name);
    process.exitCode = 1;
  } finally {
    if (name) {
      try {
        await storage.deleteResumeFile(name);
        console.log('Neon temporary object cleanup: OK');
      } catch (error) {
        console.error('Neon temporary object cleanup failed:', error.code || error.name);
        process.exitCode = 1;
      }
    }
  }
}

main().catch(() => { console.error('Neon check could not start'); process.exitCode = 1; });
