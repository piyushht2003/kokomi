const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  module._compile(js, filename);
};
const { findSnovRecruiterEmails } = require('../src/lib/linkedin/snov.ts');

test('Snov suggestions use the named-person endpoint and discard invalid results', async () => {
  const oldFetch = global.fetch;
  const oldId = process.env.SNOV_CLIENT_ID;
  const oldSecret = process.env.SNOV_CLIENT_SECRET;
  process.env.SNOV_CLIENT_ID = 'test-id';
  process.env.SNOV_CLIENT_SECRET = 'test-secret';
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push(String(url));
    if (String(url).includes('/oauth/')) return Response.json({ access_token: 'token', expires_in: 3600 });
    if (String(url).endsWith('/start')) {
      assert.equal(JSON.parse(options.body).rows[0].domain, 'acme.test');
      return Response.json({ data: { task_hash: 'task' } });
    }
    return Response.json({ status: 'completed', data: [
      { people: 'Alex Smith', result: [{ email: 'Alex@acme.test', smtp_status: 'valid' }] },
      { people: 'Jane Doe', result: [{ email: 'jane@acme.test', smtp_status: 'not_valid' }] }
    ] });
  };
  try {
    assert.deepEqual(await findSnovRecruiterEmails(['Alex Smith', 'Jane Doe'], 'acme.test'),
      [{ name: 'Alex Smith', email: 'alex@acme.test' }]);
    await findSnovRecruiterEmails(['Alex Smith'], 'acme.test');
    assert.equal(calls.filter((url) => url.includes('/oauth/')).length, 1);
  } finally {
    global.fetch = oldFetch;
    if (oldId === undefined) delete process.env.SNOV_CLIENT_ID; else process.env.SNOV_CLIENT_ID = oldId;
    if (oldSecret === undefined) delete process.env.SNOV_CLIENT_SECRET; else process.env.SNOV_CLIENT_SECRET = oldSecret;
  }
});

test('missing credentials and malformed domains do not initiate requests', async () => {
  const oldId = process.env.SNOV_CLIENT_ID;
  delete process.env.SNOV_CLIENT_ID;
  try {
    assert.deepEqual(await findSnovRecruiterEmails(['Alex Smith'], 'acme.test'), []);
    assert.deepEqual(await findSnovRecruiterEmails(['Alex Smith'], 'invalid'), []);
  } finally {
    if (oldId !== undefined) process.env.SNOV_CLIENT_ID = oldId;
  }
});
