# PKHosting Backend (Phase 1)

The REST API for the PKHosting clone. It covers the Client Area, the Admin CMS and one-click Staging.
Stack: Node.js 18+, Express 4, MongoDB with Mongoose 8, and JWT auth.

## Quick start

```bash
cd backend
npm install
cp .env.example .env          # then set JWT_SECRET (and MONGO_URI if not local)
npm run seed                  # wipe + load demo data
npm run dev                   # http://localhost:5000  (or: npm start)
```

| Account | Email | Password |
|---|---|---|
| Admin | admin@pkhosting.com | Admin@123 |
| Client | user@pkhosting.com | User@123 |
| Staging basic-auth (demo) | staging | Staging@123 |

`npm run seed:destroy` clears the database without seeding.

## Folder structure

```
backend/
├── config/        env loading/validation, DB connection, shared enums (constants.js)
├── models/        User, HostingPlan, DomainExtension, Subscription,
│                  StagingEnvironment, DeploymentLog, SiteConfig
├── validators/    express-validator rule sets, one file per area
├── middleware/    auth (protect/adminOnly), validate, errorHandler, sanitize, rateLimiter
├── controllers/   auth, public, client, staging, admin (+ crudFactory for catalog CRUD)
├── routes/        one router per area, mounted in routes/index.js
├── utils/         stagingEngine, domainAvailability, ApiError, pagination, helpers
├── seed/          data.js (catalog/CMS content) + seedData.js (runner)
├── app.js         Express app (security middleware, routes, error handling)
└── server.js      boot, crash recovery, graceful shutdown
```

## Response format

```jsonc
// success
{ "success": true, "message": "optional", "data": { }, "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
// error
{ "success": false, "message": "Validation failed", "errors": [{ "field": "email", "message": "Please provide a valid email" }] }
```

Send auth as `Authorization: Bearer <token>`.

## API reference

### `/api/auth`
| Method | Path | Access | Body |
|---|---|---|---|
| POST | `/register` | public | `name, email, password, phone?` |
| POST | `/login` | public | `email, password` |
| GET | `/me` | user | |
| PATCH | `/me` | user | `name?, phone?` |
| PATCH | `/change-password` | user | `currentPassword, newPassword`. Returns a new token and revokes all old ones. |

### `/api/public`
| Method | Path | Notes |
|---|---|---|
| GET | `/plans?category=shared\|wordpress\|vps\|reseller` | active plans only |
| GET | `/plans/:slug` | e.g. `business-hosting` |
| GET | `/domains` | active TLDs with prices |
| GET | `/domains/check?domain=mystore` | checks every TLD. `mystore.pk` also returns `exactMatch`. Includes `suggestions`. |
| GET | `/site-config` | `{ config: {key:value}, sections: {hero:{...}} }` (public keys only) |

### `/api/client` (logged in)
| Method | Path | Body |
|---|---|---|
| GET | `/dashboard` | |
| GET | `/subscriptions?type=&status=` | |
| POST | `/subscriptions` | hosting: `planId, domainName, billingCycle?` · domain: `type:"domain", domainName, years?` |
| GET | `/subscriptions/:id` | |
| PATCH | `/subscriptions/:id/ssl` | `{ enabled }` |
| PATCH | `/subscriptions/:id/auto-renew` | `{ enabled }` |
| GET / POST | `/subscriptions/:id/backups` | POST: `{ label? }` |
| POST | `/subscriptions/:id/backups/:backupId/restore` | |
| DELETE | `/subscriptions/:id/backups/:backupId` | |

Checkout is mocked: a purchase activates the service straight away.

### `/api/staging` (logged in)
| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/` or `/provision` | `subscriptionId, phpVersion?, nodeVersion?, passwordProtected?, stagingPassword?` | **202**: one-click provision + clone. Returns `deploymentLogId` and one-time credentials (`password` is null if you supplied your own). |
| GET | `/` | | my staging environments |
| GET | `/:id` | | live status: `{ staging, latestLog }` (poll this) |
| PATCH | `/:id/settings` | `phpVersion?, nodeVersion?, passwordProtected?, stagingPassword?` | |
| POST | `/:id/clone` | | 202: re-sync from production |
| POST | `/:id/reset` | | 202: wipe and re-clone (also recovers `failed`) |
| POST | `/:id/deploy` | `{ confirm: true, scope?: "full"\|"files", createBackup?: true }` | 202: one-click deploy to live. `scope: "files"` leaves the live database untouched. |
| DELETE | `/:id` | | 202: tear down (logs are kept) |
| GET | `/:id/logs` | | full step logs (paginated) |
| GET | `/deployments` | `?subscriptionId=&stagingId=&action=&status=` | history summary |
| GET | `/deployments/:logId` | | one run with every step |

**Status flow:** `provisioning → cloning → ready`, then `ready → deploying → ready`. Any step can end in `failed`.
`currentAction` is non-null while a pipeline runs. A second operation started at the same time gets **409**.

**Live progress fields** (for real-time UIs: poll `GET /:id`, which returns `{ staging, latestLog }`):

| Field | Meaning |
|---|---|
| `log.totalSteps`, `log.currentStep` | step counter, e.g. 6/14 |
| `log.currentPhase` | the phase running now: `allocate`, `files`, `database`, `config`, `preflight`, `backup`, `live`, `teardown`, then `done` |
| `log.currentMessage` | the step running right now (set *before* the step executes) |
| `log.logs[]` | completed steps: `{ timestamp, level, message, phase, step }` |
| `log.options` | deploy options: `{ scope, createBackup }` |

The log is always finalised before the environment lock is released. If you see `staging.currentAction === null`, `latestLog.status` is already `success` or `failed`.

### `/api/admin` (admin only)
| Area | Endpoints |
|---|---|
| Stats | `GET /stats` |
| Plans | `GET/POST /plans`, `GET/PUT/PATCH/DELETE /plans/:id`, `PATCH /plans/:id/toggle` |
| Domains | `GET/POST /domains`, `GET/PUT/PATCH/DELETE /domains/:id`, `PATCH /domains/:id/toggle` |
| Site config | `GET /site-config`, `PUT /site-config` (bulk `{items:[{key,value}]}`, all-or-nothing; creates a missing *default* key), `PUT /site-config/:key`, `DELETE /site-config/:key`, `POST /site-config/reset` (`{keys?}`, restores defaults from `config/siteDefaults.js`) |
| Users | `GET /users?search=&role=&isActive=`, `GET /users/:id`, `PATCH /users/:id/status`, `PATCH /users/:id/role` |
| Subscriptions | `GET /subscriptions?status=&type=&userId=&search=`, `PATCH /subscriptions/:id/status` `{status, reason?}` |
| Staging | `GET /staging?status=&userId=&search=`, `GET /staging/:id`, `GET /staging/:id/logs`, `POST /staging/:id/reset` (force reset; the audit log names the admin), `GET /deployments?status=&action=&userId=&stagingId=`, `GET /deployments/:logId` |

`GET /plans` and `GET /domains` include `subscriberCount` and `activeSubscriberCount` for each item. Sending `null` clears optional fields such as `originalPricePKR`, `discountBadge`, `renewPricePKR` and `promoBadge`.
`GET /stats` returns revenue, `users.activeCustomers`, subscription breakdowns, `staging.running` and `staging.total`, `deployments.total`, `recentSubscriptions` and `recentDeployments`.

## Admin edits can't break the site

- **Plan snapshots.** Each subscription stores a copy of the plan (name, category, specs) as it was at purchase. Later renames or price changes don't affect existing customers.
- **Delete guards.** A plan or TLD that any subscription uses can't be deleted (**409**). Deactivate it instead, which hides it from the store.
- **Stable slugs.** Renaming a plan keeps its slug, so frontend URLs keep working.
- **Typed site config.** Each setting has a type (`string`, `boolean`, `url`, `json`, …), and a value of the wrong type is rejected. Settings marked `isSystem` (`heroTitle`, `supportPhone`, …) can't be deleted or retyped. A bulk update is all-or-nothing: if any value is invalid, nothing is saved.
- **Partial updates.** `PATCH /plans/:id { specs: { freeSSL: true } }` changes only that field and leaves the other specs alone.

## Staging engine

All staging logic lives in `utils/stagingEngine.js`. Each pipeline is a list of steps. The engine runs the steps in the background and writes progress to `StagingEnvironment` and a timestamped trail to `DeploymentLog`.

- **The steps are simulated.** To run real infrastructure (cPanel/WHM API, Docker, rsync, mysqldump, DNS), replace the body of `runStep()`. Controllers and models stay the same.
- **One operation at a time.** Each environment is locked with an atomic `findOneAndUpdate` on `currentAction`.
- **Crash recovery.** On startup, the server marks any pipeline that was interrupted as `failed`, so users can retry it.
- **API rate limit (.env).** `API_RATE_LIMIT_PER_15MIN` (default 3000) is the general limit per IP. Keep it high, because the dashboards poll live progress.
- **Tuning (.env).** `STAGING_STEP_DELAY_MS` sets the demo speed. `STAGING_FAILURE_RATE` (0 to 1) makes steps fail at random, to test failure handling. `STAGING_RATE_LIMIT_PER_MIN` caps staging actions per IP.
- **Several servers.** If you run more than one API instance, move the pipelines to a job queue such as BullMQ or Agenda.

## Staging demo on local Docker (Docker provider)

> **Demo on local Docker, not connected to PKHosting.** The `docker` provider runs on the developer's own computer. It does not use any PKHosting server, account or API.

The staging engine runs each pipeline step on an infrastructure provider. The provider is chosen with `STAGING_PROVIDER` and lives in `staging/providers/`:

| Provider | What it does |
|---|---|
| `simulated` (default) | Timed steps only. Used for UI demos and automated tests. |
| `docker` | Working staging for WordPress sites, as a demo on local Docker: MariaDB, plus one Apache/PHP/WordPress container per site, all on this computer. |

What the `docker` provider actually does:

| Operation | Steps |
|---|---|
| **Provision / clone** | 1. Copies the production document root.<br>2. Exports the database with `mariadb-dump --single-transaction`.<br>3. Imports it into an isolated database with its own user.<br>4. Anonymises customer emails, installs a must-use plugin that blocks outgoing email and shows a "STAGING SITE" banner, and sets `blog_public=0`.<br>5. Rewrites URLs with `wp search-replace`.<br>6. Starts the staging container.<br>7. Adds HTTP Basic Auth (the password is stored as a SHA-512 crypt hash).<br>8. Runs a health check. |
| **Deploy to live** | 1. Pre-flight checks.<br>2. Backup: SQL dump plus a files tarball, saved in `.staging-data/backups`.<br>3. Turns on WordPress maintenance mode.<br>4. Syncs files, keeping live `wp-config.php` and `.htaccess` and leaving out the staging plugin.<br>5. Merges the database, without overwriting live `wp_users` / `wp_usermeta`.<br>6. Rewrites URLs back to the live address.<br>7. Turns maintenance mode off.<br>8. Runs a health check. |
| **Reset, delete** | Wipes and rebuilds staging, or removes its container, volumes, database and user. |

Run it:

```bash
docker info                                    # Docker must be running
npm run demo:site -- demo-store.pk 8090        # create the demo "live" WordPress site in Docker (admin / DemoAdmin@123)
STAGING_PROVIDER=docker npm start              # then use this demo's Client Area → Staging & Deployments
npm run test:staging:docker                    # 25-check lifecycle test (staging/tests/docker-lifecycle.e2e.js)
npm run demo:site -- --down                    # remove all pkh-* containers, volumes and databases
```

The `demo-store.pk` subscription from the seed data maps to the production container `pkh-site-demo-store-pk`.

## Caching

| Response | `Cache-Control` |
|---|---|
| `/assets/*` (hashed JS, CSS, fonts) | `public, max-age=31536000, immutable` |
| `index.html` and SPA routes | `no-cache` (always revalidated, so new deploys show immediately) |
| Logos and favicons (not hashed) | `public, max-age=86400, stale-while-revalidate=604800` |
| `/api/public/plans`, `/domains`, `/site-config` | `public, max-age=60, s-maxage=60, stale-while-revalidate=600, stale-if-error=86400` plus an ETag |
| Every other `/api` response, including errors | `no-store` |

- **Admin edits stay instant.** After a save, the frontend refetches with `Cache-Control: no-cache`, so a cached copy can't hide the change.
- **Configuration:** cache times are set in `.env` (`PRICING_CACHE_*`). With `SERVE_FRONTEND=true` (or in production), Express serves `frontend/dist` itself.
- **Other hosts:** for Apache or LiteSpeed (cPanel), the build includes `.htaccess` files. For nginx, see `deploy/nginx.conf.example`.

## Security headers

These are set in `middleware/securityHeaders.js`, mirrored in `frontend/public/.htaccess` and `deploy/security_headers.conf`:

| Header | Value |
|---|---|
| Content-Security-Policy | `script-src 'self'` with **no** `'unsafe-inline'` or `'unsafe-eval'`. Also `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and violations reported to `/api/csp-report`. |
| Strict-Transport-Security | `max-age=63072000; includeSubDomains`. Add `preload` with `HSTS_PRELOAD=true`. |
| X-Frame-Options | `DENY` |
| Referrer-Policy | `strict-origin-when-cross-origin` |
| Permissions-Policy | Camera, microphone, geolocation, payment, USB and other unused features are disabled. `fullscreen=(self)` is allowed. |

## Security

- Passwords are hashed with bcrypt (12 rounds).
- JWTs carry a `tokenVersion`. Changing the password revokes every old token immediately.
- Suspended users are blocked on every request.
- Controllers read only validated fields (`matchedData`). A field like `role` in a request body is ignored.
- Mongo operator injection is stripped from input (`$` and `.` keys).
- helmet, a CORS whitelist (`CLIENT_URL`) and rate limits (general API, auth, staging actions) are on.
- Errors are central and consistent. Stack traces appear only outside production.
