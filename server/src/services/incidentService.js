const Incident = require('../models/Incident');

/**
 * Automatically creates an incident when a monitored service fails,
 * preventing duplicate incidents while an Open or Investigating incident exists.
 */
const handleServiceFailure = async (service, checkResult) => {
  const existing = await Incident.findOne({
    serviceId: service._id,
    status: { $in: ['Open', 'Investigating'] },
  });

  if (existing) {
    return { incident: existing, created: false };
  }

  const isServerError = checkResult.statusCode && checkResult.statusCode >= 500;
  const severity = !checkResult.statusCode || isServerError ? 'Critical' : 'High';
  const reason = checkResult.errorMessage || `HTTP ${checkResult.statusCode || 'Error'}`;

  const incident = await Incident.create({
    userId: service.userId,
    serviceId: service._id,
    title: `${service.name} is unavailable`,
    description: `Automated health check failed for ${service.url}. Reason: ${reason}.`,
    severity,
    status: 'Open',
    startedAt: checkResult.checkedAt || new Date(),
    source: 'monitoring',
  });

  return { incident, created: true };
};

/**
 * Automatically resolves active monitoring-generated incidents when a service recovers.
 */
const handleServiceRecovery = async (service) => {
  const activeMonitoringIncidents = await Incident.find({
    serviceId: service._id,
    source: 'monitoring',
    status: { $in: ['Open', 'Investigating'] },
  });

  if (activeMonitoringIncidents.length === 0) {
    return { resolvedCount: 0, incidents: [] };
  }

  const now = new Date();
  const resolved = [];

  for (const incident of activeMonitoringIncidents) {
    incident.status = 'Resolved';
    incident.resolvedAt = now;
    const autoNote = `Automatically resolved by CloudPulse monitoring after service recovered at ${now.toISOString()}.`;
    incident.resolutionNotes = incident.resolutionNotes
      ? `${incident.resolutionNotes}\n${autoNote}`
      : autoNote;
    await incident.save();
    resolved.push(incident);
  }

  return { resolvedCount: resolved.length, incidents: resolved };
};

module.exports = {
  handleServiceFailure,
  handleServiceRecovery,
};
