const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const Incident = require('../models/Incident');

const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const services = await Service.find({ userId });
    const serviceIds = services.map((s) => s._id);

    const totalServices = services.length;
    const operationalServices = services.filter((s) => s.status === 'UP').length;
    const degradedServices = services.filter((s) => s.status === 'DEGRADED').length;
    const unavailableServices = services.filter((s) => s.status === 'DOWN').length;
    const unknownServices = services.filter((s) => s.status === 'UNKNOWN').length;

    const activeIncidents = await Incident.countDocuments({
      userId,
      status: { $in: ['Open', 'Investigating'] },
    });

    const recentIncidents = await Incident.find({ userId })
      .populate('serviceId', 'name url status')
      .sort({ startedAt: -1 })
      .limit(5);

    let avgResponseTime = 0;
    let uptimePercentage = 100;

    if (serviceIds.length > 0) {
      const checkStats = await HealthCheck.aggregate([
        { $match: { serviceId: { $in: serviceIds } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            upCount: {
              $sum: { $cond: [{ $in: ['$status', ['UP', 'DEGRADED']] }, 1, 0] },
            },
            avgRt: { $avg: '$responseTime' },
          },
        },
      ]);

      if (checkStats.length > 0) {
        const { total, upCount, avgRt } = checkStats[0];
        avgResponseTime = avgRt ? Math.round(avgRt) : 0;
        uptimePercentage = total > 0 ? Number(((upCount / total) * 100).toFixed(2)) : 100;
      }
    } else {
      uptimePercentage = 0;
    }

    res.status(200).json({
      success: true,
      stats: {
        totalServices,
        operationalServices,
        degradedServices,
        unavailableServices,
        unknownServices,
        activeIncidents,
        avgResponseTime,
        uptimePercentage,
      },
      recentIncidents,
    });
  } catch (error) {
    next(error);
  }
};

const getUptimeAnalytics = async (req, res, next) => {
  try {
    const services = await Service.find({ userId: req.user._id });
    const serviceIds = services.map((s) => s._id);

    if (serviceIds.length === 0) {
      return res.status(200).json({ success: true, uptimeByService: [], overallUptime: 0 });
    }

    const grouped = await HealthCheck.aggregate([
      { $match: { serviceId: { $in: serviceIds } } },
      {
        $group: {
          _id: '$serviceId',
          totalChecks: { $sum: 1 },
          upChecks: { $sum: { $cond: [{ $in: ['$status', ['UP', 'DEGRADED']] }, 1, 0] } },
          downChecks: { $sum: { $cond: [{ $eq: ['$status', 'DOWN'] }, 1, 0] } },
          avgResponseTime: { $avg: '$responseTime' },
        },
      },
    ]);

    const statsMap = new Map(grouped.map((g) => [String(g._id), g]));

    const uptimeByService = services.map((svc) => {
      const stat = statsMap.get(String(svc._id));
      const totalChecks = stat ? stat.totalChecks : 0;
      const upChecks = stat ? stat.upChecks : 0;
      const downChecks = stat ? stat.downChecks : 0;
      const uptime = totalChecks > 0 ? Number(((upChecks / totalChecks) * 100).toFixed(2)) : null;

      return {
        serviceId: svc._id,
        name: svc.name,
        status: svc.status,
        totalChecks,
        upChecks,
        downChecks,
        uptime,
        avgResponseTime: stat ? Math.round(stat.avgResponseTime) : null,
      };
    });

    const totalAll = grouped.reduce((acc, g) => acc + g.totalChecks, 0);
    const upAll = grouped.reduce((acc, g) => acc + g.upChecks, 0);
    const overallUptime = totalAll > 0 ? Number(((upAll / totalAll) * 100).toFixed(2)) : 0;

    res.status(200).json({
      success: true,
      overallUptime,
      uptimeByService,
    });
  } catch (error) {
    next(error);
  }
};

const getResponseTimeAnalytics = async (req, res, next) => {
  try {
    const services = await Service.find({ userId: req.user._id });
    const serviceIds = services.map((s) => s._id);

    if (serviceIds.length === 0) {
      return res.status(200).json({ success: true, series: [] });
    }

    const limit = Math.min(parseInt(req.query.limit, 10) || 40, 150);
    const serviceNameMap = new Map(services.map((s) => [String(s._id), s.name]));

    const checks = await HealthCheck.find({ serviceId: { $in: serviceIds } })
      .sort({ checkedAt: -1 })
      .limit(limit)
      .lean();

    const series = checks.reverse().map((c) => ({
      id: c._id,
      serviceId: c.serviceId,
      serviceName: serviceNameMap.get(String(c.serviceId)) || 'Unknown',
      responseTime: c.responseTime,
      status: c.status,
      statusCode: c.statusCode,
      checkedAt: c.checkedAt,
    }));

    res.status(200).json({
      success: true,
      series,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats,
  getUptimeAnalytics,
  getResponseTimeAnalytics,
};
