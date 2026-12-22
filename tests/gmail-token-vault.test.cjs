const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  module._compile(js, filename);
};

const vault = require('../src/lib/gmail/token-vault.ts');

test('Gmail tokens are encrypted at rest and decrypt with the server secret', () => {
  const oldSecret = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = 'test-only-gmail-encryption-key';
  try {
    const token = 'ya29.private-google-access-token';
    const sealed = vault.sealGmailToken(token);
    assert.notEqual(sealed, token);
    assert.equal(sealed.includes(token), false);
    assert.equal(vault.openGmailToken(sealed), token);
  } finally {
    if (oldSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = oldSecret;
  }
});

test('Gmail token decryption rejects modified ciphertext', () => {
  const oldSecret = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = 'test-only-gmail-encryption-key';
  try {
    const sealed = vault.sealGmailToken('token');
    const parts = sealed.split('.');
    parts[2] = `${parts[2][0] === 'A' ? 'B' : 'A'}${parts[2].slice(1)}`;
    assert.throws(() => vault.openGmailToken(parts.join('.')));
  } finally {
    if (oldSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = oldSecret;
  }
});
