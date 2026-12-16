/** MongoDB storage for the status monitor and the public status API. */
const { StatusCheck, Incident, Alert } = require('../models');

const store = {
  saveCheck: (doc) => StatusCheck.create(doc),

  /** Newest first, as booleans. */
  recentResults: async (service, limit) =>
    (await StatusCheck.find({ service }).sort({ checkedAt: -1 }).limit(limit).select('ok').lean()).map((c) => c.ok),

  findOpenIncident: (service) => Incident.findOne({ service, status: 'investigating' }).sort({ startedAt: -1 }),

  openIncident: ({ service, serviceName, title, startedAt, message }) =>
    Incident.create({ service, serviceName, title, startedAt, status: 'investigating', updates: [{ status: 'investigating', message, at: startedAt }] }),

  resolveIncident: (incident, { resolvedAt, message }) =>
    Incident.findOneAndUpdate(
      { _id: incident._id, status: 'investigating' },
      { $set: { status: 'resolved', resolvedAt }, $push: { updates: { status: 'resolved', message, at: resolvedAt } } },
      { new: true }
    ),

  recordIncidentAlert: (incidentId, { type, at, delivered }) => Incident.updateOne({ _id: incidentId }, { $push: { alerts: { type, at, delivered } } }),

  saveAlert: (alert) => Alert.create(alert),

  /** Per service and UTC day since `since`: [{ service, date, total, ok }]. */
  dailyBuckets: (since) =>
    StatusCheck.aggregate([
      { $match: { checkedAt: { $gte: since } } },
      {
        $group: {
          _id: { service: '$service', date: { $dateToString: { format: '%Y-%m-%d', date: '$checkedAt', timezone: 'UTC' } } },
          total: { $sum: 1 },
          ok: { $sum: { $cond: ['$ok', 1, 0] } },
        },
      },
      { $project: { _id: 0, service: '$_id.service', date: '$_id.date', total: 1, ok: 1 } },
    ]),

  /** Latest check per service, plus the newest `limit` results (newest first). */
  latestChecks: (service, limit) => StatusCheck.find({ service }).sort({ checkedAt: -1 }).limit(limit).lean(),

  firstCheckAt: async () => (await StatusCheck.findOne().sort({ checkedAt: 1 }).select('checkedAt').lean())?.checkedAt || null,

  /** Incidents that started in the window, plus any still open. Newest first. */
  incidentsSince: (since, limit = 50) =>
    Incident.find({ $or: [{ startedAt: { $gte: since } }, { status: 'investigating' }] }).sort({ startedAt: -1 }).limit(limit).lean(),
};

module.exports = store;
