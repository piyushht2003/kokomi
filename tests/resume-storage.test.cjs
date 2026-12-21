const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  module._compile(output, filename);
};
const storage = require('../src/lib/resume/storage.ts');

test('local resume files round-trip using the stored location', async () => {
  const originalDirectory = process.cwd();
  const originalDriver = process.env.RESUME_STORAGE_DRIVER;
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kokomi-storage-test-'));
  process.chdir(directory);
  process.env.RESUME_STORAGE_DRIVER = 'local';
  try {
    const pdf = Buffer.from('%PDF-test');
    const saved = await storage.saveResumeFile(pdf);
    assert.match(saved.storagePath, /^local:\/\/resumes\//);
    assert.deepEqual(await storage.readResumeFile(saved.storedName, saved.storagePath), pdf);
    await storage.deleteResumeFile(saved.storedName, saved.storagePath);
    assert.equal(await storage.readResumeFile(saved.storedName, saved.storagePath), null);
    assert.equal(await storage.readResumeFile('../outside.pdf', saved.storagePath), null);
  } finally {
    process.chdir(originalDirectory);
    if (originalDriver === undefined) delete process.env.RESUME_STORAGE_DRIVER;
    else process.env.RESUME_STORAGE_DRIVER = originalDriver;
    fs.rmdirSync(path.join(directory, 'storage', 'resumes'));
    fs.rmdirSync(path.join(directory, 'storage'));
    fs.rmdirSync(directory);
  }
});
