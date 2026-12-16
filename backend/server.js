const { port, nodeEnv } = require('./config/env');
// Error monitoring starts before the app is loaded (off unless SENTRY_DSN is set).
const { initSentry, flushSentry } = require('./monitoring/sentry');

initSentry();
const { connectDB, disconnectDB } = require('./config/db');
const { recoverInterruptedOperations } = require('./utils/stagingEngine');
const app = require('./app');
const { startStatusMonitor, stopStatusMonitor } = require('./status');

let server;

const start = async () => {
  try {
    await connectDB();
    await recoverInterruptedOperations();

    // Loud hint for the most common "login doesn't work" cause: an unseeded DB.
    const { User } = require('./models');
    if ((await User.estimatedDocumentCount()) === 0) {
      console.warn('\n⚠  The database has NO users, so nobody can log in.');
      console.warn('   Run `npm run seed` to load the demo accounts and catalog.\n');
    }

    server = app.listen(port, () => {
      console.log(`✔ PKHosting API running in ${nodeEnv} mode on http://localhost:${port}`);
      startStatusMonitor();
    });
  } catch (err) {
    console.error('✖ Failed to start server:', err.message);
    process.exit(1);
  }
};

const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  const forceExit = setTimeout(() => process.exit(1), 10000).unref();
  stopStatusMonitor();
  const close = server ? new Promise((resolve) => server.close(resolve)) : Promise.resolve();
  close
    .then(() => flushSentry())
    .then(disconnectDB)
    .then(() => {
      clearTimeout(forceExit);
      process.exit(0);
    })
    .catch(() => process.exit(1));
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('✖ Unhandled promise rejection:', reason);
});

start();
