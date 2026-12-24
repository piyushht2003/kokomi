const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// Compile the chat modules in memory and substitute external services.
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  module._compile(js, filename);
};
const calls = [];
const job = { id: 'job-1', title: 'Frontend Developer', company: 'Example',
  experienceRequirements: '2 years', requiredSkills: [], matchedSkills: [], missingSkills: [], relevanceScore: 60, location: 'Bengaluru',
  eligibility: { verdict: 'Potentially eligible', reasons: ['Experience needs confirmation'] } };
const profile = { experienceConfirmed: true, yearsExperience: 1, jobPreferences: { employmentTypes: [] } };
const lookup = { jobId: job.id, company: job.company, roleTitle: job.title, summaryNote: 'Public results', checkedSources: [], findings: [
  { name: 'Alex', role: 'Recruiter', email: '', confidence: 'medium', sourceLabel: 'Public page' },
  { name: 'Sam', role: 'Talent partner', email: '', confidence: 'medium', sourceLabel: 'Public page' },
] };
const dossier = { jobId: 'job-1', overview: { title: job.title, company: job.company, experienceRequirements: '2 years' },
  compatibility: { eligibilityVerdict: 'Potentially eligible', overallAssessment: 'Partial Alignment', primaryReason: 'Experience gap',
    matchedSkills: [], missingSkills: [], experienceCompatibility: 'One year below requirement', educationCompatibility: '', locationCompatibility: '' },
  recruiters: [{ name: 'Alex', designation: 'Recruiter', associationWithVacancy: 'Job poster', linkedinProfileUrl: '', evidenceSourceUrl: '', evidenceSource: 'Posting' },
    { name: 'Sam', designation: 'Talent partner', associationWithVacancy: 'Company recruiting', linkedinProfileUrl: '', evidenceSourceUrl: '', evidenceSource: 'Company' }],
  emails: [], recruiterCheckedSources: [], recruiterDiscoveryNote: '' };
const mocks = {
  '@/lib/application-assistant': { buildApplicationPrepPack: () => ({ tailoredEmailSubject: 'Subject', tailoredEmailBody: 'Dear Example Hiring Team,\nHello', interviewPrepChecklist: [{ topic: 'React' }], recruiterStatusNote: 'No contact', officialDestinationUrl: '' }) },
  '@/lib/chat/service': { computeOnboardingGaps: () => ({ unconfirmedCount: 0, missingPreferences: [] }) },
  '@/lib/current-user': { getCurrentUserId: async () => 'test-user' },
  '@/lib/db': { prisma: { discoveredJob: { findMany: async () => [] } } },
  '@/lib/discovery/query-service': { getDiscoveryWorkspaceData: async () => { calls.push('workspace'); return { opportunities: [job], exclusionSummary: { totalDiscovered: 1 } }; }, hydrateOpportunity: (r) => r },
  '@/lib/discovery/sync-engine': { runMultiSourceDiscoverySync: async () => { calls.push('sync'); return { retrievedCount: 0, sourceResults: [] }; } },
  '@/lib/discovery/recruiter-lookup': { lookupPublicRecruiterContacts: async () => { calls.push('recruiter'); return lookup; } },
  '@/lib/linkedin/email-generator': { generateLinkedInRecruiterEmail: ({ recruiterOverride }) => ({ recipientName: recruiterOverride?.name || 'Hiring team', recipientEmail: '', recipientConfidence: 'Unavailable', recipientSource: '', subject: 'Subject', body: 'Body' }) },
  '@/lib/linkedin/intelligence-pipeline': { getSavedLinkedInDossierByJobId: async (id) => id === job.id ? dossier : null,
    runLinkedInIntelligencePipeline: async () => { calls.push('inspect'); return { status: 'needs_manual_input', submittedUrl: 'url', canonicalUrl: 'url', accessNote: 'Paste description' }; } },
  '@/lib/profile-service': { getFullCandidateProfile: async () => profile },
  '@/lib/url-display': { formatCompactUrl: (s) => s },
};
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (Object.hasOwn(mocks, request)) return mocks[request];
  if (request === '@/lib/ai/conversation-service') return originalLoad.call(this, path.join(process.cwd(), 'src/lib/ai/conversation-service.ts'), parent, isMain);
  if (request.startsWith('@/lib/chat/')) return originalLoad.call(this, path.join(process.cwd(), 'src/lib/chat', request.split('/').pop() + '.ts'), parent, isMain);
  return originalLoad.call(this, request, parent, isMain);
};
const { classifyChatIntent, resolveConversationJobId } = require('../src/lib/chat/intent.ts');
const { handleChatTurn } = require('../src/lib/chat/orchestrator.ts');
const empty = () => ({ lastShownJobIds: [], focusedJobId: null, onboardingPending: false });
const focused = () => ({ ...empty(), focusedJobId: job.id, focusedLinkedinJobId: job.id, lastShownJobIds: [job.id] });

test('classifies requests and distinguishes ordinary conversation', () => {
  const cases = [
    ['Analyze this job.', 'inspect'], ['Am I eligible for this position?', 'eligibility'],
    ['Find the recruiter for this job.', 'recruiter'], ['Write an email to this recruiter.', 'email'],
    ['Prepare me for this interview.', 'interview'], ['What about the experience requirement?', 'eligibility'],
    ['Can you find someone else at this company?', 'next_recruiter'], ['Now draft an email to them.', 'email'],
    ['What is the difference between arrays and sets?', 'general'], ['Find frontend jobs in Pune', 'search'],
    ['What is a recruiter?', 'general'], ['Draft a poem', 'general'], ['Track my fitness', 'general'],
    ['I am preparing for a frontend interview', 'general'], ['What is closure in JavaScript?', 'general'],
  ];
  for (const [message, intent] of cases) assert.equal(classifyChatIntent(message), intent, message);
  assert.equal(classifyChatIntent('hello', 'draft_email'), 'email');
  assert.equal(resolveConversationJobId('the second job', undefined, { ...empty(), lastShownJobIds: ['a', 'b'] }), 'b');
});

test('dossier workflow transitions retain job and selected recruiter', async () => {
  let context = focused();
  for (const [message, expected] of [
    ['Analyze this job.', 'linkedin_intelligence'], ['Am I eligible for this position?', null],
    ['Find the recruiter for this job.', 'recruiter'], ['What about the experience requirement?', null],
    ['Can you find someone else at this company?', 'recruiter'], ['Now draft an email to them.', 'email_draft'],
    ['Prepare me for this interview.', 'interview_prep'],
  ]) {
    const result = await handleChatTurn({ message }, context, false);
    assert.equal(result.attachments[0]?.type ?? null, expected, message);
    if (message.includes('someone else')) assert.equal(result.attachments[0].lookup.findings[0].name, 'Sam');
    if (message.includes('draft an email')) assert.match(result.replyText, /draft/i);
    context = result.nextContext;
    assert.equal(context.focusedJobId, job.id);
  }
});

test('generic contacts are cached and the selected contact is used for drafting', async () => {
  calls.length = 0;
  let context = { ...empty(), focusedJobId: job.id, lastShownJobIds: [job.id] };
  let result = await handleChatTurn({ message: 'Find the recruiter for this job.' }, context, false);
  context = result.nextContext;
  result = await handleChatTurn({ message: 'Find another recruiter' }, context, false);
  assert.equal(result.attachments[0].lookup.findings[0].name, 'Sam');
  context = result.nextContext;
  result = await handleChatTurn({ message: 'Draft an email to them' }, context, false);
  assert.match(result.attachments[0].body, /Dear Sam/);
  assert.equal(calls.filter((x) => x === 'recruiter').length, 1);
});

test('missing context clarifies without selecting an unrelated job', async () => {
  calls.length = 0;
  for (const message of ['Analyze this job', 'Write an email to the recruiter', 'Prepare me for this interview']) {
    const result = await handleChatTurn({ message }, empty(), false);
    assert.match(result.replyText, /Which job/);
    assert.equal(result.attachments.length, 0);
  }
  assert.deepEqual(calls, []);
});

test('invalid actions and unselected recipients clarify without running research', async () => {
  calls.length = 0;
  const invalid = await handleChatTurn({ message: 'Do it', action: 'unknown' }, empty(), false);
  assert.match(invalid.replyText, /unavailable/);
  const context = { ...empty(), focusedJobId: job.id, lastShownJobIds: [job.id] };
  const email = await handleChatTurn({ message: 'Draft an email to them' }, context, false);
  assert.match(email.replyText, /Which recruiter/);
  const next = await handleChatTurn({ message: 'Find another recruiter' }, context, false);
  assert.match(next.replyText, /first/);
  assert.deepEqual(calls.filter((x) => x === 'recruiter'), []);
});

test('general messages and manual fallback do not initiate discovery', async () => {
  calls.length = 0;
  const saved = [process.env.OPENAI_API_KEY, process.env.GEMINI_API_KEY];
  const profileService = mocks['@/lib/profile-service'];
  const originalGetProfile = profileService.getFullCandidateProfile;
  let profileReads = 0;
  profileService.getFullCandidateProfile = async () => { profileReads += 1; return profile; };
  delete process.env.OPENAI_API_KEY; delete process.env.GEMINI_API_KEY;
  try {
    const general = await handleChatTurn({ message: 'Hello' }, focused(), false);
    assert.match(general.replyText, /not configured/);
    assert.equal(profileReads, 0);
    profileService.getFullCandidateProfile = originalGetProfile;
    const result = await handleChatTurn({ message: 'Inspect link', action: 'paste_url', url: 'https://linkedin.com/jobs/view/123' }, empty(), false);
    assert.equal(result.attachments[0].type, 'linkedin_manual_prompt');
    assert.deepEqual(calls, ['inspect']);
  } finally {
    profileService.getFullCandidateProfile = originalGetProfile;
    for (const [i, key] of ['OPENAI_API_KEY', 'GEMINI_API_KEY'].entries()) {
      if (saved[i] === undefined) delete process.env[key]; else process.env[key] = saved[i];
    }
  }
});

test('unavailable services return a retry message and preserve context', async () => {
  const context = { ...empty(), focusedJobId: job.id };
  const service = mocks['@/lib/discovery/query-service'];
  const original = service.getDiscoveryWorkspaceData;
  service.getDiscoveryWorkspaceData = async () => { throw new Error('Unavailable'); };
  try {
    const result = await handleChatTurn({ message: 'Prepare me for this interview' }, context, false);
    assert.match(result.replyText, /try again/i);
    assert.deepEqual(result.nextContext, context);
    assert.deepEqual(result.attachments, []);
  } finally { service.getDiscoveryWorkspaceData = original; }
});

test('search remains connected and does not repeat workspace retrieval', async () => {
  calls.length = 0;
  const savedOpen = process.env.OPENAI_API_KEY, savedGemini = process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY; delete process.env.GEMINI_API_KEY;
  try {
    const result = await handleChatTurn({ message: 'Find jobs' }, empty(), false);
    assert.equal(result.attachments[0].type, 'jobs');
    assert.equal(result.nextContext.focusedJobId, job.id);
    assert.equal(calls.filter((x) => x === 'workspace').length, 1);
  } finally {
    if (savedOpen !== undefined) process.env.OPENAI_API_KEY = savedOpen;
    if (savedGemini !== undefined) process.env.GEMINI_API_KEY = savedGemini;
  }
});

test('general conversation forwards recent history to the configured provider', async () => {
  const savedKey = process.env.GEMINI_API_KEY, savedFetch = global.fetch;
  process.env.GEMINI_API_KEY = 'test';
  let payload;
  global.fetch = async (_url, options) => { payload = JSON.parse(options.body); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'A response' }] } }] }) }; };
  try {
    const result = await handleChatTurn({ message: 'Explain that again' }, focused(), false, [{ role: 'assistant', content: 'Earlier answer' }]);
    assert.equal(result.replyText, 'A response');
    assert.equal(payload.contents[0].parts[0].text, 'Earlier answer');
    assert.equal(payload.contents[1].parts[0].text, 'Explain that again');
  } finally {
    global.fetch = savedFetch;
    if (savedKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = savedKey;
  }
});

test('pasted links and JD replies use the same workflow, without stale hints or recipients', async () => {
  const pipeline = mocks['@/lib/linkedin/intelligence-pipeline'];
  const original = pipeline.runLinkedInIntelligencePipeline;
  const seen = [];
  pipeline.runLinkedInIntelligencePipeline = async input => {
    seen.push(input);
    return { status: 'needs_manual_input', submittedUrl: input.url, canonicalUrl: input.url, accessNote: 'Restricted', partialTitle: 'Developer' };
  };
  try {
    const url = 'https://www.linkedin.com/jobs/view/1234567890/';
    const turn = await handleChatTurn({ message: url }, { ...focused(), lastDraftedEmail: {} }, false);
    assert.equal(turn.attachments[0].type, 'linkedin_manual_prompt');
    assert.equal(turn.nextContext.focusedJobId, null);
    assert.equal(turn.nextContext.lastDraftedEmail, null);
    const jd = 'About the job: Developer. Requirements: React and testing. Contact our recruiter and apply at https://careers.acme.test/opening';
    await handleChatTurn({ message: jd }, turn.nextContext, false);
    assert.equal(seen[1].manualDescription, jd);
    assert.equal(seen[1].url, url);
    assert.equal(seen[1].titleHint, 'Developer');
    await handleChatTurn({ message: 'Find the recruiter for linkedin.com/jobs/view/2222222.' }, turn.nextContext, false);
    assert.equal(seen[2].url, 'https://linkedin.com/jobs/view/2222222');
    assert.equal(seen[2].titleHint, undefined);
  } finally { pipeline.runLinkedInIntelligencePipeline = original; }
});

test('contact follow-ups use only the selected person and company inbox in this chat', async () => {
  const report = { ...dossier, emails: [
    { email: 'alex@acme.test', recruiterName: 'Alex', confidenceLabel: 'Verified public source' },
    { email: 'jobs@acme.test', isGenericInbox: true, sourceUrl: 'https://acme.test/jobs', confidenceLabel: 'Verified public source', mailboxVerificationNote: 'Published' }
  ] };
  const reports = new Map([[job.id, report]]);
  const result = await handleChatTurn({ message: 'their email?', reports }, { ...focused(), lastRecruiterIndex: 1 }, false);
  assert.doesNotMatch(result.replyText, /alex@/);
  assert.match(result.replyText, /Sam/);
  assert.match(result.replyText, /Company inbox.*jobs@acme.test.*acme.test\/jobs/);
  report.companyIntelligence = { vacancyClassification: 'Excluded due to serious risk' };
  const blocked = await handleChatTurn({ message: 'draft an email', reports }, focused(), false);
  assert.equal(blocked.attachments.length, 0);
  assert.match(blocked.replyText, /failed verification/);
});

test('labeled job details override stale partial metadata on a restricted listing', async () => {
  const pipeline = mocks['@/lib/linkedin/intelligence-pipeline'];
  const original = pipeline.runLinkedInIntelligencePipeline;
  let input;
  pipeline.runLinkedInIntelligencePipeline = async data => {
    input = data;
    return { status: 'needs_manual_input', submittedUrl: data.url, canonicalUrl: data.url, accessNote: 'Restricted' };
  };
  try {
    const url = 'https://www.linkedin.com/jobs/view/1234567890/';
    const message = 'Job title: Frontend Developer\nCompany: Acme\nLocation: Pune, India\nJob description: Build and maintain interfaces with React.';
    await handleChatTurn({ message }, { ...empty(), pendingManualUrl: { url, title: 'LinkedIn', company: 'Unknown' } }, false);
    assert.equal(input.titleHint, 'Frontend Developer');
    assert.equal(input.companyHint, 'Acme');
    assert.equal(input.locationHint, 'Pune, India');
    assert.equal(input.manualDescription, message);
    await handleChatTurn({ message: 'Review', url, manualDescription: message, company: 'Corrected company' }, empty(), false);
    assert.equal(input.companyHint, 'Corrected company');
  } finally { pipeline.runLinkedInIntelligencePipeline = original; }
});
