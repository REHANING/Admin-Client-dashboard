/**
 * Seeder: wipes the PKHosting collections and loads demo data.
 *   npm run seed            → wipe + seed
 *   npm run seed:destroy    → wipe only
 */
const { connectDB, disconnectDB } = require('../config/db');
const { staging: stagingCfg } = require('../config/env');
const {
  User,
  HostingPlan,
  DomainExtension,
  Subscription,
  StagingEnvironment,
  DeploymentLog,
  SiteConfig,
  ConsentLog,
  Ticket,
} = require('../models');
const { PIPELINES } = require('../utils/stagingEngine');
const data = require('./data');

const DAY = 86400000;
const daysAgo = (n) => new Date(Date.now() - n * DAY);
const daysFromNow = (n) => new Date(Date.now() + n * DAY);

const SUCCESS = {
  provision: 'Staging environment is ready 🎉',
  clone: 'Staging re-synced from production',
  deploy_to_live: 'Staging successfully deployed to production 🚀',
};

/**
 * Builds a realistic historical DeploymentLog using the real pipeline steps.
 */
const buildLog = (env, action, startedAt, { failAtStep, failMessage, options = {} } = {}) => {
  const opts = { createBackup: true, scope: 'full', ...options };
  const steps = PIPELINES[action](env, opts);
  const logs = [{ timestamp: startedAt, level: 'info', phase: 'queued', message: `${action.replace(/_/g, ' ')} queued by user` }];
  let t = startedAt.getTime();
  let failed = false;
  let lastPhase = 'queued';
  let currentStep = 0;

  for (let i = 0; i < steps.length; i += 1) {
    t += (4 + ((i * 7) % 9)) * 1000; // 4-12s per step, deterministic
    currentStep = i + 1;
    lastPhase = steps[i].phase;
    if (failAtStep === i) {
      logs.push({ timestamp: new Date(t), level: 'error', phase: lastPhase, message: failMessage });
      failed = true;
      break;
    }
    logs.push({ timestamp: new Date(t), level: steps[i].level || 'info', phase: steps[i].phase, step: i + 1, message: steps[i].message });
  }
  if (!failed) {
    t += 1000;
    lastPhase = 'done';
    logs.push({ timestamp: new Date(t), level: 'success', phase: 'done', message: SUCCESS[action] });
  }

  return {
    totalSteps: steps.length,
    currentStep,
    currentPhase: lastPhase,
    currentMessage: null,
    options: action === 'deploy_to_live' ? { scope: opts.scope, createBackup: opts.createBackup } : undefined,
    stagingId: env._id,
    subscriptionId: env.subscriptionId,
    userId: env.userId,
    triggeredBy: env.userId,
    action,
    status: failed ? 'failed' : 'success',
    logs,
    durationSeconds: Math.round((t - startedAt.getTime()) / 1000),
    startedAt,
    completedAt: new Date(t),
    productionDomain: env.productionDomain,
    stagingDomain: env.stagingDomain,
    createdAt: startedAt,
    updatedAt: new Date(t),
  };
};

const wipe = async () => {
  await Promise.all(
    [User, HostingPlan, DomainExtension, Subscription, StagingEnvironment, DeploymentLog, SiteConfig, ConsentLog, Ticket].map((M) =>
      M.deleteMany({})
    )
  );
  console.log('✔ Existing data removed');
};

const seed = async () => {
  // Users (create() so the bcrypt pre-save hook runs)
  const [admin, demoUser] = await Promise.all(data.users.map((u) => User.create(u)));
  console.log(`✔ Users: ${admin.email} (admin), ${demoUser.email} (client)`);

  // Catalog & CMS
  const plans = await HostingPlan.create(data.hostingPlans);
  const extensions = await DomainExtension.create(data.domainExtensions);
  await SiteConfig.create(data.siteConfig);
  console.log(`✔ ${plans.length} hosting plans, ${extensions.length} domain extensions, ${data.siteConfig.length} site settings`);

  // Demo client: Business Hosting + a .pk domain
  const business = plans.find((p) => p.name === 'Business Hosting');
  const pk = extensions.find((e) => e.tld === '.pk');
  const domainName = 'demo-store.pk';

  const hostingSub = await Subscription.create({
    userId: demoUser._id,
    type: 'hosting',
    planId: business._id,
    planSnapshot: { name: business.name, category: business.category, specs: business.specs.toObject() },
    domainName,
    billingCycle: 'yearly',
    pricePaidPKR: business.yearlyPricePKR,
    status: 'active',
    resourceUsage: { storageUsedGB: 6.4, bandwidthUsedGB: 38.2 },
    sslActive: true,
    sslExpiresAt: daysFromNow(62),
    autoRenew: true,
    startedAt: daysAgo(60),
    expiresAt: daysFromNow(305),
    backups: [
      { label: 'Automatic daily backup', type: 'automatic', sizeMB: 6420, createdAt: daysAgo(2) },
      { label: 'Automatic daily backup', type: 'automatic', sizeMB: 6410, createdAt: daysAgo(1) },
      { label: 'Pre-deploy backup', type: 'pre_deploy', sizeMB: 6400, createdAt: daysAgo(1) },
    ],
  });

  await Subscription.create({
    userId: demoUser._id,
    type: 'domain',
    domainExtensionId: pk._id,
    planSnapshot: { name: '.pk Domain Registration', category: 'domain' },
    domainName,
    billingCycle: 'yearly',
    pricePaidPKR: pk.registerPricePKR,
    status: 'active',
    autoRenew: true,
    startedAt: daysAgo(60),
    expiresAt: daysFromNow(670),
  });
  // A second domain close to its renewal date, so the overview's "Upcoming renewals" has something to show.
  const com = extensions.find((e) => e.tld === '.com');
  await Subscription.create({
    userId: demoUser._id,
    type: 'domain',
    domainExtensionId: com._id,
    planSnapshot: { name: '.com Domain Registration', category: 'domain' },
    domainName: 'demo-store.com',
    billingCycle: 'yearly',
    pricePaidPKR: com.renewPricePKR || com.registerPricePKR,
    status: 'active',
    autoRenew: false,
    startedAt: daysAgo(347),
    expiresAt: daysFromNow(18),
  });
  console.log(`✔ Demo subscriptions: ${domainName} (Business Hosting + .pk domain), demo-store.com (.com, renews in 18 days)`);

  // Support tickets: WRITTEN FOR THE DEMO, NOT REAL. The demo has no helpdesk; these only fill the overview widget.
  await Ticket.create([
    { userId: demoUser._id, number: 'DEMO-1003', subject: 'Demo ticket: SSL not showing on www subdomain', department: 'technical', priority: 'high', status: 'answered', lastReplyBy: 'staff', lastReplyAt: daysAgo(0.2), isDemo: true },
    { userId: demoUser._id, number: 'DEMO-1002', subject: 'Demo ticket: Question about upgrading to VPS', department: 'sales', priority: 'normal', status: 'open', lastReplyBy: 'client', lastReplyAt: daysAgo(1), isDemo: true },
    { userId: demoUser._id, number: 'DEMO-1001', subject: 'Demo ticket: Invoice copy for last payment', department: 'billing', priority: 'low', status: 'closed', lastReplyBy: 'staff', lastReplyAt: daysAgo(9), isDemo: true },
  ]);
  console.log('✔ 3 demo support tickets (written for the demo, not real)');

  // Ready staging environment
  const staging = await StagingEnvironment.create({
    subscriptionId: hostingSub._id,
    userId: demoUser._id,
    productionDomain: domainName,
    stagingDomain: `staging-demo01.${stagingCfg.baseDomain}`,
    status: 'ready',
    currentAction: null,
    progressPercent: 100,
    lastClonedAt: daysAgo(3),
    lastDeployedAt: daysAgo(1),
    passwordProtected: true,
    stagingUsername: 'staging',
    stagingPassword: 'Staging@123', // hashed by pre-save hook
    phpVersion: '8.2',
    nodeVersion: '20',
    diskUsageMB: 6450,
    createdAt: daysAgo(10),
  });

  const logs = [
    buildLog(staging, 'provision', daysAgo(10)),
    buildLog(staging, 'deploy_to_live', daysAgo(7)),
    buildLog(staging, 'clone', daysAgo(3)),
    buildLog(staging, 'deploy_to_live', daysAgo(2), {
      failAtStep: 9, // the post-deploy health check (last step)
      failMessage: 'Post-deploy health check failed (HTTP 502). Production automatically rolled back to pre-deploy backup.',
    }),
    buildLog(staging, 'deploy_to_live', daysAgo(1)),
  ];
  await DeploymentLog.insertMany(logs, { timestamps: false });
  console.log(`✔ Staging ${staging.stagingDomain} (ready) with ${logs.length} deployment logs`);
};

const run = async () => {
  const destroyOnly = process.argv.includes('--destroy');
  try {
    await connectDB();
    await Promise.all(
      [User, HostingPlan, DomainExtension, Subscription, StagingEnvironment, DeploymentLog, SiteConfig, ConsentLog, Ticket].map((M) =>
        M.syncIndexes()
      )
    );
    await wipe();
    if (!destroyOnly) await seed();

    console.log(`\n${destroyOnly ? '🗑  Database cleared' : '🌱 Seeding complete'}`);
    if (!destroyOnly) {
      console.log('   Admin:  admin@pkhosting.com / Admin@123');
      console.log('   Client: user@pkhosting.com  / User@123');
      console.log('   Staging basic-auth: staging / Staging@123');
    }
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('✖ Seeding failed:', err);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
};

run();
