const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');

const getIncidents = async (req, res, next) => {
  try {
    const { status, severity, serviceId } = req.query;
    const query = { userId: req.user._id };

    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (severity && severity !== 'ALL') {
      query.severity = severity;
    }
    if (serviceId) {
      query.serviceId = serviceId;
    }

    const incidents = await Incident.find(query)
      .populate('serviceId', 'name url status')
      .sort({ startedAt: -1 });

    res.status(200).json({
      success: true,
      count: incidents.length,
      incidents,
    });
  } catch (error) {
    next(error);
  }
};

const getIncidentById = async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ _id: req.params.id, userId: req.user._id }).populate(
      'serviceId',
      'name url status checkInterval'
    );

    if (!incident) {
      return next(new AppError('Incident not found', 404));
    }

    res.status(200).json({
      success: true,
      incident,
    });
  } catch (error) {
    next(error);
  }
};

const updateIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ _id: req.params.id, userId: req.user._id });
    if (!incident) {
      return next(new AppError('Incident not found', 404));
    }

    const { status, severity, resolutionNotes } = req.body;

    if (status !== undefined) {
      const allowedStatuses = ['Open', 'Investigating', 'Resolved'];
      if (!allowedStatuses.includes(status)) {
        return next(new AppError('Invalid incident status', 400));
      }
      incident.status = status;
      if (status === 'Resolved' && !incident.resolvedAt) {
        incident.resolvedAt = new Date();
      } else if (status !== 'Resolved') {
        incident.resolvedAt = null;
      }
    }

    if (severity !== undefined) {
      const allowedSeverities = ['Low', 'Medium', 'High', 'Critical'];
      if (!allowedSeverities.includes(severity)) {
        return next(new AppError('Invalid incident severity', 400));
      }
      incident.severity = severity;
    }

    if (resolutionNotes !== undefined) {
      incident.resolutionNotes = String(resolutionNotes).trim();
    }

    await incident.save();
    await incident.populate('serviceId', 'name url status');

    res.status(200).json({
      success: true,
      incident,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getIncidents,
  getIncidentById,
  updateIncident,
};
