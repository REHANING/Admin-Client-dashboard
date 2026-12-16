/**
 * Uptime alerts: when the status monitor opens or resolves an incident, tell the team.
 * Channels:
 *   webhook  ALERT_WEBHOOK_URL (Slack/Teams/Discord-style incoming webhook, JSON { text, ... })
 *   sentry   the incident as a Sentry message, next to the errors
 * Every attempt is stored (Alert model) with whether it was delivered.
 */

/** Plain text for the team. */
const alertText = (type, incident, statusPageUrl) => {
  const first = incident.updates?.[0]?.message || '';
  const last = incident.updates?.[incident.updates.length - 1]?.message || '';
  const head = type === 'opened' ? `🔴 ${incident.title}` : `✅ ${incident.serviceName} is working again`;
  return `${head}\n${type === 'opened' ? first : last}\nStatus page: ${statusPageUrl}`;
};

/**
 * @param {object} deps
 * @param {string} [deps.webhookUrl]
 * @param {string} deps.statusPageUrl
 * @param {{ enabled: () => boolean, report: (type: string, incident: object) => unknown }} deps.sentry
 * @param {(alert: object) => Promise<unknown>} deps.saveAlert
 * @param {typeof fetch} [deps.fetchImpl]
 * @param {() => Date} [deps.now]
 */
const createAlerter = ({ webhookUrl, statusPageUrl, sentry, saveAlert, fetchImpl = fetch, now = () => new Date(), timeoutMs = 5000 }) => {
  const sendWebhook = async (type, incident) => {
    const res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: alertText(type, incident, statusPageUrl),
        event: `incident.${type}`,
        incident: { id: String(incident._id), service: incident.service, title: incident.title, startedAt: incident.startedAt, resolvedAt: incident.resolvedAt || null },
        statusPageUrl,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  };

  /** @returns {Promise<{ at: Date, delivered: string[], failed: string[] }>} */
  const notify = async (type, incident) => {
    const at = now();
    const channels = [];
    if (webhookUrl) channels.push(['webhook', () => sendWebhook(type, incident)]);
    if (sentry.enabled()) channels.push(['sentry', async () => sentry.report(type, incident)]);

    const delivered = [];
    const failed = [];
    for (const [channel, send] of channels) {
      let ok = true;
      let error = null;
      try {
        await send();
      } catch (err) {
        ok = false;
        error = String(err.message || err).slice(0, 200);
      }
      (ok ? delivered : failed).push(channel);
      await saveAlert({ incident: incident._id, service: incident.service, type, channel, ok, error, at });
    }
    if (!channels.length) await saveAlert({ incident: incident._id, service: incident.service, type, channel: 'none', ok: false, error: 'No alert channel configured', at });
    return { at, delivered, failed };
  };

  return { notify };
};

module.exports = { createAlerter, alertText };
