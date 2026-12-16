// Content for the Task 4 report. Build with:
//   node scripts/docs/build-doc.mjs scripts/docs/content/task4-monitoring-alerts.mjs
const SHOTS = 'docs/task4-monitoring-alerts/screenshots';
const EVIDENCE = 'docs/task4-monitoring-alerts/live-evidence';
const LIVE = 'docs/live-screenshots/task5';

export default {
  outDir: 'docs/task4-monitoring-alerts',
  file: 'Task4-Monitoring-and-Alerts-Report',
  title: 'Task 4: Error monitoring (Sentry) and uptime alerts, connected to the status page',
  subtitle: 'Errors reported without personal data, the team alerted when a service goes down, and the same incidents on the public status page',
  author: 'Rehan',
  date: '16 December 2026',
  headerText: 'PKHosting · Task 4 · Monitoring and alerts · local demo replica, not the live site',

  scope: [
    { b: 'Scope: ' },
    'Done in my local demo replica of pkhosting, not on the live site, because I have no access to its code or servers. The live site is unchanged. ',
    'In the demo, errors go to a local mock Sentry receiver and alerts to a local mock team-chat webhook, both inside the demo on my computer. Nothing was sent to sentry.io, Slack or any outside service.',
  ],

  summary: {
    widths: [28, 72],
    rows: [
      ['Task', 'Add error monitoring (Sentry) and uptime alerts, and connect them to the public status page.'],
      ['Live site today', 'From outside I found no browser-side Sentry on pkhosting.com: the page CSP does not allow sending to sentry.io, and none of the 18 JavaScript files on the homepage mention Sentry. The live status page says its incident log is "manually maintained". Server-side monitoring cannot be seen from outside.'],
      ['What was built in the demo', 'The real Sentry SDKs (browser and API) with all personal-data collection switched off; a crash screen that links to the status page; uptime alerts (team webhook + Sentry) when a status-page incident opens or resolves; a new "server error rate" check; an admin "Monitoring & Alerts" page.'],
      ['Real, not made up', 'Every event and alert in this report really happened on 16 Dec 2026: a deliberate browser crash, a burst of 6 deliberate server errors, the demo website stopped by me, and Docker Desktop really not running on my computer.'],
      ['Checks', [{ code: 'npm run lint' }, ': 0 errors · ', { code: 'npm run typecheck' }, ': passes · ', { code: 'npm test' }, ': 41 of 41 frontend + 35 of 35 backend · ', { code: 'npm run build' }, ': passes']],
      ['Branch / commits', [{ code: 'task4-monitoring-alerts' }, ' · code commits ', { code: '57bda2a' }, ', ', { code: 'acb70b3' }, ' · documentation in a separate commit']],
    ],
  },

  sections: [
    {
      heading: 'Goal',
      blocks: [
        { p: 'The task has three parts, and they must work together:' },
        {
          bullets: [
            [{ b: 'Error monitoring: ' }, 'when something breaks in a visitor\'s browser or on the server, the team gets the error with enough detail to fix it, without collecting customers\' personal data.'],
            [{ b: 'Uptime alerts: ' }, 'when a service stops working, the team is told straight away, and told again when it is working again.'],
            [{ b: 'Connected to the status page: ' }, 'the outage that triggers an alert is the same incident visitors see on the public status page, and a visitor who hits an error can check the status page.'],
          ],
        },
      ],
    },

    {
      heading: 'What the live site shows',
      newPage: true,
      blocks: [
        { p: 'Screenshots of https://www.pkhosting.com/status/ taken by me in December 2026 (bookmarks bar and profile picture covered), and a read-only check of the public homepage and status page.' },
        { img: `${LIVE}/live-01-status-current-checks.png`, label: 'Live site', caption: 'The live status page runs current checks for 5 services.', maxHeightIn: 3.6 },
        { img: `${LIVE}/live-02-availability-and-incidents.png`, label: 'Live site', caption: '"Historical incidents": a manually maintained log, empty. Nothing shows that outages are detected or that anyone is alerted automatically.', maxHeightIn: 3.6 },
        { img: `${EVIDENCE}/terminal-live-monitoring-signs.png`, label: 'Live site', caption: 'Read-only check (frontend/scripts/ci/live-monitoring-signs.mjs): no Sentry in the CSP, the HTML or any of the JavaScript files; no CSP report endpoint.', maxHeightIn: 3.2 },
        { h3: 'What the evidence shows' },
        {
          bullets: [
            ['There is no browser error monitoring that I can see. Even if a Sentry script were added today, the live CSP connect-src does not allow sending to sentry.io, so the browser would block it.'],
            ['The status page incident log is filled by hand, so an outage at night can be missed until someone notices and writes it up.'],
          ],
        },
        { h3: 'What cannot be known without access' },
        {
          bullets: [
            ['Whether the server (Next.js on Vercel) already reports errors somewhere, for example Vercel logs or a server-only Sentry setup.'],
            ['Whether the team already gets any uptime alerts (email, WhatsApp, an outside uptime service).'],
          ],
        },
      ],
    },

    {
      heading: 'What was built in the demo',
      newPage: true,
      blocks: [
        { h3: 'How it works' },
        {
          bullets: [
            [{ b: 'Sentry in the browser and the API: ' }, 'the official @sentry/react and @sentry/node SDKs (version 11). Both are off unless a DSN is set. In this run the DSN pointed at a mock receiver inside the demo API, which reads the real envelopes the SDK sends.'],
            [{ b: 'No personal data: ' }, 'Sentry 11 collects user info, cookies, headers, request bodies and query strings by default. All of it is switched off, and a scrubber also removes any email address or token that ends up in a message or URL. In the run below I sent the errors with a fake email, token, cookie and Authorization header; none of them reached the receiver.'],
            [{ b: 'One report per server error: ' }, 'only unexpected 5xx errors are reported (not "wrong password" or "not found"), each with its method and route.'],
            [{ b: 'Crash screen: ' }, 'if a page crashes, the visitor sees "Something went wrong on this page", a reference id (the Sentry event id), "Try again" and "Check system status".'],
            [{ b: 'New uptime check: ' }, 'the status page\'s "Client area & billing" service now also fails when the API has 5 or more server errors in 5 minutes, so an error burst becomes a status-page incident.'],
            [{ b: 'Alerts: ' }, 'when an incident opens or resolves, the team gets a message on the team-chat webhook and a Sentry message (tagged uptime). Each attempt is stored, and the public incident shows "team alerted" with the time.'],
            [{ b: 'Admin page: ' }, '"Monitoring & Alerts" shows what is switched on, every alert sent and its result, and (in the demo) the mock Sentry inbox and webhook messages.'],
          ],
        },
        { h3: 'The run on 16 Dec 2026' },
        { p: 'I ran a production build of the demo on test ports with a fresh test database (checks every 15 seconds, error window 60 seconds), then: crashed a page on purpose (15:41 PKT), sent 6 requests to a route that throws (15:42 and again at 15:51 after a restart), and stopped the demo website (15:44) and started it again. Docker Desktop was not running, so the Docker check really failed.' },
        { img: `${SHOTS}/demo-01-browser-crash-screen.png`, label: 'Demo', caption: 'The crash screen. The reference 3a225a79 is the Sentry event id the browser sent.', maxHeightIn: 3.2 },
        { img: `${SHOTS}/demo-02-status-outage-team-alerted.png`, label: 'Demo', caption: 'Public status page during the website outage: the incidents were opened automatically and each shows "team alerted" with the time. The error burst became the "high server error rate" incident, already resolved.', maxHeightIn: 7.6 },
        { img: `${SHOTS}/demo-03-admin-monitoring.png`, label: 'Demo', caption: 'Admin "Monitoring & Alerts": 14 alerts, all delivered (webhook + Sentry for each open and resolve); the mock Sentry inbox shows the browser crash, the server error with its route, and the uptime messages, all with "user data: none".', maxHeightIn: 7.6 },
        { img: `${SHOTS}/demo-04-status-after-recovery.png`, label: 'Demo', caption: 'After recovery: website outage 15:44 → 15:47 PKT (3 min), two error-rate incidents of about 1 min, all resolved automatically; the Docker incident still open because Docker really was not running.', maxHeightIn: 6.2 },
        { h3: 'Found and fixed during the run' },
        {
          bullets: [
            ['Sentry 11\'s Express integration reported route errors on its own before our error handler, and then dropped our report (with the route) as a duplicate. I switched that off, so there is exactly one report per error, with its route. The capture test now loads Sentry in the same order as the server and fails without the fix (commit acb70b3).'],
            ['In development mode React reports a render crash more than once (3 events). The production build sent exactly 1, which is what the screenshots show.'],
          ],
        },
      ],
    },

    {
      heading: 'What should change on the live site (recommendation)',
      newPage: true,
      blocks: [
        { note: 'This is a recommendation only. Nothing has been changed on the live site.' },
        {
          bullets: [
            [{ b: 'Add Sentry for Next.js ' }, '(@sentry/nextjs) for browser and server errors, with the same privacy settings as the demo: no user info, cookies, headers, bodies or query strings, plus a scrubber for emails and tokens. Check the option names against the installed Sentry version; they changed in version 11.'],
            [{ b: 'Allow it in the CSP. ' }, 'Add the Sentry ingest host to connect-src, or use Sentry\'s tunnel option so events go through pkhosting.com. This fits into the nonce-based CSP change (separate task).'],
            [{ b: 'Upload source maps at build time ' }, 'so errors show real file and line names, without making the source maps public.'],
            [{ b: 'Run uptime checks from outside the hosting ' }, '(an uptime service or a small checker on another host) every minute, for the same services the status page lists.'],
            [{ b: 'Use one incident for everything. ' }, 'When a check fails twice, open the status-page incident and alert the team (Slack, WhatsApp or email); when it passes twice, resolve it and send "working again". Staff can add a human note afterwards.'],
            [{ b: 'Alert on error spikes too. ' }, 'A burst of server errors (for example 5 in 5 minutes) should alert the team and show on the status page, because the site can answer pings while checkout fails.'],
            [{ b: 'Show a helpful crash screen ' }, 'with a reference id and a link to /status/.'],
          ],
        },
        { p: 'Which alert channel the team uses, who is on call, and the right thresholds are decisions for the PKHosting team; I cannot see them.' },
      ],
    },

    {
      heading: 'Tests and results',
      newPage: true,
      blocks: [
        {
          table: {
            head: ['Test file', 'Tests', 'What it checks'],
            widths: [36, 9, 55],
            rows: [
              [{ code: 'backend/monitoring/monitoring.test.mjs' }, '11', 'Scrubber removes user, cookies, headers, emails, tokens; all data collection off; error-rate window; alerts per channel, failures stored, "no channel" stored; alert texts; mock receiver reads envelopes.'],
              [{ code: 'backend/monitoring/sentryCapture.test.mjs' }, '1', 'Real @sentry/node, loaded before Express like the server: one event per 500 with its route, counted for the status page, no email, cookie or Bearer token.'],
              [{ code: 'backend/status/monitor.test.mjs' }, '8', 'Includes: alerts sent when an incident opens and resolves; a failing alert never stops the checks.'],
              [{ code: 'frontend/src/monitoring/monitoring.test.jsx' }, '6', 'Browser scrubber; data collection off; crash screen with reference id, "Try again" and status link; "reported" only when it really was.'],
              [{ code: 'frontend/src/pages/StatusPage.test.jsx' }, '3', 'Updated: an incident shows the "team alerted" time.'],
            ],
          },
        },
        { img: `${SHOTS}/terminal-test-frontend.png`, label: 'Output', caption: 'Frontend tests: 41 of 41 pass.', maxHeightIn: 3.4 },
        { img: `${SHOTS}/terminal-test-backend.png`, label: 'Output', caption: 'Backend tests: 35 of 35 pass. The error and stack trace in the middle is the deliberate server error the capture test sends.', maxHeightIn: 4.6 },
        { img: `${SHOTS}/terminal-lint.png`, label: 'Output', caption: 'npm run lint: 0 errors (2 warnings in older files this task did not change).', maxHeightIn: 3 },
        { img: `${SHOTS}/terminal-typecheck.png`, label: 'Output', caption: 'npm run typecheck: passes.', maxHeightIn: 2 },
        { img: `${SHOTS}/terminal-build.png`, label: 'Output', caption: 'npm run build: production build passes (output shortened). Sentry adds about 4 kB gzip to the main bundle.', maxHeightIn: 4.5 },
      ],
    },

    {
      heading: 'Limits',
      blocks: [
        {
          bullets: [
            ['This is my local demo. It proves nothing about live errors or live uptime.'],
            ['No real Sentry project or Slack/WhatsApp channel was used. The mock receivers read what the real SDKs send, but how sentry.io groups and alerts on these events was not tested.'],
            ['Sentry drops an error that repeats straight after an identical one, so the 6 identical server errors gave 1 Sentry event; all 6 still counted for the error-rate check.'],
            ['The checker runs inside the demo API, so if the API itself is down no alert can be sent. Section 4 recommends an outside checker.'],
            ['The test run used 15-second checks and a 60-second error window to save time; the defaults are 1 minute and 5 minutes.'],
          ],
        },
      ],
    },

    {
      heading: 'Commits and changed files',
      blocks: [
        {
          table: {
            head: ['Commit', 'Message'],
            widths: [16, 84],
            rows: [
              [{ code: '57bda2a' }, 'task4: Sentry error monitoring and uptime alerts, connected to the status page'],
              [{ code: 'acb70b3' }, 'task4: one Sentry report per server error, with its route; readable mock titles'],
              ['(separate)', 'task4: documentation, screenshots and the scripts that build them'],
            ],
          },
        },
        {
          table: {
            head: ['File', 'Change'],
            widths: [55, 45],
            rows: [
              [{ code: 'backend/monitoring/*' }, 'Sentry, scrubber, error rate, alerts, admin data, demo receivers (new)'],
              [{ code: 'backend/models/Alert.js, Incident.js' }, 'Stored alerts; incident alert times'],
              [{ code: 'backend/status/checks.js, monitor.js, index.js, store.js, report.js, statusLogic.js' }, 'Error-rate check, alert hook, "team alerted"'],
              [{ code: 'backend/middleware/errorHandler.js, app.js, server.js, routes/adminRoutes.js' }, 'Report 5xx, start/flush Sentry, admin route'],
              [{ code: 'frontend/src/monitoring/*, main.jsx' }, 'Browser Sentry (new)'],
              [{ code: 'components/AppErrorBoundary.jsx, ErrorFallback.jsx' }, 'Crash screen (new)'],
              [{ code: 'pages/admin/MonitoringPage.jsx, AdminSidebar.jsx' }, 'Admin page (new)'],
              [{ code: 'pages/DemoCrashPage.jsx, App.jsx' }, 'Demo-only crash route'],
              [{ code: 'IncidentHistory.jsx, PageHeader.jsx, api/services.js' }, '"team alerted", small fixes'],
              [{ code: 'package.json (both)' }, '@sentry/node, @sentry/react'],
            ],
          },
        },
        { p: [{ b: 'Documentation commit: ' }, 'this report, demo and terminal screenshots, the live check output, frontend/scripts/screenshots/task4-monitoring.mjs and frontend/scripts/ci/live-monitoring-signs.mjs.'] },
      ],
    },
  ],
};
