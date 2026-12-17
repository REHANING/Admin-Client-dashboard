// Content for the Task 6 report. Build with:
//   node scripts/docs/build-doc.mjs scripts/docs/content/task6-performance-budget.mjs
const SHOTS = 'docs/task6-performance-budget/screenshots';
const LIVE = 'docs/live-screenshots/task6';

export default {
  outDir: 'docs/task6-performance-budget',
  file: 'Task6-Performance-Budget-Report',
  title: 'Task 6: Performance budget in CI (bundle size and Lighthouse)',
  subtitle: 'The build now fails when the JavaScript grows or the Lighthouse scores get worse',
  author: 'Rehan',
  date: '17 December 2026',
  headerText: 'PKHosting · Task 6 · Performance budget · local demo replica, not the live site',

  scope: [
    { b: 'Scope: ' },
    'Done in my local demo replica of pkhosting, not on the live site, because I have no access to its code or servers. The live site is unchanged. ',
    'The budget and the CI checks run on the demo. The live-site numbers come from one Lighthouse run I made on pkhosting.com in my browser.',
  ],

  summary: {
    widths: [28, 72],
    rows: [
      ['Task', 'Set up a performance budget in CI that fails the build if bundle size or Lighthouse scores regress.'],
      ['Live site today', 'My Lighthouse run of the pkhosting.com homepage (mobile, 17 Dec 2026): Performance 62, Accessibility 98, Best Practices 92, SEO 100. Total Blocking Time 1,530 ms and Speed Index 14.2 s are in the red. 24 script files, 218 KB transferred.'],
      ['What was built in the demo', [
        'One budget file (', { code: 'frontend/perf-budget.json' }, ') and two checks. ',
        { b: 'Bundle size: ' }, 'gzip size of the JavaScript and CSS after every build. ',
        { b: 'Lighthouse: ' }, 'Lighthouse CI, mobile, 3 runs per page (median), on / and /login of the production build. ',
        'Both run in GitHub Actions and fail the build when a number is worse than the budget.',
      ]],
      ['Proof that it fails', 'Two deliberate regressions: about 80 KB of extra JavaScript failed the bundle check (170 KB vs budget 115 KB); a 600 ms main-thread block failed the Lighthouse check (Performance 0.59 vs 0.75, TBT 2,575 ms vs 400 ms). The code is put back after each.'],
      ['On GitHub', 'The first push failed the new Lighthouse job for real (homepage CLS 0.38 on GitHub vs limit 0.3) and the preview build was skipped. I set the CLS limit from the GitHub numbers; the next run passed all 5 jobs (runs 49989439347 and 49989861228).'],
      ['Checks', [{ code: 'npm run lint' }, ': 0 errors · ', { code: 'npm run typecheck' }, ': pass · ', { code: 'npm test' }, ': 51 + 35 · ', { code: 'npm run build' }, ': pass · ', { code: 'perf:bundle' }, ' and ', { code: 'perf:lighthouse' }, ': pass']],
      ['Branch / commits', [{ code: 'task6-performance-budget' }, ' (pushed) · code commits ', { code: '8c76ae8' }, ', ', { code: '71733b4' }, ' · documentation in separate commits']],
    ],
  },

  sections: [
    {
      heading: 'Goal',
      blocks: [
        { p: 'Websites get slower a little at a time: a new library here, a bigger image there. Nobody notices one change, but after months the site is slow. A performance budget stops this: it writes down the limits (how much JavaScript, which Lighthouse scores) and CI fails the build when a change goes over them.' },
        {
          bullets: [
            [{ b: 'Bundle size: ' }, 'how much JavaScript and CSS the visitor has to download. More code means a slower start, especially on mobile data in Pakistan.'],
            [{ b: 'Lighthouse scores: ' }, 'Google\'s lab test of a page on a simulated mid-range phone on slow 4G: Performance, Accessibility, Best Practices, SEO, and metrics such as Largest Contentful Paint (LCP), Total Blocking Time (TBT) and Cumulative Layout Shift (CLS).'],
            [{ b: 'Regress = fail: ' }, 'the budget starts at today\'s measured numbers. It does not demand a perfect site; it stops the site from getting worse, and is lowered as the site gets faster.'],
          ],
        },
      ],
    },

    {
      heading: 'What the live site shows',
      blocks: [
        { p: 'Lighthouse run on the pkhosting.com homepage by me on 17 Dec 2026, 10:41 PKT, in a private Microsoft Edge window, mode Navigation, device Mobile (Lighthouse 13.6, simulated slow 4G). My bookmarks bar and profile picture are covered.' },
        { img: `${LIVE}/lh-01-scores.png`, label: 'Live site', caption: 'Scores: Performance 62, Accessibility 98, Best Practices 92, SEO 100.', maxHeightIn: 2.4 },
        { img: `${LIVE}/lh-02-metrics.png`, label: 'Live site', caption: 'Metrics: First Contentful Paint 1.3 s, Largest Contentful Paint 2.3 s, Total Blocking Time 1,530 ms (red).', maxHeightIn: 2.4 },
        { img: `${LIVE}/lh-03-cls-speed-index.png`, label: 'Live site', caption: 'Cumulative Layout Shift 0, Speed Index 14.2 s (red).', maxHeightIn: 2.4 },
        { img: `${LIVE}/lh-04-diagnostics.png`, label: 'Live site', caption: 'Diagnostics: main-thread work 4.6 s, unused JavaScript (24 KiB), 16 long main-thread tasks.', maxHeightIn: 2.4 },
        { h3: 'Numbers from the saved Lighthouse report (JSON)' },
        {
          table: {
            head: ['Measure', 'Live homepage', 'Rating'],
            widths: [44, 28, 28],
            rows: [
              ['Performance score', '62', 'Needs improvement'],
              ['Largest Contentful Paint', '2.3 s', 'Good'],
              ['Total Blocking Time', '1,530 ms', 'Poor (good is under 200 ms)'],
              ['Speed Index', '14.2 s', 'Poor'],
              ['Cumulative Layout Shift', '0', 'Good'],
              ['Main-thread work', '4.6 s', 'Poor'],
              ['JavaScript', '24 files, 218 KB transferred', '-'],
              ['Whole page', '41 requests, 481 KiB', '-'],
            ],
          },
        },
        { h3: 'What the evidence shows' },
        {
          bullets: [
            [{ b: 'Content appears fast, but the page is busy: ' }, 'LCP 2.3 s is good, but the browser spends 4.6 s running scripts and is blocked for 1.5 s. On a real phone that means taps (search, menu) feel slow just after loading.'],
            [{ b: 'Speed Index 14.2 s with LCP 2.3 s is unusual. ' }, 'Speed Index measures how long the screen keeps changing. A value this high usually means something keeps moving on screen (for example an animation or a rotating banner); I cannot tell which part from outside.'],
            [{ b: 'A budget is useful here: ' }, 'with 24 script files and a score of 62, a budget set at today\'s numbers would stop it getting worse while it is improved.'],
          ],
        },
        { h3: 'What cannot be known without access' },
        {
          bullets: [
            ['Whether the live site already has any performance check in its CI or on Vercel. It cannot be seen from outside.'],
            ['Which code causes the 1.5 s blocking time and the high Speed Index. That needs the source and a performance trace.'],
            ['How much the numbers vary. This is one run on my computer; Lighthouse results change from run to run, so a real budget should use the median of several runs.'],
          ],
        },
      ],
    },

    {
      heading: 'What was built in the demo',
      newPage: true,
      blocks: [
        { h3: 'One budget file' },
        { p: [{ code: 'frontend/perf-budget.json' }, ' holds every limit. Both checks and the unit tests read it, so a limit is changed in one place, in a reviewed commit. The numbers are today\'s demo baseline plus a small margin. The CLS limit (0.45) comes from the GitHub runner, where the homepage measured 0.29 to 0.38 in three runs (0.18 to 0.24 on my computer).'] },
        { img: `${SHOTS}/demo-05-budget-file.png`, label: 'Demo', caption: 'The budget file: bundle limits (gzip KB) and Lighthouse limits (minimum scores, maximum LCP, TBT, CLS and script size).', maxHeightIn: 3.2 },
        { h3: 'Check 1: bundle size (npm run perf:bundle)' },
        { p: 'Runs after the production build. It measures the gzip size of: the JavaScript the first page loads (what index.html asks for), all JavaScript, the CSS, and the largest lazy-loaded chunk (named, so a failure says which file grew). If any is over its limit, it prints FAIL and exits with code 1, which fails the CI job.' },
        { h3: 'Check 2: Lighthouse (npm run perf:lighthouse)' },
        {
          bullets: [
            ['Serves the production build from the demo API on a test port, with a separate, freshly seeded test database (it refuses any database without "e2e" in its name).'],
            ['Runs Lighthouse CI 3 times on / and on /login with mobile settings, the same as my live-site run, and judges the median run so one lucky or unlucky run does not decide.'],
            ['Fails when Performance, Accessibility, Best Practices or SEO is below its minimum, or LCP, TBT, CLS or the script size is above its maximum. The HTML reports are saved as a CI artifact every time.'],
          ],
        },
        { h3: 'In CI (GitHub Actions)' },
        {
          bullets: [
            ['The existing "Lint, type check, unit tests, build" job now ends with the bundle check.'],
            ['A new "Lighthouse budget" job builds the site and runs the Lighthouse check with a throwaway MongoDB. The preview build waits for it, so no preview is made from a slower build.'],
          ],
        },
        { img: `${SHOTS}/demo-01-lighthouse-home-scores.png`, label: 'Demo', caption: 'Lighthouse CI report, demo homepage (median of 3 runs): Performance 88, Accessibility 94, Best Practices 92, SEO 92.', maxHeightIn: 1.0 },
        { img: `${SHOTS}/demo-02-lighthouse-home-metrics.png`, label: 'Demo', caption: 'Demo homepage metrics: FCP 1.2 s, LCP 1.2 s, TBT 150 ms, CLS 0.214, Speed Index 1.4 s. The cookie banner is visible because Lighthouse is a first-time visitor.', maxHeightIn: 3.2 },
        { img: `${SHOTS}/demo-03-lighthouse-login-scores.png`, label: 'Demo', caption: 'Demo /login (median of 3 runs): Performance 84, Accessibility 95, Best Practices 92, SEO 92.', maxHeightIn: 1.0 },
        { img: `${SHOTS}/demo-04-lighthouse-login-metrics.png`, label: 'Demo', caption: 'Demo /login metrics: LCP 4.4 s is the weakest number in the demo; the budget stops it getting worse.', maxHeightIn: 3.2 },
        { h3: 'The demo\'s own weak spots (found, not fixed)' },
        { p: 'The task is the budget, not speeding up the demo, so these are recorded and held at today\'s level: homepage CLS 0.21 (content moves while loading), /login LCP 4.4 s, homepage Accessibility 94.' },
      ],
    },

    {
      heading: 'What should change on the live site (recommendation)',
      blocks: [
        { note: 'This is a recommendation only. Nothing has been changed on the live site.' },
        {
          bullets: [
            [{ b: 'Start the budget at today\'s live numbers, ' }, 'measured as the median of 3 to 5 runs, not from my single run. As a first guess from my run: Performance at least 0.60, Accessibility 0.95, Best Practices 0.90, SEO 0.95, TBT at most 1,700 ms, LCP at most 3,000 ms, CLS at most 0.1. Then lower the limits step by step as the site gets faster.'],
            [{ b: 'Run Lighthouse CI on every Vercel preview. ' }, 'Each pull request already gets a preview URL on Vercel; a GitHub Actions job can wait for it and run Lighthouse CI against it, so the check sees the real Next.js build, CDN and images. Pages: /, /pricing/, a domain search result, /checkout/.'],
            [{ b: 'Bundle budget for Next.js: ' }, 'after next build, measure the gzip size of the JavaScript each page loads (the build output lists "First Load JS" per route; a tool such as size-limit, or a small script like the demo\'s, can check it) and fail over the limit.'],
            [{ b: 'Make it required. ' }, 'Mark both checks as required on the main branch, so a change that makes the site slower cannot be merged without someone raising the budget on purpose.'],
            [{ b: 'Then work on the two red numbers: ' }, 'the 1.5 s blocking time (16 long tasks, 4.6 s of script work: look at third-party tags and large client components) and the 14.2 s Speed Index (find what keeps changing on screen).'],
          ],
        },
        { p: 'Which pages matter most and how strict the limits should be is a decision for the PKHosting team.' },
      ],
    },

    {
      heading: 'Tests and results',
      newPage: true,
      blocks: [
        { img: `${SHOTS}/terminal-perf-bundle.png`, label: 'Output', caption: 'npm run perf:bundle on the current demo: all four sizes within budget (initial JS 109.3 of 115 KB).', maxHeightIn: 2.2 },
        { img: `${SHOTS}/terminal-mutation-bundle.png`, label: 'Output', caption: 'Deliberate regression 1 (frontend/scripts/perf/mutation-check.mjs bundle): about 80 KB of extra JavaScript; the bundle check fails with exit code 1. The code is restored afterwards.', maxHeightIn: 2.2 },
        { img: `${SHOTS}/terminal-perf-lighthouse.png`, label: 'Output', caption: 'npm run perf:lighthouse on the current demo: 6 Lighthouse runs, all assertions pass.', maxHeightIn: 3.4 },
        { img: `${SHOTS}/terminal-mutation-lighthouse.png`, label: 'Output', caption: 'Deliberate regression 2 (mutation-check.mjs lighthouse): the page blocks the main thread for 600 ms at start; Performance and TBT fail on both pages, and LCP fails on /login. The code is restored afterwards.', maxHeightIn: 3.4 },
        { img: `${SHOTS}/terminal-gh-run-fail.png`, label: 'GitHub', caption: 'GitHub Actions run 49989439347 (first push of this branch): the Lighthouse budget job failed, so the preview build was skipped.', maxHeightIn: 3.2 },
        { img: `${SHOTS}/terminal-gh-run-fail-log.png`, label: 'GitHub', caption: 'Why it failed on GitHub: homepage CLS 0.378, limit 0.3. Layout shift varies more on the GitHub machine than on mine.', maxHeightIn: 2.6 },
        { img: `${SHOTS}/terminal-gh-run-pass.png`, label: 'GitHub', caption: 'Run 49989861228, after the CLS limit was set from the GitHub numbers: all 5 jobs pass, and the Lighthouse reports are kept as an artifact (lighthouse-run-8).', maxHeightIn: 3.2 },
        { img: `${SHOTS}/terminal-test-frontend.png`, label: 'Output', caption: 'Frontend unit tests: 51 of 51, including 8 new tests of the budget logic and a test of the new CI job.', maxHeightIn: 2.4 },
        { img: `${SHOTS}/terminal-test-backend.png`, label: 'Output', caption: 'Backend unit tests: 35 of 35.', maxHeightIn: 2.4 },
        { img: `${SHOTS}/terminal-lint.png`, label: 'Output', caption: 'npm run lint: 0 errors (2 warnings in older files this task did not change).', maxHeightIn: 2.0 },
        { img: `${SHOTS}/terminal-typecheck.png`, label: 'Output', caption: 'npm run typecheck: passes; the new budget scripts are type-checked too.', maxHeightIn: 1.2 },
        { img: `${SHOTS}/terminal-build.png`, label: 'Output', caption: 'npm run build: passes (output shortened).', maxHeightIn: 2.4 },
      ],
    },

    {
      heading: 'Limits',
      blocks: [
        {
          bullets: [
            ['This is my local demo. The budget numbers fit the demo, not pkhosting.com; the live site would need its own baseline.'],
            ['The live numbers come from one Lighthouse run in my browser. Lighthouse varies between runs and machines.'],
            ['Lighthouse is a lab test with a simulated phone and network. It does not measure real visitors; real-user data (for example Vercel Speed Insights or Chrome UX Report) would need access to the live site.'],
            ['The demo serves files without compression, so the Lighthouse script-size limit is in uncompressed bytes; the bundle check measures gzip.'],
            ['GitHub runners are slower or faster than my computer, so the margin may need a small adjustment after the first CI runs. The first GitHub run showed this: homepage CLS was higher there, so that limit was raised to 0.45 in a separate, visible commit. Homepage CLS is the least stable number and the demo\'s real weak spot.'],
            ['Only / and /login are measured in the demo. The client area needs a login, which these checks do not do.'],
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
              [{ code: '8c76ae8' }, 'task6: performance budget in CI (bundle size + Lighthouse) that fails the build on regression'],
              [{ code: '36eb85b' }, 'task6: documentation, screenshots and the scripts that build them'],
              [{ code: '71733b4' }, 'task6: set the CLS limit from the GitHub runner baseline (homepage 0.29-0.38 there)'],
              ['(separate)', 'task6: report updated with the GitHub Actions runs'],
            ],
          },
        },
        {
          table: {
            head: ['File', 'Change'],
            widths: [50, 50],
            rows: [
              [{ code: 'frontend/perf-budget.json' }, 'All limits, in one place'],
              [{ code: 'frontend/scripts/perf/budget.js' }, 'Measuring and comparing logic (shared, unit tested)'],
              [{ code: 'frontend/scripts/perf/bundle-budget.mjs' }, 'npm run perf:bundle'],
              [{ code: 'frontend/scripts/perf/lighthouse.mjs' }, 'npm run perf:lighthouse (Lighthouse CI, test database guard)'],
              [{ code: 'frontend/scripts/perf/mutation-check.mjs' }, 'Deliberate regressions that prove both checks fail'],
              [{ code: '.github/workflows/ci.yml, src/test/ciWorkflow.test.js' }, 'Bundle check in the checks job, new Lighthouse job, and their test'],
              [{ code: 'frontend/src/test/perfBudget.test.js' }, '8 unit tests of the budget logic and file'],
              [{ code: 'frontend/package.json, package-lock.json, tsconfig.json, .gitignore' }, '@lhci/cli, two npm scripts, type checks, ignore reports'],
            ],
          },
        },
        { p: [{ b: 'Documentation commit: ' }, 'this report, demo and terminal screenshots, my live Lighthouse screenshots and saved report (personal details covered), and frontend/scripts/screenshots/task6-performance.mjs.'] },
      ],
    },
  ],
};
