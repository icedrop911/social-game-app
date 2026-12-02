# Good Company

**Less scrolling. More being together.** A social party-game web app for friends, couples, and family.

## What's in this repository
- Responsive React + Vite interface
- Would You Rather, Truth or Dare, Most Likely To, and Never Have I Ever prompt flows
- Supabase-backed room creation/join RPC integration, player lobby, host controls, votes, prompt reports, and periodic room-state refreshes
- Skip/report affordances and family/friends/couples mode selection
- Supabase client configuration placeholder and database schema starter
- Community foundation: free email/password accounts, public member profiles, live online presence, public discussions, private one-to-one messaging, friend requests, blocking/reporting, and consent-based contact sharing

## Run locally

```bash
npm install
npm run dev
```

For a production build: `npm run build`.

## Backend and deployment status

The app is an MVP with production database hardening in progress. Supabase migrations in `supabase/migrations` cover private privileged RPCs, invoker wrappers, pinned search paths, RLS policy performance, and transactional server-side rate limits for game and community write actions.

The production database has the corresponding migrations applied. Rate limits currently use authenticated account IDs for community actions and browser-supplied client IDs for guest game actions. Because guest client IDs can be changed or spoofed, trusted IP-aware throttling at an API/edge boundary is still required before a broad public launch.

Before public launch:
- Enable Supabase leaked-password protection in Authentication password settings.
- Decide whether the self-declared date-of-birth gate is sufficient for the intended audience; it is not independent age verification. A stronger age-assurance provider requires a separate integration.
- Complete two-device/two-account end-to-end tests for room creation, joining, voting, host controls, reconnects, profiles, friend requests, messaging, blocking, and reporting.
- Implement and test a secure moderation review workflow with an admin role assigned through trusted app metadata, not user-editable profile metadata.
- Review privacy disclosures, retention, accessibility, and incident-response procedures.

A successful build or ready preview deployment does not mean gameplay and community flows have passed end-to-end tests.

To configure Supabase, copy `.env.example` to `.env.local`, add the project URL and publishable/anon key, and apply the SQL migrations in order. Never put a Supabase service-role key in client-side environment variables. For production, use a publishable key in the browser and keep privileged keys server-side only.

## Deploy

Import this repository into Vercel or Netlify. Build command: `npm run build`; output directory: `dist`. Add the Supabase project URL and publishable key to the appropriate deployment environments.

## Product notes

Working title: Good Company. Verify name availability and trademark requirements before commercial launch. The community uses Supabase Auth for member identity, Realtime Presence for online status, Realtime database changes for message updates, and row-level security for member data. Private contact values live in a separate owner-only table; a user must explicitly share selected values with a named recipient. Users can revoke those shares. Presence and typing status are ephemeral and should not be treated as permanent activity records.
