const test = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, verifyPassword } = require("../src/lib/password.mjs");

test("password hashes verify only the matching password", async () => {
  const encoded = await hashPassword("kokomi-password-123");
  assert.match(encoded, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(await verifyPassword("kokomi-password-123", encoded), true);
  assert.equal(await verifyPassword("different-password", encoded), false);
});

test("password verification rejects malformed hashes", async () => {
  assert.equal(await verifyPassword("password", "plaintext"), false);
  assert.equal(await verifyPassword("password", null), false);
});

