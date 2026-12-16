/** Admin view of monitoring: configuration, recent uptime alerts and (demo only) the mock inboxes. */
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { Alert } = require('../models');
const { isSentryEnabled } = require('./sentry');
const { inbox } = require('./mockMonitoring');

/**
 * @route   GET /api/admin/monitoring
 * @access  Admin
 */
const getMonitoring = asyncHandler(async (_req, res) => {
  const alerts = await Alert.find().sort({ at: -1 }).limit(50).lean();
  const mock = process.env.MOCK_MONITORING === 'true';
  return sendSuccess(res, {
    data: {
      config: {
        sentryBackend: isSentryEnabled(),
        alertWebhook: Boolean(process.env.ALERT_WEBHOOK_URL),
        mockMonitoring: mock,
      },
      alerts,
      mockSentryEvents: mock ? inbox.sentryEvents.slice(0, 50) : [],
      mockWebhookMessages: mock ? inbox.webhookMessages.slice(0, 50) : [],
    },
  });
});

module.exports = { getMonitoring };
