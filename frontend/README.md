# PKHosting Frontend (Phases 2 and 3)

The public website, login and register, the quick-order flow, and the Client Area with one-click staging. Stack: React 18, Vite 5, Tailwind CSS 3, Lucide icons and Axios.
All plans, prices, site text and account data come from the backend API.

## Run it

```bash
# terminal 1: backend
cd backend
npm run seed      # wipes and reloads demo data
npm run dev       # http://localhost:5000

# terminal 2: frontend
cd frontend
npm install
cp .env.example .env    # VITE_API_URL=http://localhost:5000/api
npm run dev             # http://localhost:5173
```

Demo client: `user@pkhosting.com` / `User@123`. The login page has one-click "Fill Demo" buttons.

## Routes

| Path | Access | Page |
|---|---|---|
| `/`, `/login`, `/register` | public | Marketing site and auth |
| `/dashboard` | logged in | Overview & My Services |
| `/dashboard/staging` | logged in | Staging & Deployments (add `?sub=<subscriptionId>` to focus a site) |
| `/dashboard/domains` | logged in | Domains & SSL |
| `/dashboard/backups` | logged in | Backups & Security |
| `/dashboard/billing` | logged in | Billing & Orders, with printable invoices |
| `/admin` | admin | Admin Overview (KPIs, activity feeds) |
| `/admin/plans` | admin | Hosting Plans Manager (validated editor with live card preview) |
| `/admin/domains` | admin | Domain Pricing Manager (inline editing, add TLDs) |
| `/admin/cms` | admin | Website Content CMS (live preview, reset to defaults) |
| `/admin/users` | admin | Users & Subscriptions (`?tab=subscriptions`) |
| `/admin/staging` | admin | Global Staging & Logs (live monitor, force reset) |

Non-admins who open `/admin/*` are redirected to `/dashboard`. Guests are sent to `/login`.

## Folder structure

```
src/
├── api/                 axiosClient (JWT, auto-logout), services.js (publicApi, authApi, clientApi, stagingApi)
├── context/             Auth, Site, Checkout, Toast, Dashboard (shared client-area data)
├── hooks/usePolling.js  non-overlapping interval polling (pauses when given null)
├── components/
│   ├── layout/ home/ auth/ routing/ ui/      marketing site (Phase 2)
│   └── dashboard/
│       ├── layout/      DashboardLayout, Sidebar, Topbar
│       ├── ui/          Modal, Toggle, StatusBadge, UsageBar, KpiCard, EmptyState, PageHeader
│       ├── overview/    SubscriptionCard
│       └── staging/     useStagingManager, pipelinePhases, PipelineProgress, LogTerminal,
│                        ProvisionCard, StagingEnvironmentCard, StagingModals,
│                        DeploymentLogsConsole, CredentialsBox
└── pages/dashboard/     OverviewPage, StagingPage, DomainsSslPage, BackupsPage, BillingPage
```

## How live staging progress works

1. An action (provision, clone, deploy, reset or destroy) calls the API. The API replies `202` with a `deploymentLogId`.
2. `useStagingManager` polls `GET /api/staging/:id` every second, but only while some environment has a `currentAction`. Polling stops when nothing is running.
3. Each poll returns `{ staging, latestLog }`. `PipelineProgress` renders the phase tracker from `log.currentPhase`, a spinner on `log.currentMessage` (the step running now), the step counter, the elapsed time and a terminal tail.
4. When `currentAction` becomes `null`, the run is finished (the backend finalises the log first). The page then shows a toast and refreshes the overview data and the audit console.
5. If the page is refreshed mid-pipeline, the running operation is picked up again and keeps tracking.

`DeploymentLogsConsole` shows the full audit trail, with filters and pagination. Click a run to see its complete log. While a run is in progress, the list and the open log update live.

## How an admin edit reaches the website

1. The admin saves. Input is validated twice: by a client-side mirror of the backend rules, then by the server.
2. `SiteContext.notifySiteUpdated()` reloads the public catalog in the admin's tab. A `BroadcastChannel` message tells every other open tab of the site to reload too, with no page refresh.
3. A refresh that fails never replaces good data with fallbacks; the last good data is kept.
4. An open checkout always prices from the latest catalog. If its plan gets hidden, it shows a notice and blocks payment.
5. Existing subscriptions keep their purchase-time plan snapshot, so price changes and hidden plans never change what a customer has.

## Admin edits can't break the UI

- **Fallbacks.** Missing or wrong-typed site settings fall back to the defaults in `config/fallbacks.js`, read through the safe readers in `utils/format.js`.
- **Isolation.** Each homepage section and each dashboard page is wrapped in an error boundary (`SafeSection`). If one crashes, only that part is hidden.
- **Data-driven cards.** Plan cards render from plan data alone, so new categories and specs need no code changes.
