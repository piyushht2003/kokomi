const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { PrismaClient } = require('@prisma/client');

require.extensions['.ts'] = (module, filename) => {
  const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }
  }).outputText;
  module._compile(js, filename);
};
const { generateConversation, AiServiceError } = require('../src/lib/ai/conversation-service.ts');

test('streams Gemini text across fragmented SSE events', async () => {
  const oldFetch = global.fetch, oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test';
  let body;
  const event = (text) => 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }) + '\n\n';
  const bytes = new TextEncoder().encode(event('Hello ') + event('there'));
  global.fetch = async (_url, options) => {
    body = JSON.parse(options.body);
    return new Response(new ReadableStream({ start(controller) {
      controller.enqueue(bytes.slice(0, 17));
      controller.enqueue(bytes.slice(17, 51));
      controller.enqueue(bytes.slice(51));
      controller.close();
    } }));
  };
  try {
    const chunks = [];
    const result = await generateConversation({
      messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }, { role: 'user', content: 'Again' }],
      context: { candidate: { skills: ['React'] } }, onText: (delta) => chunks.push(delta)
    });
    assert.equal(result.text, 'Hello there');
    assert.deepEqual(chunks, ['Hello ', 'there']);
    assert.equal(body.contents[1].role, 'model');
    assert.match(body.systemInstruction.parts[0].text, /React/);
  } finally {
    global.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('handles missing credentials, rate limits and provider errors', async () => {
  const oldFetch = global.fetch, oldKey = process.env.GEMINI_API_KEY;
  const messages = [{ role: 'user', content: 'Hi' }];
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(generateConversation({ messages }), (e) => e instanceof AiServiceError && e.kind === 'credentials');
    process.env.GEMINI_API_KEY = 'test';
    global.fetch = async () => new Response('', { status: 429 });
    await assert.rejects(generateConversation({ messages }), (e) => e.kind === 'rate_limit');
    global.fetch = async () => new Response('', { status: 503 });
    await assert.rejects(generateConversation({ messages }), (e) => e.kind === 'unavailable');
    global.fetch = async () => { throw new Error('offline'); };
    await assert.rejects(generateConversation({ messages }), (e) => e.kind === 'unavailable');
  } finally {
    global.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('accepts function declarations and returns structured calls', async () => {
  const oldFetch = global.fetch, oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test';
  let body;
  global.fetch = async (_url, options) => {
    body = JSON.parse(options.body);
    return Response.json({ candidates: [{ content: { parts: [{ functionCall: { name: 'inspect_job', args: { id: '123' } } }] } }] });
  };
  try {
    const result = await generateConversation({
      messages: [{ role: 'user', content: 'Inspect this job' }],
      tools: [{ name: 'inspect_job', description: 'Inspect a job', parameters: { type: 'OBJECT', properties: { id: { type: 'STRING' } } } }]
    });
    assert.equal(body.tools[0].functionDeclarations[0].name, 'inspect_job');
    assert.deepEqual(result.toolCalls, [{ name: 'inspect_job', args: { id: '123' } }]);
  } finally {
    global.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
  }
});

test('persists and reopens chat history in an isolated SQLite database', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kokomi-chat-test-'));
  const url = 'file:' + path.join(dir, 'chat.db').replace(/\\/g, '/');
  let client = new PrismaClient({ datasourceUrl: url });
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain) {
    if (request === '@/lib/db') return { get prisma() { return client; } };
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    await client.$executeRawUnsafe('CREATE TABLE ChatConversation (id TEXT PRIMARY KEY, title TEXT NOT NULL, contextJson TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL)');
    await client.$executeRawUnsafe('CREATE TABLE ChatMessage (id TEXT PRIMARY KEY, conversationId TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, attachmentsJson TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    const service = require('../src/lib/chat/service.ts');
    const conv = await service.createChatConversation('Test');
    await service.appendChatMessage({ conversationId: conv.id, role: 'user', content: 'Hello' });
    await service.appendChatMessage({ conversationId: conv.id, role: 'assistant', content: 'Hi',
      nextContext: { lastShownJobIds: ['job-1'], focusedJobId: 'job-1' } });
    await client.$disconnect();
    client = new PrismaClient({ datasourceUrl: url });
    const reopened = await service.getChatConversationDetail(conv.id);
    assert.deepEqual(reopened.messages.map((m) => m.content).sort(), ['Hello', 'Hi'].sort());
    assert.equal(reopened.context.focusedJobId, 'job-1');
  } finally {
    Module._load = originalLoad;
    await client.$disconnect();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
