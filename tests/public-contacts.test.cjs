const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
delete process.env.HUNTER_API_KEY;
delete process.env.SERPAPI_API_KEY;
delete process.env.GOOGLE_CSE_API_KEY;
delete process.env.GOOGLE_CSE_CX;

require.extensions['.ts'] = (module, filename) => {
  const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  module._compile(js, filename);
};
let pageHandler;
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === 'node:dns/promises') return { resolveMx: async () => [{ priority: 1, exchange: 'mail.acme.test' }] };
  if (request === '@/lib/discovery/company-trust') return { KNOWN_OFFICIAL_EMPLOYER_DOMAINS: [] };
  if (request === '@/lib/discovery/extractors') return { stripHtmlToText: (s) => s };
  if (request === '@/lib/discovery/http') return { fetchWithTimeout: (...args) => pageHandler(...args) };
  if (request === '@/lib/linkedin/url-validator') return { assertSafePublicUrl: async () => {} };
  return originalLoad.call(this, request, parent, isMain);
};
const { discoverAndValidateRecruiterEmails } = require('../src/lib/linkedin/email-discovery.ts');
const { generateLinkedInRecruiterEmail } = require('../src/lib/linkedin/email-generator.ts');
const input = () => ({
  extracted: { description: '', extractionStatus: 'retrieved_public', canonicalLinkedinUrl: 'https://linkedin.com/jobs/view/1' },
  companyIntel: { officialName: 'Acme', officialDomain: 'acme.test', officialWebsite: 'https://acme.test', officialCareerMatchUrl: '' },
  recruiters: [{ name: 'Alex Smith' }],
});
const response = (html) => ({ ok: true, text: async () => html });

test('public recruiter and company inboxes retain separate labels and sources', async () => {
  pageHandler = async (url) => response(url.endsWith('/careers') ? 'Alex Smith mailto:alex.smith@acme.test or mailto:jobs@acme.test' : '');
  const result = await discoverAndValidateRecruiterEmails(input());
  assert.equal(result.emails.length, 2);
  assert.equal(result.emails[0].recruiterName, 'Alex Smith');
  assert.equal(result.emails[0].confidenceLabel, 'Verified public source');
  assert.equal(result.emails[1].isGenericInbox, true);
  assert.equal(result.emails[1].confidenceLabel, 'Verified public source');
  assert.match(result.emails[1].mailboxVerificationNote, /Company inbox/);
});

test('unrelated addresses and manually supplied text are not verified contacts', async () => {
  pageHandler = async () => response('');
  const data = input();
  data.extracted.description = 'Other Person other.person@acme.test jobs@acme.test';
  data.extracted.extractionStatus = 'manual_input_used';
  const result = await discoverAndValidateRecruiterEmails(data);
  assert.equal(result.emails.length, 1);
  assert.equal(result.emails[0].confidenceLabel, 'Unconfirmed');
});

test('search fallback reads official pages when standard paths have no contact', async () => {
  process.env.GOOGLE_CSE_API_KEY = 'test';
  process.env.GOOGLE_CSE_CX = 'test';
  pageHandler = async (url) => {
    if (url.startsWith('https://www.googleapis.com/')) return { ok: true, json: async () => ({ items: [{ link: 'https://acme.test/early-careers' }] }) };
    return response(url.endsWith('/early-careers') ? 'Contact careers@acme.test' : '');
  };
  try {
    const result = await discoverAndValidateRecruiterEmails(input());
    assert.equal(result.emails[0].email, 'careers@acme.test');
    assert.equal(result.emails[0].confidenceLabel, 'Verified public source');
    assert.equal(result.emails[0].sourceUrl, 'https://acme.test/early-careers');
  } finally { delete process.env.GOOGLE_CSE_API_KEY; delete process.env.GOOGLE_CSE_CX; }
});

test('draft selects the requested recruiter or company inbox', () => {
  const report = { overview: { title: 'Developer', company: 'Acme' }, recruiters: [{ name: 'Alex Smith' }],
    compatibility: { matchedSkills: [] }, emails: [
      { email: 'other@acme.test', recruiterName: 'Other Person', confidenceLabel: 'Verified public source', isGenericInbox: false },
      { email: 'jobs@acme.test', recruiterName: 'Acme company inbox', confidenceLabel: 'Verified public source', isGenericInbox: true, sourceName: 'Careers', mailboxVerificationNote: 'Public' },
    ] };
  const profile = { fullName: 'Candidate', skills: [], projects: [], experience: [], education: [], experienceConfirmed: false };
  const draft = generateLinkedInRecruiterEmail({ report, profile });
  assert.equal(draft.recipientEmail, 'jobs@acme.test');
});

test('confirmed employer publication supersedes a pasted address', async () => {
  const params = input();
  params.extracted.extractionStatus = 'manual_input_used';
  params.extracted.description = 'jobs@acme.test';
  pageHandler = async url => response(url.endsWith('/careers') ? 'jobs@acme.test' : '');
  const result = await discoverAndValidateRecruiterEmails(params);
  assert.equal(result.emails[0].sourceUrl, 'https://acme.test/careers');
  assert.equal(result.emails[0].confidenceLabel, 'Verified public source');
});

test('draft omits unconfirmed addresses and ranks confirmed projects by relevant skills', () => {
  const report = { overview: { title: 'Developer', company: 'Acme' }, recruiters: [{ name: 'Alex Smith' }],
    compatibility: { matchedSkills: ['React', 'Rust'] }, emails: [
      { email: 'alex@acme.test', recruiterName: 'Alex Smith', confidenceLabel: 'Unconfirmed' }
    ] };
  const profile = { fullName: 'Candidate', skills: [{name:'React', confirmed:true}], experience: [], education: [],
    projects: [{ name: 'Other', confirmed:true, technologies: ['Java'] }, { name:'Showcase', confirmed:true, technologies:['React'] }] };
  const draft = generateLinkedInRecruiterEmail({ report, profile, tone: 'professional' });
  assert.equal(draft.recipientEmail, '');
  assert.match(draft.body, /Showcase/);
  assert.doesNotMatch(draft.body, /Rust|attached|Other/);
});
