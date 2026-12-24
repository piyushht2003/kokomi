const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  module._compile(js, filename);
};
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === '@/lib/discovery/company-trust') return { KNOWN_OFFICIAL_EMPLOYER_DOMAINS: [] };
  if (request === '@/lib/discovery/extractors') return { stripHtmlToText: (s) => s.replace(/<[^>]+>/g, '') };
  if (request === '@/lib/discovery/http' || request === '@/lib/linkedin/url-validator') return {};
  if (request === '@/lib/linkedin/client-url-check')
    return originalLoad.call(this, path.join(process.cwd(), 'src/lib/linkedin/client-url-check.ts'), parent, isMain);
  return originalLoad.call(this, request, parent, isMain);
};
const { resolvePublicVacancy, parsePublicVacancies } = require('../src/lib/linkedin/vacancy-resolver.ts');
const linkedin = 'https://www.linkedin.com/jobs/view/1234567890/';
const ats = 'https://boards.greenhouse.io/acme/jobs/42';
const description = 'Build and maintain accessible web applications with the product team. '.repeat(4);
const posting = (overrides = {}) => ({
  '@type': 'JobPosting', title: 'Software Engineer', hiringOrganization: { name: 'Acme' },
  description, jobLocation: { address: { addressLocality: 'Bengaluru', addressCountry: 'India' } },
  employmentType: 'FULL_TIME', ...overrides
});
const html = (...records) => '<script type="application/ld+json">' + JSON.stringify(records) + '</script>';
const anchor = { title: 'Software Engineer at Acme | LinkedIn', link: linkedin, snippet: 'Bengaluru, India' };
const result = (link = ats) => ({ title: 'Software Engineer', link, snippet: '' });

test('recovers an official listing explicitly linked to the LinkedIn vacancy', async () => {
  const found = await resolvePublicVacancy('1234567890', {
    search: async () => [result()],
    readPage: async () => html(posting({ sameAs: linkedin }))
  });
  assert.equal(found.title, 'Software Engineer');
  assert.equal(found.sourceUrl, ats);
  assert.equal(found.description, description);
});
test('corroborates title, employer and location against the indexed LinkedIn result', async () => {
  const found = await resolvePublicVacancy('1234567890', {
    search: async (q) => q.includes('linkedin.com') ? [anchor] : [result()],
    readPage: async () => html(posting())
  });
  assert.equal(found.company, 'Acme');
});
test('rejects mismatched or ambiguous vacancies', async () => {
  const deps = {
    search: async (q) => q.includes('linkedin.com') ? [anchor] : [result(), result(ats + '1')],
    readPage: async () => html(posting())
  };
  assert.equal(await resolvePublicVacancy('1234567890', deps), null);
  deps.readPage = async () => html(posting({ hiringOrganization: { name: 'Other' } }));
  assert.equal(await resolvePublicVacancy('1234567890', deps), null);
});
test('does not turn snippets or unavailable pages into a job description', async () => {
  assert.equal(await resolvePublicVacancy('1234567890', {
    search: async (q) => q.includes('linkedin.com') ? [anchor] : [result()],
    readPage: async () => { throw new Error('Unavailable'); }
  }), null);
  assert.deepEqual(parsePublicVacancies('<script type="application/ld+json">{bad}</script>', ats), []);
});

test('pipeline uses resolved public data before requesting manual input', async () => {
  const calls = [];
  const previousLoad = Module._load;
  const mocks = {
    '@/lib/db': { prisma: { linkedInIntelligenceDossier: { upsert: async () => {} } } },
    '@/lib/discovery/sync-engine': { upsertDiscoveredListing: async () => ({ jobId: 'job-1' }) },
    '@/lib/linkedin/compatibility': { assessLinkedInCompatibility: () => ({}) },
    '@/lib/linkedin/company-intelligence': { assessCompanyAndVacancyIntelligence: async () => ({
      officialName: 'Acme', officialWebsite: '', officialCareerMatchUrl: '', reviewSources: []
    }) },
    '@/lib/linkedin/email-discovery': { discoverAndValidateRecruiterEmails: async () => ({ emails: [], emailDiscoveryNote: 'Unavailable' }) },
    '@/lib/linkedin/recruiter-discovery': { discoverRelevantLinkedInRecruiters: async () => ({ recruiters: [], checkedSources: [], recruiterDiscoveryNote: 'Unavailable' }) },
    '@/lib/linkedin/url-validator': { validateAndResolveLinkedInJobUrl: async () => ({
      valid: true, originalUrl: linkedin, canonicalUrl: linkedin, linkedinJobId: '1234567890'
    }) },
    '@/lib/profile-service': { getFullCandidateProfile: async () => ({}) },
    '@/lib/linkedin/vacancy-resolver': { resolvePublicVacancy: async () => {
      calls.push('resolve');
      return { title: 'Software Engineer', company: 'Acme', description, location: 'Bengaluru', employmentType: 'FULL_TIME', sourceUrl: ats };
    } },
    '@/lib/linkedin/job-extractor': { extractLinkedInJobDetails: async (input) => {
      calls.push(input.manualDescription ? 'parse' : 'linkedin');
      return input.manualDescription ? {
        needsManualDescription: false, title: input.titleHint, company: input.companyHint,
        description: input.manualDescription, location: input.locationHint, limitations: [], employmentType: '',
        requiredSkills: [], preferredSkills: [], responsibilities: [], graduationBatchEligibility: []
      } : { needsManualDescription: true, accessNote: 'Restricted', limitations: [] };
    } }
  };
  Module._load = function(request, parent, isMain) {
    return Object.hasOwn(mocks, request) ? mocks[request] : previousLoad.call(this, request, parent, isMain);
  };
  try {
    const { runLinkedInIntelligencePipeline } = require('../src/lib/linkedin/intelligence-pipeline.ts');
    const outcome = await runLinkedInIntelligencePipeline({ url: linkedin });
    assert.equal(outcome.status, 'completed');
    assert.equal(outcome.report.vacancySourceUrl, ats);
    assert.equal(outcome.report.overview.description, description);
    assert.equal(outcome.report.extractionStatus, 'retrieved_public');
    assert.deepEqual(calls, ['linkedin', 'resolve', 'parse']);
  } finally { Module._load = previousLoad; }
});

test('resolves indexed slug links and city aliases but rejects conflicting or expired records', async () => {
  const slug = { ...anchor, title: 'Acme hiring Software Engineer in Bangalore, India | LinkedIn', link: linkedin.replace('view/', 'view/engineer-at-acme-') };
  const resolve = overrides => resolvePublicVacancy('1234567890', {
    search: async q => q.startsWith('site:') ? [slug] : q.includes('linkedin.com') ? [] : [result()],
    readPage: async () => html(posting(overrides))
  });
  assert.equal((await resolve({})).sourceUrl, ats);
  assert.equal(await resolve({ sameAs: linkedin.replace('1234567890', '2234567890') }), null);
  assert.equal(await resolve({ validThrough: '2020-01-01' }), null);
});
