// Content for the Task 5 report. Build with:
//   node scripts/docs/build-doc.mjs scripts/docs/content/task5-status-page.mjs
const SHOTS = 'docs/task5-status-page/screenshots';
const LIVE = 'docs/live-screenshots/task5';

export default {
  outDir: 'docs/task5-status-page',
  file: 'Task5-Status-Page-Report',
  title: 'Task 5: Status page with real incident history and per-service health',
  subtitle: 'Stored checks, measured daily uptime and automatic incidents on the status page',
  author: 'Rehan',
  date: '16 December 2026',
  headerText: 'PKHosting · Task 5 · Status page · local demo replica, not the live site',

  scope: [
    { b: 'Scope: ' },
    'Done in my local demo replica of pkhosting, not on the live site, because I have no access to its code or servers. The live site is unchanged. ',
    'The demo status page checks the demo\'s own services on my computer, not pkhosting.com.',
  ],

  summary: {
    widths: [28, 72],
    rows: [
      ['Task', 'Make the status page show real incident history and per-service health.'],
      ['Live site today', 'pkhosting.com/status/ shows current checks for 5 services, but says itself that historical availability is "Not measured" and that the incident log is "manually maintained". It is empty (my screenshots, section 2).'],
      ['What was built in the demo', 'A monitor that checks 4 demo services on a schedule and stores every result; a public /status page with current state, 90 days of daily uptime from stored checks, and incidents that open and close automatically.'],
      ['Real, not made up', 'No incidents or uptime are seeded. The incidents in this report happened: I stopped the demo website (1-minute outage), and Docker Desktop was really not running on my computer.'],
      ['Checks', [{ code: 'npm run lint' }, ': 0 errors · ', { code: 'npm run typecheck' }, ': passes · ', { code: 'npm test' }, ': 35 of 35 frontend + 22 of 22 backend · ', { code: 'npm run build' }, ': passes']],
      ['Branch / commits', [{ code: 'task5-status-page' }, ' · code commit ', { code: '0bc9e7d' }, ' · documentation in a separate commit']],
    ],
  },

  sections: [
    {
      heading: 'Goal',
      blocks: [
        { p: 'A status page is only useful if visitors can trust it. That needs two things the task names:' },
        {
          bullets: [
            [{ b: 'Per-service health: ' }, 'for each service, its state now, when it was last checked, and how reliable it has been (uptime) based on measurements.'],
            [{ b: 'Real incident history: ' }, 'a record of every outage, with start, end, duration and what happened, created from the measurements, so it cannot be forgotten or left empty by mistake.'],
          ],
        },
        { p: 'Days or services that were not measured must say so. They must never be shown as 100%.' },
      ],
    },

    {
      heading: 'What the live site shows',
      newPage: true,
      blocks: [
        { p: 'Screenshots of https://www.pkhosting.com/status/ taken by me in December 2026. My browser bookmarks bar and profile picture are covered.' },
        { img: `${LIVE}/live-01-status-current-checks.png`, label: 'Live site', caption: 'Top of the live status page: "Checked services are reachable" and 5 services marked Operational, checked 1 s ago.' },
        { img: `${LIVE}/live-02-availability-and-incidents.png`, label: 'Live site', caption: '"Availability measurement": every service "Not measured". "Historical incidents": empty, "manually maintained log".' },
        { img: `${LIVE}/live-03-footer-system-status-link.png`, label: 'Live site', caption: 'Footer: "System Status LIVE" link under Company.' },
        { h3: 'What the evidence shows' },
        {
          bullets: [
            ['The live page already runs current checks for Website, Client area & billing, Hosting control panel, DNS nameservers and Email routing, and refreshes them each minute.'],
            ['It does not keep those results. The page itself says "Continuous historical availability is not measured here" and shows "Not measured" for Website, Panel, DNS and Mail health.'],
            ['Incident history is a "manually maintained log" that "may not capture every interruption". It shows no incidents in the last 90 days. The page itself says this does not prove 100% uptime.'],
            ['The page is honest about these gaps. The task is to fill them with real data.'],
          ],
        },
        { h3: 'What cannot be known without access' },
        {
          bullets: [
            ['Where and how often the live checks run, and whether any results are already stored somewhere.'],
            ['Whether there were real outages in the last 90 days that the manual log does not show.'],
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
            [{ b: 'Checks: ' }, 'the demo API checks 4 services on an interval (default every minute; 15 seconds in the test run below so it finished quicker): Website (the demo site answers), Client area & billing (the API answers), Database (MongoDB answers a ping), Staging node (the Docker engine answers).'],
            [{ b: 'Stored: ' }, 'every result is saved with time, pass/fail, response time and a short public reason ("connection refused", "timed out", "HTTP 503"). No internal hostnames or error details are shown. Results are kept 91 days.'],
            [{ b: 'Current state: ' }, 'Operational when the last check passed; "Check failed, re-checking" after one failure; Outage after 2 failures in a row; "Not checked yet" before the first check.'],
            [{ b: 'Uptime: ' }, 'one bar per day for 90 days = passed checks ÷ all checks that day. Days with no checks are grey and not counted, and uptime is rounded down (99.999% shows as 99.99%, never 100%).'],
            [{ b: 'Incidents: ' }, 'opened automatically after 2 failed checks in a row ("Investigating"), and resolved after 2 passed checks in a row, with the duration. Nothing is seeded.'],
            [{ b: 'Honest when broken: ' }, 'if the page cannot reach the status API, it says the state is unknown instead of showing an old "all good".'],
          ],
        },
        { h3: 'A real outage, recorded by the demo' },
        { p: 'On 16 Dec 2026 I ran the demo on test ports with a test database and stopped the demo website at 15:05:59 PKT. Then I started it again. Separately, Docker Desktop was not running on my computer, so the Docker check failed for real from the first check.' },
        { img: `${SHOTS}/demo-02-outage-ongoing.png`, label: 'Demo', caption: 'During the outage: "Some services are down"; Website and Staging node in Outage with the reason; two ongoing incidents opened automatically.', maxHeightIn: 7.6 },
        { img: `${SHOTS}/demo-03-incident-resolved.png`, label: 'Demo', caption: 'After the website came back: its incident is Resolved (15:06 → 15:07 PKT, about 1 min) and its uptime is 66.66% from 12 checks. The Docker incident is still ongoing, because Docker really was not running.', maxHeightIn: 7.6 },
        { img: `${SHOTS}/demo-04-status-mobile.png`, label: 'Demo', caption: 'The same page on a 390 px phone screen.', maxHeightIn: 7.6 },
        { img: `${SHOTS}/demo-05-footer-link.png`, label: 'Demo', caption: 'New "System Status" link in the demo footer (outlined).', maxHeightIn: 3 },
        { h3: 'Main files' },
        {
          bullets: [
            [{ code: 'backend/status/' }, ': checks.js (the 4 checks), statusLogic.js (state, incident rules, daily uptime), monitor.js (runs checks, opens/resolves incidents), report.js and store.js (data for the page).'],
            [{ code: 'backend/models/StatusCheck.js, Incident.js' }, ': stored checks and incidents.'],
            [{ code: 'GET /api/public/status' }, ': public data for the page, never cached.'],
            [{ code: 'frontend/src/pages/StatusPage.jsx' }, ' and ', { code: 'components/status/' }, ': the /status page, refreshed every minute.'],
          ],
        },
      ],
    },

    {
      heading: 'What should change on the live site (recommendation)',
      newPage: true,
      blocks: [
        { note: 'This is a recommendation only. The live status page has not been changed.' },
        {
          bullets: [
            [{ b: 'Store every check that already runs. ' }, 'The live page already checks 5 services each minute. Saving each result (time, pass/fail, response time, short reason) is the missing step. It turns every "Not measured" tile into a real uptime figure.'],
            [{ b: 'Show daily bars, and grey for no data. ' }, 'Keep the honest wording the live page already uses: days without checks are "not measured", never 100%.'],
            [{ b: 'Open and close incidents automatically. ' }, 'For example: open after 2 failed checks in a row, resolve after 2 passes, with start, end and duration. Staff can still add a human note (cause, fix) to an automatic incident.'],
            [{ b: 'Run the checks from outside the main hosting. ' }, 'If the checker runs on the same servers as the site, a full outage also stops the checker and the gap would be missed. A small checker on a separate host or an external uptime service avoids this.'],
            [{ b: 'Use the same incidents for alerts. ' }, 'When an incident opens, alert the team. This connects to the separate Sentry/uptime-alerts task.'],
          ],
        },
        { p: 'How to store the results on the live Next.js/Vercel site (which database, where the checker runs) depends on their setup, which I cannot see.' },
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
              [{ code: 'backend/status/statusLogic.test.mjs' }, '11', 'Current state, when incidents open/resolve, 90 daily bars with "no data" days, uptime never rounded up, overall state, durations, public texts.'],
              [{ code: 'backend/status/monitor.test.mjs' }, '5', 'Full flow with an in-memory store: every check stored; one incident after 2 failures; resolved after 2 passes with "about 3 min"; other services keep working if one cannot be stored; the page data.'],
              [{ code: 'backend/status/checks.test.mjs' }, '6', 'HTTP check against a local test server: 200 passes, 503, slow answer → "timed out", closed port → "connection refused"; reasons never leak hostnames.'],
              [{ code: 'frontend/src/utils/status.test.js' }, '7', 'Labels, bar colours, "No data yet", relative times, Pakistan time, interval text, day-bar tooltips.'],
              [{ code: 'frontend/src/pages/StatusPage.test.jsx' }, '3', 'Page shows services, 90 bars, uptime and incidents; empty history text; error instead of an old "all good".'],
              [{ code: 'frontend/src/test/ciWorkflow.test.js' }, '7', 'CI now also runs the backend tests (new backend job).'],
            ],
          },
        },
        { img: `${SHOTS}/terminal-test.png`, label: 'Output', caption: 'npm test from the repo root: frontend 35 of 35, then backend 22 of 22.', maxHeightIn: 5.5 },
        { img: `${SHOTS}/terminal-lint.png`, label: 'Output', caption: 'npm run lint: 0 errors (2 warnings in older files this task did not change).', maxHeightIn: 3 },
        { img: `${SHOTS}/terminal-typecheck.png`, label: 'Output', caption: 'npm run typecheck: passes. All new frontend status files are type-checked (// @ts-check).', maxHeightIn: 2 },
        { img: `${SHOTS}/terminal-build.png`, label: 'Output', caption: 'npm run build: production build passes (output shortened).', maxHeightIn: 4.5 },
      ],
    },

    {
      heading: 'Limits',
      blocks: [
        {
          bullets: [
            ['This is my local demo. It proves nothing about the live status page or live uptime.'],
            ['The demo checks its own 4 services. It has no hosting control panel, DNS servers or mail, so those live checks are not reproduced.'],
            ['The checker runs inside the demo API. If the API process or the database is down, nothing can be stored for that time; those minutes show as missing data, not as 100%. Section 4 recommends an outside checker for the live site.'],
            ['The demo has only a few minutes of history, so most of the 90 daily bars are grey ("not measured").'],
            ['The test run used a 15-second interval to save time; the default is 1 minute.'],
            ['Times are shown in Pakistan time; daily bars use UTC days.'],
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
              [{ code: '0bc9e7d' }, 'task5: status page with stored checks, daily uptime and automatic incidents'],
              ['(separate)', 'task5: documentation, screenshots and the scripts that build them'],
            ],
          },
        },
        {
          table: {
            head: ['File', 'Change'],
            widths: [55, 45],
            rows: [
              [{ code: 'backend/status/*.js' }, 'Checks, logic, monitor, report, store (new)'],
              [{ code: 'backend/status/*.test.mjs, vitest.config.mjs' }, 'Backend unit tests (new)'],
              [{ code: 'backend/models/StatusCheck.js, Incident.js' }, 'New models'],
              [{ code: 'backend/routes/publicRoutes.js, server.js, models/index.js' }, 'GET /api/public/status; monitor starts with the API'],
              [{ code: 'backend/package.json' }, 'test script, vitest'],
              [{ code: 'frontend/src/pages/StatusPage.jsx, components/status/*' }, 'The /status page (new)'],
              [{ code: 'frontend/src/utils/status.js' }, 'Display helpers (new)'],
              [{ code: 'App.jsx, Footer.jsx, api/services.js' }, 'Route, footer link, API call'],
              [{ code: '.github/workflows/ci.yml, ciWorkflow.test.js, package.json' }, 'Backend tests in CI and in npm test'],
            ],
          },
        },
        { p: [{ b: 'Documentation commit: ' }, 'this report, demo and terminal screenshots, my live screenshots (personal details covered), and frontend/scripts/screenshots/task5-status-page.mjs.'] },
      ],
    },
  ],
};
