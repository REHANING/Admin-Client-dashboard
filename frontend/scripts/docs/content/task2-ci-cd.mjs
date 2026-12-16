// Content for the Task 2 report. Build with:
//   node scripts/docs/build-doc.mjs scripts/docs/content/task2-ci-cd.mjs
const SHOTS = 'docs/task2-ci-cd/screenshots';
const REPO = 'https://github.com/REHANING/Admin-Client-dashboard';
const RUN_OK = `${REPO}/actions/runs/49765078499`;
const RUN_FIRST = `${REPO}/actions/runs/49764709921`;
const RUN_FAIL = `${REPO}/actions/runs/49765311531`;

export default {
  outDir: 'docs/task2-ci-cd',
  file: 'Task2-CI-CD-Report',
  title: 'Task 2: CI/CD with lint, type checks, unit tests and preview builds',
  subtitle: 'GitHub Actions pipeline set up and run on my demo repository, plus a recommendation for the live site',
  author: 'Rehan',
  date: '16 December 2026',
  headerText: 'PKHosting · Task 2 · CI/CD · local demo replica, not the live site',

  scope: [
    { b: 'Scope: ' },
    'Done in my local demo replica of pkhosting, not on the live site, because I have no access to its code or servers. The live site is unchanged. ',
    'The pipeline runs on GitHub Actions in my own public demo repository (github.com/REHANING/Admin-Client-dashboard), not in PKHosting\'s repository or Vercel account.',
  ],

  summary: {
    widths: [28, 72],
    rows: [
      ['Task', 'Set up CI/CD with lint, type checks, unit tests and preview deployments.'],
      ['Where the work was done', 'My demo repository on GitHub. The pipeline really ran there (links below). PKHosting\'s code, CI and Vercel account were not touched.'],
      ['Live site', 'Not changed. Its public response headers show Next.js behind Cloudflare. Whether it has CI, and what it checks, cannot be seen from outside (section 2).'],
      ['What was built', 'A GitHub Actions workflow: install → lint → type check → unit tests → build, then a preview build attached to every run as a downloadable artifact.'],
      ['Proof it works', ['Passing run: ', { code: RUN_OK }, ' · Deliberately broken commit, run failed at "Type check": ', { code: RUN_FAIL }]],
      ['Local checks', [{ code: 'npm run lint' }, ': 0 errors · ', { code: 'npm run typecheck' }, ': passes · ', { code: 'npm test' }, ': 24 of 24 · ', { code: 'npm run build' }, ': passes']],
      ['Preview', 'The demo is never hosted, so the preview is a downloadable build (artifact), not a URL. A hosted preview per pull request is recommended for the live site (section 4).'],
      ['Branch / commits', [{ code: 'task2-ci-cd' }, ' · code commits ', { code: 'f43c434' }, ', ', { code: 'd736f72' }, ' · documentation in a separate commit']],
    ],
  },

  sections: [
    {
      heading: 'Goal',
      blocks: [
        { p: 'Every change to the code should be checked automatically before it can reach customers:' },
        {
          bullets: [
            [{ b: 'Lint: ' }, 'catch common mistakes and unsafe patterns (ESLint).'],
            [{ b: 'Type checks: ' }, 'catch wrong types, such as calling a text method on a number.'],
            [{ b: 'Unit tests: ' }, 'run the automated tests (Vitest + React Testing Library).'],
            [{ b: 'Build: ' }, 'make sure the production build still works.'],
            [{ b: 'Preview: ' }, 'give reviewers a build of the branch to look at before it is merged.'],
          ],
        },
        { p: 'If any step fails, the run goes red and the later steps do not run, so a broken change is visible at once.' },
      ],
    },

    {
      heading: 'What the live site shows',
      blocks: [
        { p: 'CI/CD runs inside a code repository and a hosting account, not on the website, so there is nothing to screenshot on pkhosting.com itself. The only public evidence is how the site is served. I made one normal read-only request to the homepage and kept the headers that show the stack:' },
        { img: `${SHOTS}/terminal-live-headers.png`, label: 'Live site', caption: 'Public response headers of https://www.pkhosting.com/ (16 Dec 2026), read with frontend/scripts/ci/live-headers.mjs.' },
        { h3: 'What the evidence shows' },
        {
          bullets: [
            [{ code: 'x-nextjs-cache' }, ', ', { code: 'x-nextjs-prerender' }, ' and ', { code: 'x-nextjs-stale-time' }, ': the site is built with Next.js.'],
            [{ code: 'server: cloudflare' }, ' and ', { code: 'cf-ray' }, ': requests go through Cloudflare.'],
            ['PKHosting\'s feedback on an earlier task says the site runs on Vercel. No Vercel header is visible today because Cloudflare sits in front, so I rely on that feedback for the hosting platform.'],
          ],
        },
        { h3: 'What cannot be known without access' },
        {
          bullets: [
            ['Whether the live repository already has a CI pipeline, and which checks it runs.'],
            ['Whether Vercel preview deployments are switched on for pull requests, and whether they are protected.'],
            ['Whether the live code is TypeScript or JavaScript, which test tool it uses, and whether branch protection requires checks before merging.'],
          ],
        },
      ],
    },

    {
      heading: 'What was built in the demo',
      newPage: true,
      blocks: [
        { p: [{ b: 'File: ' }, { code: '.github/workflows/ci.yml' }, '. It runs on every push to any branch, on every pull request, and by hand. It only has read access to the repository.'] },
        {
          table: {
            head: ['Job', 'Steps', 'What happens on failure'],
            widths: [22, 48, 30],
            rows: [
              ['Lint, type check, unit tests, build', [{ code: 'npm ci' }, ' → ', { code: 'npm run lint' }, ' → ', { code: 'npm run typecheck' }, ' → ', { code: 'npm test' }, ' → ', { code: 'npm run build' }], 'The run stops at the failing step and turns red.'],
              ['Preview build', 'Runs only after the first job passes. Builds the site and uploads frontend/dist as the artifact "preview-run-N" (kept 7 days), with instructions in the run summary.', 'Skipped if the checks fail. Fails if the build output is missing.'],
            ],
          },
        },
        { img: `${SHOTS}/gh-05-workflow-file.png`, label: 'Demo', caption: 'The workflow file in the demo repository on GitHub.', maxHeightIn: 5.5 },
        { h3: 'Type checks for a JavaScript project' },
        {
          bullets: [
            ['The demo is JavaScript, so the type check uses the TypeScript checker (', { code: 'tsc' }, ') in check-only mode (', { code: 'frontend/tsconfig.json' }, ').'],
            ['Checking every file at once finds 171 type errors in older code that this task does not touch (most in the admin plan form, the home tools section and the register and billing pages). Fixing all of them is a separate job.'],
            ['So only files that start with ', { code: '// @ts-check' }, ' are checked, and all of them must pass. This starts with the Task 1 overview code. New and cleaned-up files add the line, so the checked part only grows.'],
            ['Two shared components (KpiCard, StatusBadge) got ', { code: '= undefined' }, ' defaults on props that were already optional, so the checker knows they are optional. Nothing changes on screen.'],
          ],
        },
        { h3: 'A test that guards the pipeline' },
        { p: [{ code: 'frontend/src/test/ciWorkflow.test.js' }, ' reads the workflow file and fails if a step is removed or reordered, if the workflow calls an npm script that does not exist, if the preview no longer waits for the checks, or if write permissions are added. This catches a broken pipeline locally, before it reaches GitHub.'] },
        { h3: 'The pipeline on GitHub' },
        { img: `${SHOTS}/gh-01-run-passed.png`, label: 'Demo', caption: ['Passing run on branch task2-ci-cd: both jobs green, artifact "preview-run-2" attached. ', { code: RUN_OK }], maxHeightIn: 6 },
        { img: `${SHOTS}/gh-02-job-steps-passed.png`, label: 'Demo', caption: 'Steps of the checks job: install, lint, type check, unit tests and build all passed.', maxHeightIn: 5.2 },
        { h3: 'Proof that it fails when it should' },
        { p: 'To show the pipeline really blocks bad code, I pushed one commit with a deliberate type error to a separate branch (task2-ci-failure-check), then deleted that branch. The run stays in the history:' },
        { img: `${SHOTS}/gh-03-run-failed.png`, label: 'Demo', caption: ['The run failed. The annotation shows the exact error: "Property \'toUpperCase\' does not exist on type \'number\'". No preview was built. ', { code: RUN_FAIL }], maxHeightIn: 6.2 },
        { img: `${SHOTS}/gh-04-job-failed-typecheck.png`, label: 'Demo', caption: 'Lint passed, "Type check" failed, and unit tests, build and preview were skipped.', maxHeightIn: 5.2 },
        { h3: 'Preview build' },
        { p: 'I downloaded the "preview-run-2" artifact from the passing run and served it locally with vite preview. The red bar was added to the screenshot to label it.' },
        { img: `${SHOTS}/demo-01-preview-build-served.png`, label: 'Demo', caption: 'The preview artifact from GitHub Actions, served on localhost. It is the demo build, not pkhosting.com.', maxHeightIn: 5 },
      ],
    },

    {
      heading: 'What should change on the live site (recommendation)',
      newPage: true,
      blocks: [
        { note: 'This is a recommendation only. I have not changed PKHosting\'s repository, Vercel project or GitHub settings, and parts of this may already exist.' },
        { h3: '1. Checks on every pull request (GitHub Actions)' },
        { p: 'The same pipeline as the demo, adapted to Next.js. The script names must match the live package.json:' },
        {
          code: `name: CI
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint          # ESLint
      - run: npx tsc --noEmit      # if the project is TypeScript
      - run: npm test              # Vitest or Jest unit tests
      - run: npm run build         # next build`,
        },
        { h3: '2. Preview deployments (Vercel)' },
        {
          bullets: [
            ['If the repository is connected to Vercel through its Git integration, Vercel already builds every branch and pull request as a Preview Deployment with its own URL. Check that this is on (Vercel → Project → Settings → Git).'],
            ['Turn on Vercel Deployment Protection for previews, so only the team can open them.'],
            ['Give the Preview environment test keys only (Stripe test mode, a test database), never production secrets.'],
          ],
        },
        { h3: '3. Make the checks required' },
        {
          bullets: [
            ['GitHub → Settings → Branches → protect main: require a pull request, and require the "checks" job and the Vercel preview to pass before merging.'],
            ['Production deploys then only happen from main after the checks are green.'],
          ],
        },
        { p: 'The PKHosting team needs to do these steps because they need admin access to the live repository and the Vercel project.' },
      ],
    },

    {
      heading: 'Tests and results',
      newPage: true,
      blocks: [
        { p: 'All commands were run from the repo root on 16 Dec 2026. The screenshots are real output, taken with frontend/scripts/screenshots/terminal-shots.mjs.' },
        {
          table: {
            head: ['Check', 'Result'],
            widths: [40, 60],
            rows: [
              [{ code: 'npm run lint' }, '0 errors, 2 warnings (in older files: ConsentContext.jsx, analytics.js)'],
              [{ code: 'npm run typecheck' }, 'Passes (no output from tsc means no errors)'],
              [{ code: 'npm test' }, '4 test files, 24 of 24 tests pass (6 of them are the new workflow tests)'],
              [{ code: 'npm run build' }, 'Production build passes'],
              ['Clean checkout', 'Fresh git checkout + npm ci, then lint, type check, tests and build: all exit 0'],
              ['Type check catches errors', 'Local: an injected type error made tsc exit with code 2. GitHub: the deliberate commit failed at "Type check"'],
              ['GitHub Actions', ['Run #1 ', { code: RUN_FIRST }, ' passed. Run #2 ', { code: RUN_OK }, ' passed (after moving the actions to their Node 24 versions). Run #3 ', { code: RUN_FAIL }, ' failed on purpose.']],
            ],
          },
        },
        { img: `${SHOTS}/terminal-lint.png`, label: 'Output', caption: 'npm run lint: 0 errors.', maxHeightIn: 3.2 },
        { img: `${SHOTS}/terminal-typecheck.png`, label: 'Output', caption: 'npm run typecheck: tsc finishes with exit code 0.', maxHeightIn: 2.2 },
        { img: `${SHOTS}/terminal-test.png`, label: 'Output', caption: 'npm test: 24 of 24 tests pass, including src/test/ciWorkflow.test.js.', maxHeightIn: 3.4 },
        { img: `${SHOTS}/terminal-build.png`, label: 'Output', caption: 'npm run build: production build passes (output shortened).', maxHeightIn: 5 },
        { p: 'The first run showed a GitHub warning that actions/checkout, setup-node and upload-artifact v4 run on Node 20, which is deprecated. I moved them to v7 (Node 24), and run #2 has no such warning.' },
      ],
    },

    {
      heading: 'Limits',
      blocks: [
        {
          bullets: [
            ['Everything here runs on my demo repository. It says nothing about whether the live site has CI today.'],
            ['The preview is a downloadable build, not a hosted URL, because the demo is never deployed. A hosted preview per pull request is the recommendation for the live site.'],
            ['The type check covers only files marked // @ts-check (the Task 1 overview code for now). 171 type errors in older demo code are not fixed in this task.'],
            ['The demo backend has no lint or unit tests yet, so the pipeline checks the frontend only.'],
            ['GitHub job logs need a signed-in account, so the screenshots show the public run pages and annotations, and the local terminal output.'],
            ['The branch with the deliberate error was deleted after the run. The failed run is kept on purpose as evidence.'],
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
              [{ code: 'f43c434' }, 'task2: CI with lint, type check, unit tests, build and preview artifact'],
              [{ code: 'd736f72' }, 'task2: use Node 24 versions of the GitHub actions'],
              [{ code: '6be6c3b' }, 'Deliberate type error on the throwaway branch task2-ci-failure-check (branch deleted, not merged)'],
              ['(separate)', 'task2: documentation, screenshots and the scripts that build them'],
            ],
          },
        },
        {
          table: {
            head: ['File', 'Change'],
            widths: [55, 45],
            rows: [
              [{ code: '.github/workflows/ci.yml' }, 'New CI/CD workflow'],
              [{ code: 'frontend/tsconfig.json' }, 'Type check settings (// @ts-check files)'],
              [{ code: 'frontend/src/test/ciWorkflow.test.js' }, 'New tests for the workflow'],
              [{ code: 'frontend/package.json, package-lock.json' }, 'typecheck script; typescript, @types/react(-dom), yaml'],
              [{ code: 'package.json (root)' }, 'typecheck script'],
              [{ code: 'frontend/src/utils/overview*.js, overview panels, OverviewPage' }, 'Added // @ts-check'],
              [{ code: 'KpiCard.jsx, StatusBadge.jsx' }, 'Optional props marked with = undefined'],
            ],
          },
        },
        { p: [{ b: 'Documentation commit: ' }, 'this report, screenshots, frontend/scripts/screenshots/task2-ci-cd.mjs, frontend/scripts/ci/live-headers.mjs and the extended terminal-shots.mjs.'] },
      ],
    },
  ],
};
