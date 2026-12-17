// Content for the Task 3 report. Build with:
//   node scripts/docs/build-doc.mjs scripts/docs/content/task3-e2e-tests.mjs
const SHOTS = 'docs/task3-e2e-tests/screenshots';
const LIVE = 'docs/live-screenshots/task3';

export default {
  outDir: 'docs/task3-e2e-tests',
  file: 'Task3-E2E-Tests-Report',
  title: 'Task 3: End-to-end tests (Playwright) for signup, domain search, checkout and renewal',
  subtitle: '15 browser tests that click through the four flows like a customer, plus a check that the amount charged equals the checkout total',
  author: 'Rehan',
  date: '17 December 2026',
  headerText: 'PKHosting · Task 3 · E2E tests · local demo replica, not the live site',

  scope: [
    { b: 'Scope: ' },
    'Done in my local demo replica of pkhosting, not on the live site, because I have no access to its code or servers. The live site is unchanged. ',
    'The tests run against the demo on my computer, with its own test database and mocked payments. They were not run against pkhosting.com.',
  ],

  summary: {
    widths: [28, 72],
    rows: [
      ['Task', 'Write end-to-end tests (Playwright) for signup, domain search, checkout and renewal.'],
      ['Live site today', 'My screenshots show the four flows on pkhosting.com. They also show a real price mismatch: checkout said Rs 32,990 (discount Rs 5,500), but the invoice for the same order says Rs 32,989.86 (discount Rs 5,500.14).'],
      ['What was built in the demo', '15 Playwright tests (signup 4, domain search 6, checkout 3, renewal 2). Playwright starts its own demo API and website with a separate, freshly seeded test database. A new CI job runs them on every push.'],
      ['Catches the live bug type', 'The checkout tests compare the amount the server charged, to the paisa, with the checkout total. When I made the demo charge 14 paisa less on purpose, 2 checkout tests failed; with the real code they pass.'],
      ['Checks', [{ code: 'npm run test:e2e' }, ': 15 of 15 (4 full runs, all passed) · ', { code: 'npm test' }, ': 42 + 35 · ', { code: 'npm run lint' }, ': 0 errors · ', { code: 'npm run typecheck' }, ' and ', { code: 'npm run build' }, ': pass']],
      ['Branch / commits', [{ code: 'task3-e2e-tests' }, ' · code commit ', { code: '72c7507' }, ' · documentation in a separate commit']],
    ],
  },

  sections: [
    {
      heading: 'Goal',
      blocks: [
        { p: 'Unit tests check small pieces. End-to-end tests check what a customer actually does, in a real browser, through the real website and API. The task names four flows that must not break:' },
        {
          bullets: [
            [{ b: 'Signup: ' }, 'a new customer can create an account; bad input is refused with a clear message.'],
            [{ b: 'Domain search: ' }, 'available and taken names are shown correctly, with the right price.'],
            [{ b: 'Checkout: ' }, 'an order can be paid, and the customer is charged exactly what the checkout showed.'],
            [{ b: 'Renewal: ' }, 'a service that expires soon is shown, and the renewal setting the customer chooses is saved.'],
          ],
        },
        { p: 'The tests must give the same result every time, and must never touch real customer data or real payments.' },
      ],
    },

    {
      heading: 'What the live site shows',
      newPage: true,
      blocks: [
        { p: 'Screenshots of pkhosting.com taken by me on 17 Dec 2026. My name, email and the private payment link are covered.' },
        { img: `${LIVE}/live-01-signup-form.png`, label: 'Live site', caption: 'Signup: first and last name, email, password with 4 rules (8+ characters, upper case, lower case, number), confirm password.', maxHeightIn: 2.6 },
        { img: `${LIVE}/live-02-domain-search-results.png`, label: 'Live site', caption: 'Domain search for mybusiness123.pk: .pk available at Rs 3,899 for 2 years (Black Friday price), .com already registered.', maxHeightIn: 2.6 },
        { img: `${LIVE}/live-03-checkout-plan-and-term.png`, label: 'Live site', caption: 'Checkout for Cloud VPS Starter, yearly: Black Friday discount −Rs 5,500, total due Rs 32,990.', maxHeightIn: 2.6 },
        { img: `${LIVE}/live-08-invoice-after-order.png`, label: 'Live site', caption: 'The invoice created for the same order: discount −Rs 5,500.14, total due Rs 32,989.86.', maxHeightIn: 2.6 },
        { img: `${LIVE}/live-09-dashboard-renewals.png`, label: 'Live site', caption: 'Client area → Renewals: renewal planner, "Next 30 days", 0 matching services (my account has no active service).', maxHeightIn: 2.6 },
        { h3: 'What the evidence shows' },
        {
          bullets: [
            [{ b: 'Price mismatch (bug): ' }, 'the checkout total and the invoice total for the same order differ by 14 paisa (Rs 32,990 vs Rs 32,989.86). The discount is shown as Rs 5,500 at checkout but stored as Rs 5,500.14. Small, but the customer is told one amount and billed another, and a JazzCash/bank payment of exactly Rs 32,990 may not match the invoice.'],
            [{ b: 'Checkout creates a real invoice on production. ' }, 'To see the invoice page I placed one order on the live site (Invoice PKH00228, unpaid, should be cancelled). This means end-to-end tests must not run the full checkout against the live site; they need a staging site or a test mode (section 4).'],
            ['Signup password rules, domain search with prices, and a renewals page all exist on the live site, so the same four flows can be tested there.'],
          ],
        },
        { h3: 'What cannot be known without access' },
        {
          bullets: [
            ['Why the discount becomes Rs 5,500.14 (most likely a percentage discount rounded only for display), and whether other plans or coupons are affected.'],
            ['Whether the live site already has end-to-end tests, a staging site, or payment sandboxes (Stripe test mode, JazzCash/EasyPaisa test accounts).'],
            ['How renewal invoices are created on live; my test account has no active service, so I could not see a renewal with data.'],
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
            [{ b: 'Own servers and data: ' }, 'npm run test:e2e makes Playwright start the demo API and website on test ports (5081, 5182) and wipe and re-seed a separate test database first. The config refuses any database without "e2e" in its name, so it can never wipe real or development data.'],
            [{ b: 'Fixed data: ' }, 'domain availability in the demo is mocked by a hash, so the tests use names I checked once (for example lahorebakery.pk is free, sialkotsports.pk is taken, google.pk is reserved). The renewal tests use the seeded demo client\'s demo-store.com, which expires in 18 days with auto-renew off (demo seed data, not a real customer).'],
            [{ b: 'Separate accounts: ' }, 'tests that create orders sign up their own new account, so tests never affect each other.'],
            [{ b: 'Like a customer: ' }, 'tests find buttons and fields by their visible names, as a user would. If the cookie banner appears, they answer it ("Reject all") like a first-time visitor.'],
            [{ b: 'Exact amounts: ' }, 'the screen rounds to whole rupees, so the checkout tests also read what the server stored as charged and compare it with the checkout total exactly.'],
            [{ b: 'CI: ' }, 'a new "End-to-end tests (Playwright)" job in GitHub Actions runs the tests with a throwaway MongoDB and uploads the Playwright report if anything fails. The preview build now waits for it.'],
          ],
        },
        { h3: 'What the 15 tests check' },
        {
          table: {
            head: ['Flow', 'Tests', 'What is checked'],
            widths: [16, 8, 76],
            rows: [
              ['Signup', '4', 'New account lands in the client area and stays logged in after reload; empty form lists every missing field; weak password, mismatched confirmation and missing consent refused; an existing email refused with "already exists".'],
              ['Domain search', '6', 'Exact match first with price and "/2 yrs" for .pk; taken name has no Register button; reserved name taken on every extension; extension pill searches that extension; result price equals pill price; invalid characters and unsupported extension give clear errors.'],
              ['Checkout', '3', 'Domain order paid by JazzCash (wrong number refused first); hosting monthly plan plus a domain paid by card (bad expiry refused first); order list, invoice and the server\'s charged amount all equal the checkout total; a bought domain shows as Taken; a visitor who logs in mid-checkout gets the same order back.'],
              ['Renewal', '2', 'Domain expiring in 18 days is on the overview with "renew manually" and in billing as "manual renewal"; switching auto-renew on is saved (survives reload) and changes the overview and billing; switching it off brings the warning back.'],
            ],
          },
        },
        { img: `${SHOTS}/demo-01-domain-search-results.png`, label: 'Demo', caption: 'Domain search in the demo: lahorebakery.pk first, prices per extension, a taken .org.pk, and suggestions.', maxHeightIn: 3.4 },
        { img: `${SHOTS}/demo-02-signup-validation.png`, label: 'Demo', caption: 'Signup refusing a weak password, a mismatched confirmation and missing consent (what the signup tests check).', maxHeightIn: 3.4 },
        { img: `${SHOTS}/demo-03-checkout-order-summary.png`, label: 'Demo', caption: 'Checkout for islamabadtutors.pk: total due today Rs 3,899.', maxHeightIn: 2.5 },
        { img: `${SHOTS}/demo-04-checkout-payment-error.png`, label: 'Demo', caption: 'A wrong JazzCash number is refused before anything is charged. Payment is simulated in the demo.', maxHeightIn: 2.5 },
        { img: `${SHOTS}/demo-05-checkout-success.png`, label: 'Demo', caption: 'Payment successful (simulated).', maxHeightIn: 2.5 },
        { img: `${SHOTS}/demo-06-billing-order.png`, label: 'Demo', caption: 'Billing & Orders: the order shows Rs 3,899, the same as the checkout total.', maxHeightIn: 2.5 },
        { img: `${SHOTS}/demo-07-renewals-panel.png`, label: 'Demo', caption: 'Overview: demo-store.com, 18 days left, "Auto-renew off: renew manually" (demo seed data).', maxHeightIn: 2.2 },
        { img: `${SHOTS}/demo-08-auto-renew-switch.png`, label: 'Demo', caption: 'Domains & SSL: the auto-renew switch the renewal test turns on and off again.', maxHeightIn: 2.5 },
      ],
    },

    {
      heading: 'What should change on the live site (recommendation)',
      newPage: true,
      blocks: [
        { note: 'This is a recommendation only. Nothing has been changed on the live site.' },
        {
          bullets: [
            [{ b: 'Fix the 14-paisa mismatch first. ' }, 'Calculate the discount once, round it to whole rupees (or to paisa) in one place, and use that same number on the checkout, the invoice and the payment amount.'],
            [{ b: 'Add the same four Playwright flows to the Next.js repo, ' }, 'with one rule taken from this work: the amount on the invoice must equal the checkout total exactly.'],
            [{ b: 'Never run checkout tests against production. ' }, 'A checkout on the live site creates a real invoice (it did while I took the screenshots). Run the tests against a staging site or the Vercel preview of each pull request, with its own database, test accounts and payment sandboxes (Stripe test mode, JazzCash/EasyPaisa test credentials).'],
            [{ b: 'Run them in CI ' }, 'on every pull request (together with the pipeline from the CI/CD task) and block merging when they fail; keep the Playwright report and trace for failures.'],
            [{ b: 'Seed fixed test data: ' }, 'a test customer with a service that renews soon, so the renewal flow (renewals page, renewal invoice) can be tested with data.'],
            [{ b: 'Optional, read-only checks on production: ' }, 'signup page loads, domain search answers, pricing shows: never placing orders.'],
          ],
        },
        { p: 'Which staging setup and payment sandboxes are available is a decision for the PKHosting team; I cannot see them.' },
      ],
    },

    {
      heading: 'Tests and results',
      newPage: true,
      blocks: [
        { img: `${SHOTS}/terminal-e2e.png`, label: 'Output', caption: 'npm run test:e2e: 15 of 15 passed (about 53 s). I ran the full suite 4 times today; it passed every time.', maxHeightIn: 3.9 },
        { img: `${SHOTS}/terminal-mutation-check.png`, label: 'Output', caption: 'Mutation check (frontend/scripts/e2e/mutation-check.mjs): with a deliberate 14-paisa pricing bug, 2 checkout tests fail (3899 expected, 3898.86 charged); the code is restored afterwards.', maxHeightIn: 3.9 },
        { img: `${SHOTS}/demo-09-playwright-report.png`, label: 'Output', caption: 'Playwright HTML report: all 15 tests passed.', maxHeightIn: 4.2 },
        { img: `${SHOTS}/terminal-test-frontend.png`, label: 'Output', caption: 'Frontend unit tests: 42 of 42 (one new test checks the CI e2e job).', maxHeightIn: 2.8 },
        { img: `${SHOTS}/terminal-test-backend.png`, label: 'Output', caption: 'Backend unit tests: 35 of 35.', maxHeightIn: 3.0 },
        { img: `${SHOTS}/terminal-lint.png`, label: 'Output', caption: 'npm run lint: 0 errors (2 warnings in older files this task did not change). The e2e files are linted too.', maxHeightIn: 2.3 },
        { img: `${SHOTS}/terminal-typecheck.png`, label: 'Output', caption: 'npm run typecheck: passes.', maxHeightIn: 1.6 },
        { img: `${SHOTS}/terminal-build.png`, label: 'Output', caption: 'npm run build: passes (output shortened).', maxHeightIn: 3.2 },
      ],
    },

    {
      heading: 'Limits',
      blocks: [
        {
          bullets: [
            ['This is my local demo. Passing tests here say nothing about the live site, except that the same kind of check would catch the live price mismatch.'],
            ['Payments are simulated in the demo. No real gateway, sandbox or webhook was tested.'],
            ['The demo has no renewal invoice or "Renew now" payment like the live renewals page; the renewal tests cover what the demo has (seeing a renewal coming up and the auto-renew setting).'],
            ['Domain availability in the demo is mocked; a real registrar check could not be tested.'],
            ['The new CI job is checked by a unit test of the workflow file and was run locally; it runs on GitHub once this branch is pushed.'],
            ['Tests ran in Microsoft Edge locally and are set to use Chromium in CI; Firefox and Safari were not tested.'],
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
              [{ code: '72c7507' }, 'task3: Playwright end-to-end tests for signup, domain search, checkout and renewal'],
              ['(separate)', 'task3: documentation, screenshots and the scripts that build them'],
            ],
          },
        },
        {
          table: {
            head: ['File', 'Change'],
            widths: [50, 50],
            rows: [
              [{ code: 'frontend/e2e/*.e2e.js' }, 'The 15 tests (signup, domain-search, checkout, renewal)'],
              [{ code: 'frontend/e2e/helpers.js, fixtures.js, global-setup.js' }, 'Shared steps, cookie-banner handling, test database seeding'],
              [{ code: 'frontend/playwright.config.js' }, 'Test servers, ports, test-database guard'],
              [{ code: '.github/workflows/ci.yml, src/test/ciWorkflow.test.js' }, 'New e2e CI job and its check'],
              [{ code: 'package.json (root, frontend), package-lock.json' }, 'test:e2e script, @playwright/test'],
              [{ code: 'frontend/eslint.config.js, .gitignore' }, 'Lint the e2e files; ignore test output'],
            ],
          },
        },
        { p: [{ b: 'Documentation commit: ' }, 'this report, demo and terminal screenshots, my live screenshots (personal details covered), frontend/scripts/screenshots/task3-e2e.mjs and frontend/scripts/e2e/mutation-check.mjs.'] },
      ],
    },
  ],
};
