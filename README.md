# KOKOMI

KOKOMI is a career workspace for reviewing job links, researching publicly available hiring contacts, drafting outreach, and tracking applications.

## Local development

1. Use Node.js 22.20 or newer and install dependencies with `npm ci`.
2. Copy `.env.example` to `.env`. Set `DATABASE_URL` to the pooled Neon connection and `DATABASE_URL_UNPOOLED` to the direct connection. Set the four `AWS_*` variables to the Neon Object Storage values.
3. Set `GEMINI_API_KEY` for chat. Set `SERPAPI_API_KEY`, `SNOV_CLIENT_ID`, and `SNOV_CLIENT_SECRET` for the optional search and contact integrations.
4. For Gmail sending, add `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, and `AUTH_SECRET`. Add `http://localhost:3000/api/gmail/callback` and `https://<your-domain>/api/gmail/callback` as authorized redirect URIs in Google Cloud, enable the Gmail API, and configure the OAuth consent screen/test users for the `gmail.send` scope. Gmail tokens are encrypted with `AUTH_SECRET` before being stored. Users must approve each message before KOKOMI sends it.
5. For a new, empty database, run `npx prisma migrate deploy`.
6. Start the app with `npm run dev`.

For local development without Neon connectivity, stop any existing Next.js dev server and run `npm run dev:local`. This starts a persistent local PostgreSQL instance, applies migrations, and starts KOKOMI. Local data stays in `.local-postgres/`. Press Ctrl+C to stop both processes. The local database is separate from Neon and is not deployed to Vercel. Run `npm run dev:local -- --check` to verify a local chat database write.

The initial migration creates KOKOMI's tables. If the database already contains KOKOMI tables, review its schema and migration history before applying it. Existing local SQLite data is not copied automatically.

## Vercel

Add the same environment variables in the Vercel project. The build command is `npm run build`. Apply the Prisma migration to the intended database before using the deployed app. Neon’s private `kokomi-resumes` bucket stores uploaded PDFs.

The `prebuild` script runs `prisma migrate deploy` during Vercel production builds only. Use `npm run build` as the Vercel build command so npm runs this step. Preview and local builds skip migrations. Production requires `DATABASE_URL_UNPOOLED` to be reachable from the build environment.

`vercel.json` sets the build command in the repository so a dashboard override cannot skip the migration step.

Candidate profiles, conversations, applications, saved opportunities, and recruiter dossiers are associated with authenticated users in PostgreSQL. Browser-only outreach drafts and workspace settings are stored under a key derived from that user's profile ID and do not sync between devices. Existing PDFs on local disk are not uploaded automatically.

The optional Chrome extension in `extension/` can capture a LinkedIn description visible to the signed-in user after they click its button. It does not access LinkedIn credentials or cookies. See [extension/README.md](extension/README.md) for local installation.

## Checks

Run `npm test` and `npx tsc --noEmit`. The PostgreSQL persistence test runs when `TEST_DATABASE_URL` points to a separate, migrated test database.

Run `npm run test:neon` to check the database and upload, download, and remove a temporary object from the configured bucket.
