// Content for the Task 1 report. Build with:
//   node scripts/docs/build-doc.mjs scripts/docs/content/task1-dashboard-overview.mjs
const SHOTS = 'docs/task1-dashboard-overview/screenshots';
const LIVE = 'docs/live-screenshots/task1';

export default {
  outDir: 'docs/task1-dashboard-overview',
  file: 'Task1-Dashboard-Overview-Report',
  title: 'Task 1: Dashboard overview',
  subtitle: 'Active services, upcoming renewals and open tickets on the client dashboard overview',
  author: 'Rehan',
  date: '16 December 2026',
  headerText: 'PKHosting · Task 1 · Dashboard overview · local demo replica, not the live site',

  scope: [
    { b: 'Scope: ' },
    'Done in my local demo replica of pkhosting, not on the live site, because I have no access to its code or servers. The live site is unchanged.',
  ],

  summary: {
    widths: [28, 72],
    rows: [
      ['Task', 'Build the dashboard overview with active services, upcoming renewals and open tickets.'],
      ['Where the work was done', 'My local demo replica of pkhosting (React + Express + MongoDB), run on localhost. Not deployed anywhere.'],
      ['Live site', 'Not changed. Section 2 shows what the live /dashboard/ overview shows today (my screenshots). Section 4 lists what I recommend changing there.'],
      ['What was built in the demo', 'Three overview panels (Active services, Upcoming renewals, Open tickets) and four summary cards, a Ticket model and an API field for open tickets.'],
      ['Data', 'Demo seed data only. The 3 support tickets are labelled on the page and in the seed as "written for the demo, not real".'],
      ['Checks', [{ code: 'npm run lint' }, ': 0 errors · ', { code: 'npm run build' }, ': passes · ', { code: 'npm test' }, ': 18 of 18 tests pass']],
      ['Branch / commits', [{ code: 'task1-dashboard-overview' }, ' · code commits ', { code: '268d2ab' }, ', ', { code: 'e8b2585' }, ', ', { code: '0c67730' }, ' · documentation in a separate commit']],
    ],
  },

  sections: [
    {
      heading: 'Goal',
      blocks: [
        { p: 'When a client logs in, the first page should answer three questions without clicking around:' },
        {
          bullets: [
            [{ b: 'What do I have? ' }, 'Every active hosting plan and domain, in one list.'],
            [{ b: 'What is about to expire? ' }, 'Services that renew soon or have just lapsed, with the number of days left and whether auto-renew will handle it.'],
            [{ b: 'Is support waiting for me? ' }, 'Open support tickets, with the ones where support has replied (the client\'s turn) shown first.'],
          ],
        },
        { p: 'The task asks for these three things on the dashboard overview. Payments, real hosting servers and the real ticket system are not part of this task and are not touched.' },
      ],
    },

    {
      heading: 'What the live site shows',
      newPage: true,
      blocks: [
        { p: 'These screenshots are from the live www.pkhosting.com/dashboard/ overview, logged in to my own account (December 2026). My e-mail address and referral link are covered with a grey box. My account has no services, so the live page shows its empty states.' },
        { img: `${LIVE}/live-01-dashboard-top.png`, label: 'Live site', caption: 'Live /dashboard/ overview, top: greeting, billing currency, wallet credit and the "Your account at a glance" shortcut cards.' },
        { img: `${LIVE}/live-02-renewals-and-empty-state.png`, label: 'Live site', caption: '"Upcoming renewals" (empty: "No recorded expiry dates in the next 60 days or the previous 30 days"), "Recent account updates" and the "Welcome to PK Hosting" empty state.' },
        { img: `${LIVE}/live-03-refer-and-footer.png`, label: 'Live site', caption: 'Bottom of the live overview: the Refer & Earn panel. There is no open-tickets panel on the overview.' },
        { h3: 'What the evidence shows' },
        {
          bullets: [
            ['An "Upcoming renewals" panel exists. Its empty text says it covers expiry dates in the next 60 days or the previous 30 days. I used the same window in the demo.'],
            ['There is no panel for open support tickets on the overview. Tickets are only mentioned as one source of the "Recent account updates" list ("services, invoices and tickets").'],
            ['With no services, the overview shows a "Welcome to PK Hosting" panel with links to hosting plans, domains and VPS servers instead of a services list.'],
            ['"Support" is a separate item in the sidebar, so tickets live on their own page.'],
          ],
        },
        { h3: 'What cannot be known without access' },
        {
          bullets: [
            ['What the overview shows for an account that does have services: whether there is an active-services list, and how a filled renewals panel looks. My account has none.'],
            ['Whether "Recent account updates" would show an open ticket, and with which status.'],
            ['How the live site stores tickets and renewals (fields, statuses, API). The demo uses its own model, described in section 3.'],
          ],
        },
      ],
    },

    {
      heading: 'What was built in the demo',
      newPage: true,
      blocks: [
        { p: 'All of this is in my local demo replica and was checked on localhost. The data is demo seed data.' },
        { img: `${SHOTS}/demo-01-overview-desktop.png`, label: 'Demo', caption: 'Demo overview after logging in with the demo client: four summary cards, the demo-data note and the three new panels.' },
        { h3: 'Summary cards' },
        {
          bullets: [
            [{ b: 'Active services: ' }, 'count, with "N hosting · M domains" under it.'],
            [{ b: 'Upcoming renewals: ' }, 'count, with "N need manual renewal" when any of them has auto-renew off.'],
            [{ b: 'Open tickets: ' }, 'count, with "N waiting for your reply" when support has answered.'],
            [{ b: 'SSL Protected Sites: ' }, 'kept from the existing demo page.'],
          ],
        },
        { img: `${SHOTS}/demo-02-three-panels.png`, label: 'Demo', caption: 'The three panels side by side on a desktop screen.' },
        { h3: 'Active services panel' },
        { p: 'Lists every service with status "active": hosting first, then domains, each sorted by domain name, with the renewal date. Pending orders are left out because they have not started. Empty state: "No active services yet."' },
        { h3: 'Upcoming renewals panel' },
        {
          bullets: [
            ['Shows active or suspended services that expire in the next 60 days or expired in the previous 30 days, soonest first (same window as the live panel).'],
            ['Each row has a coloured badge: "Expired N days ago" (red), 7 days or less (red), 30 days or less (amber), later (grey).'],
            ['Shows the price and cycle, e.g. "Rs 3,999/yr", and either "Auto-renew on" or "Auto-renew off: renew manually" in red.'],
            ['Links to "Billing & renewals". Empty state: "No expiry dates in the next 60 days or the previous 30 days."'],
          ],
        },
        { img: `${SHOTS}/demo-03-renewals-panel.png`, label: 'Demo', caption: 'Renewals panel: a .com domain 18 days from expiry with auto-renew off.', maxWidthIn: 3.6 },
        { h3: 'Open tickets panel' },
        {
          bullets: [
            ['Shows tickets that are not closed. Tickets where support has replied ("Support replied: your turn") come first, then by priority (High, Normal, Low), then by latest reply.'],
            ['Each row shows the ticket number, subject, priority, department and last reply date.'],
            ['If any ticket is demo data, the panel shows "Demo tickets: written for the demo, not real." Every seeded ticket subject also starts with "Demo ticket:".'],
          ],
        },
        { img: `${SHOTS}/demo-04-tickets-panel.png`, label: 'Demo', caption: 'Open tickets panel with the demo label. The closed demo ticket (DEMO-1001) is not shown.', maxWidthIn: 3.6 },
        { h3: 'Backend changes (demo API)' },
        {
          bullets: [
            [{ code: 'backend/models/Ticket.js' }, ': new model with number, subject, department, priority, status (open = waiting for support, answered = client\'s turn, closed), last reply time and an ', { code: 'isDemo' }, ' flag.'],
            [{ code: 'GET /api/client/dashboard' }, ' now also returns ', { code: 'openTickets' }, ' (not closed, newest reply first, max 20) and ', { code: 'stats.openTickets' }, '.'],
            ['Seed: one .com domain that expires 18 days after seeding with auto-renew off, and 3 tickets marked "written for the demo, not real" (one answered, one open, one closed).'],
          ],
        },
        { img: `${SHOTS}/demo-05-overview-full-page.png`, label: 'Demo', caption: 'Full overview page. The existing hosting and domain cards stay below the new panels.', maxHeightIn: 6.2 },
        { img: `${SHOTS}/demo-06-overview-mobile.png`, label: 'Demo', caption: 'Same page on a 390 px wide phone screen: cards and panels stack in one column.', maxHeightIn: 8.2 },
      ],
    },

    {
      heading: 'What should change on the live site (recommendation)',
      newPage: true,
      blocks: [
        { note: 'This is a recommendation only. Nothing here has been done on the live site, and the live code may already handle some of it in a way I cannot see.' },
        {
          bullets: [
            [{ b: 'Add an "Open tickets" panel to the overview. ' }, 'Today the overview has no place that says a support reply is waiting. Show tickets where support replied first, labelled "Support replied: your turn", and link each one to the ticket on the Support page.'],
            [{ b: 'Add an "Active services" list for accounts that have services. ' }, 'I could not check this because my account has none (see section 2). If it is already there, no change is needed.'],
            [{ b: 'Make each renewal row actionable. ' }, 'Show a days-left badge and say clearly when auto-renew is off ("renew manually"), so a client does not lose a domain by surprise. Keep the existing 60-day / 30-day window.'],
            [{ b: 'Add summary counts at the top. ' }, 'Active services, upcoming renewals and open tickets, each with a one-line hint.'],
            [{ b: 'Keep the current empty states. ' }, 'The live "Welcome to PK Hosting" panel and empty texts are clear; new panels should have the same kind of empty text.'],
          ],
        },
        { p: 'How to build it on the live Next.js site depends on where it stores tickets and expiry dates, which I cannot see. The demo logic is small (one file, src/utils/overview.js) and can be used as a reference for the sorting and the date window.' },
      ],
    },

    {
      heading: 'Tests and results',
      newPage: true,
      blocks: [
        { p: 'New logic has Vitest + React Testing Library tests. All three commands were run from the repo root on 16 Dec 2026; the screenshots below are their real output, taken with a script (frontend/scripts/screenshots/terminal-shots.mjs).' },
        {
          table: {
            head: ['Test file', 'Tests', 'What it checks'],
            widths: [38, 10, 52],
            rows: [
              [{ code: 'src/utils/overview.test.js' }, '11', 'Days-left maths, urgency levels, labels, active-services sorting, the 60-day / 30-day renewal window, ticket order, empty input.'],
              [{ code: 'OverviewPanels.test.jsx' }, '6', 'Each panel renders rows, badges, the demo-tickets label and its empty state.'],
              [{ code: 'OverviewPage.test.jsx' }, '1', 'Full overview page with mocked dashboard data: counts, hints, panels and the demo-data note.'],
            ],
          },
        },
        { img: `${SHOTS}/terminal-lint.png`, label: 'Output', caption: 'npm run lint: 0 errors. The 2 warnings are in older files (ConsentContext.jsx, analytics.js) that this task did not change.' },
        { img: `${SHOTS}/terminal-build.png`, label: 'Output', caption: 'npm run build: production build passes (output shortened).' },
        { img: `${SHOTS}/terminal-test.png`, label: 'Output', caption: 'npm test: 3 test files, 18 of 18 tests pass.' },
        { h3: 'Check in the running demo' },
        { p: 'I also ran the demo on separate test ports with a separate test database, seeded it, and opened the overview with a Playwright script (frontend/scripts/screenshots/task1-dashboard-overview.mjs). The demo screenshots in section 3 come from that script, so they can be taken again at any time.' },
      ],
    },

    {
      heading: 'Limits',
      blocks: [
        {
          bullets: [
            ['The work is in my local demo replica only. It does not change or prove anything about the live site.'],
            ['The live ticket system and renewal data are not visible to me, so the demo Ticket model and statuses are my own design, not a copy of the live ones.'],
            ['My live account has no services, so I could not see the live overview filled with data. I also could not see how the live site shows an open ticket outside the Support page.'],
            ['All services, renewals and tickets in the demo are seed data. The tickets are written for the demo, not real.'],
            ['Login, payments and renewals in the demo are mocked; the "Billing & renewals" link goes to the demo billing page.'],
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
              [{ code: '268d2ab' }, 'task1: dashboard overview with active services, upcoming renewals and open tickets'],
              [{ code: 'e8b2585' }, "task1: keep 'last reply' lower-case in the tickets panel"],
              [{ code: '0c67730' }, 'task1: match live renewal window (next 60 / previous 30 days)'],
              ['(separate)', 'task1: documentation, screenshots and the scripts that build them'],
            ],
          },
        },
        { h3: 'Changed files (code commits)' },
        {
          table: {
            head: ['File', 'Change'],
            widths: [55, 45],
            rows: [
              [{ code: 'backend/models/Ticket.js' }, 'New ticket model'],
              [{ code: 'backend/models/index.js' }, 'Export Ticket'],
              [{ code: 'backend/config/constants.js' }, 'Ticket status, priority and department lists'],
              [{ code: 'backend/controllers/clientController.js' }, 'Dashboard API returns open tickets'],
              [{ code: 'backend/seed/seedData.js' }, 'Demo renewal domain and 3 demo tickets'],
              [{ code: 'frontend/src/utils/overview.js' }, 'Sorting, date window and ticket order logic'],
              [{ code: 'frontend/src/components/dashboard/overview/*.jsx' }, 'Three new panels'],
              [{ code: 'frontend/src/pages/dashboard/OverviewPage.jsx' }, 'Summary cards, demo note, panels'],
              [{ code: 'frontend/src/context/DashboardContext.jsx' }, 'Keeps openTickets from the API'],
              [{ code: '*.test.js(x), src/test/setup.js' }, 'Vitest + React Testing Library tests'],
              [{ code: 'eslint.config.js, vite.config.js, package.json' }, 'Lint and test setup; root scripts'],
            ],
          },
        },
        { h3: 'Documentation commit' },
        {
          bullets: [
            [{ code: 'docs/task1-dashboard-overview/' }, ': this report (DOCX + PDF) and demo/terminal screenshots.'],
            [{ code: 'docs/live-screenshots/task1/' }, ': my live-site screenshots with personal details covered.'],
            [{ code: 'frontend/scripts/screenshots/' }, ' and ', { code: 'frontend/scripts/docs/' }, ': scripts that retake the screenshots and rebuild this report.'],
          ],
        },
      ],
    },
  ],
};
