# FinTrack admin dashboard

## What the current application supports

FinTrack currently uses React/Vite and Express with MongoDB/Mongoose. The existing application has user/password authentication and manually recorded transactions. Before the admin work, user records did not include roles, subscription plans, suspension status, or activity timestamps. There was no payment provider, bank synchronization, AI provider, or error-monitoring service configured.

This implementation adds an admin-only control center with MongoDB-backed user totals, registrations, daily/monthly activity, plan assignments, transaction totals, feature events, user search, and audit history. Registration, login, and successful transaction create/update/delete operations record minimal events. Activity events contain no transaction content or credentials. Plans are account assignments only; there is no billing evidence from which to calculate revenue or paid subscribers.

## First administrator setup

1. Create an account through the normal FinTrack signup flow.
2. Stop the backend. Set `MONGO_URI`, `ADMIN_BOOTSTRAP_EMAIL` to the account email, and `ADMIN_BOOTSTRAP_PASSWORD` to a value of at least 12 characters in the backend environment.
3. Run `npm run bootstrap-admin` from `backend/`.
4. Remove the two `ADMIN_BOOTSTRAP_*` variables immediately after it succeeds.
5. Start the backend and open `/admin/login`.

The bootstrap script only promotes the existing account matching the supplied email. It does not create a public admin-registration path or change a password. Keep `JWT_SECRET` and the separate `ADMIN_JWT_SECRET` private, using different long random values. Configure `CLIENT_ORIGIN=https://fintrackbeta.netlify.app` and `FRONTEND_URL=https://fintrackbeta.netlify.app` in production; production deployments must use HTTPS for the secure admin cookie.

Admin sessions use an eight-hour, HttpOnly, Secure, SameSite=None cookie for the cross-site production frontend/backend deployment. State-changing admin requests validate their Origin against the trusted frontend origin. Every protected request checks both the JWT scope and current database role/status, so removing the role or suspending the account revokes access. Login attempts are limited per backend process and successful/failed admin logins are recorded without passwords or tokens.

`ADMIN_JWT_SECRET` is required for admin login and session verification; it is never used for normal user JWTs. Rotate it to invalidate all existing admin sessions. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`, set it in Render, and restart the service without printing or committing the value. Because Netlify and Render are on different sites, browsers with third-party-cookie restrictions may still block this architecture; the long-term solution is serving the frontend and API from subdomains of the same registrable custom domain.

## Current endpoints

- `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/session`
- `GET /api/admin/overview?days=7` (1–90 days)
- `GET /api/admin/users?page=1&limit=20&search=...&plan=Free`
- `DELETE /api/admin/users/:id`
- `GET /api/admin/audit?page=1&limit=25`
- `GET /api/admin/health`

All analytics, users, audit, and health endpoints require an active admin session. User endpoints return basic account data only.

Admin user deletion is permanent and uses a MongoDB transaction. It deletes the selected non-admin account, its transaction records, and activity events together; if the database cannot support transactions, deletion fails without committing a partial removal. Administrator and analyst accounts and the current admin are protected. Security audit history is retained for investigations, with the deleted target represented by its internal ID rather than personal account details. No account, budget, or bank-link models exist in this repository.

The admin Settings page updates the current account profile and password using the authenticated session. Password changes require the current password and matching new-password fields; new hashes are created by the existing Mongoose bcrypt save hook. Profile changes are audited without recording password values.

## Limitations and next stages

- Plus/Pro assignments are schema fields, not a billing/subscription implementation. Revenue, MRR, payment events, and paying subscriber counts remain unavailable.
- Bank linking, AI usage, alert evaluation/delivery, external error reporting, background jobs, and resource telemetry are not integrated. Their state is identified as unavailable/not configured.
- Existing users receive the schema default (`Free`) when loaded; existing transaction history is not backfilled into feature event analytics.
- Login throttling is process-local. Multi-instance deployments should use a shared rate-limit store. Activity retention, rollups, admin permission tiers, suspension actions, and alert acknowledgement/resolution need additional design before production use.
- `GET /api/admin/health` reports database connectivity and integration configuration; it is not an uptime or API error-rate monitor.

## Verification

From the repository root, run `npm run lint` and `npm run build`. From `backend/`, run `npm test` for focused admin authorization middleware tests.
