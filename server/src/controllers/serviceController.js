const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');
const { validateServiceUrlWithDns } = require('../utils/urlValidator');
const { checkService } = require('../services/monitoringService');

const getServices = async (req, res, next) => {
  try {
    const { search, status, enabled } = req.query;
    const query = { userId: req.user._id };

    if (status && status !== 'ALL') {
      query.status = status;
    }

    if (enabled === 'true' || enabled === 'false') {
      query.enabled = enabled === 'true';
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [{ name: regex }, { url: regex }, { description: regex }];
    }

    const services = await Service.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: services.length,
      services,
    });
  } catch (error) {
    next(error);
  }
};

const createService = async (req, res, next) => {
  try {
    const { name, url, description, checkInterval, enabled } = req.body;

    if (!name || !url) {
      return next(new AppError('Service name and URL are required', 400));
    }

    const urlValidation = await validateServiceUrlWithDns(url);
    if (!urlValidation.valid) {
      return next(new AppError(urlValidation.message, 400));
    }

    const interval = checkInterval !== undefined ? Number(checkInterval) : 1;
    if (!Number.isInteger(interval) || interval < 1 || interval > 1440) {
      return next(new AppError('Check interval must be an integer between 1 and 1440 minutes', 400));
    }

    const service = await Service.create({
      userId: req.user._id,
      name: String(name).trim(),
      url: urlValidation.url,
      description: description ? String(description).trim() : '',
      checkInterval: interval,
      enabled: enabled !== undefined ? Boolean(enabled) : true,
    });

    res.status(201).json({
      success: true,
      service,
    });
  } catch (error) {
    next(error);
  }
};

const getServiceById = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, userId: req.user._id });
    if (!service) {
      return next(new AppError('Service not found', 404));
    }

    const totalChecks = await HealthCheck.countDocuments({ serviceId: service._id });
    const upChecks = await HealthCheck.countDocuments({
      serviceId: service._id,
      status: { $in: ['UP', 'DEGRADED'] },
    });
    const uptimePercentage = totalChecks > 0 ? Number(((upChecks / totalChecks) * 100).toFixed(2)) : null;

    const recentIncidents = await Incident.find({
      serviceId: service._id,
      userId: req.user._id,
    })
      .sort({ startedAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      service,
      stats: {
        totalChecks,
        uptimePercentage,
      },
      incidents: recentIncidents,
    });
  } catch (error) {
    next(error);
  }
};

const updateService = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, userId: req.user._id });
    if (!service) {
      return next(new AppError('Service not found', 404));
    }

    const { name, url, description, checkInterval, enabled } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return next(new AppError('Service name cannot be empty', 400));
      }
      service.name = String(name).trim();
    }

    if (url !== undefined) {
      const urlValidation = await validateServiceUrlWithDns(url);
      if (!urlValidation.valid) {
        return next(new AppError(urlValidation.message, 400));
      }
      service.url = urlValidation.url;
    }

    if (description !== undefined) {
      service.description = String(description).trim();
    }

    if (checkInterval !== undefined) {
      const interval = Number(checkInterval);
      if (!Number.isInteger(interval) || interval < 1 || interval > 1440) {
        return next(new AppError('Check interval must be an integer between 1 and 1440 minutes', 400));
      }
      service.checkInterval = interval;
    }

    if (enabled !== undefined) {
      service.enabled = Boolean(enabled);
    }

    await service.save();

    res.status(200).json({
      success: true,
      service,
    });
  } catch (error) {
    next(error);
  }
};

const deleteService = async (req, res, next) => {
  try {
    const service = await Service.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!service) {
      return next(new AppError('Service not found', 404));
    }

    await Promise.all([
      HealthCheck.deleteMany({ serviceId: service._id }),
      Incident.deleteMany({ serviceId: service._id, userId: req.user._id }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Service and associated history deleted',
    });
  } catch (error) {
    next(error);
  }
};

const triggerServiceCheck = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, userId: req.user._id });
    if (!service) {
      return next(new AppError('Service not found', 404));
    }

    const healthCheck = await checkService(service);
    const updatedService = await Service.findById(service._id);

    res.status(200).json({
      success: true,
      service: updatedService,
      healthCheck,
    });
  } catch (error) {
    next(error);
  }
};

const getServiceHistory = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, userId: req.user._id });
    if (!service) {
      return next(new AppError('Service not found', 404));
    }

    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const history = await HealthCheck.find({ serviceId: service._id })
      .sort({ checkedAt: -1 })
      .limit(limit);

    res.status(200).json({
      success: true,
      count: history.length,
      history,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getServices,
  createService,
  getServiceById,
  updateService,
  deleteService,
  triggerServiceCheck,
  getServiceHistory,
};
