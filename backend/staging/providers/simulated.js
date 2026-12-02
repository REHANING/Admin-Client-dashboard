/**
 * Simulated provider (default): no infrastructure, just timed steps. Useful for
 * UI demos and automated tests. Set STAGING_PROVIDER=docker for the real one.
 */
const { staging: cfg } = require('../../config/env');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = {
  name: 'simulated',
  async run(stepKey) {
    await sleep(cfg.stepDelayMs);
    if (cfg.failureRate > 0 && Math.random() < cfg.failureRate) throw new Error(`Step failed: ${stepKey}`);
  },
};
