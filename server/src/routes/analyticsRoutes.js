const express = require('express');
const {
  getDashboardStats,
  getUptimeAnalytics,
  getResponseTimeAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/dashboard/stats', getDashboardStats);
router.get('/analytics/uptime', getUptimeAnalytics);
router.get('/analytics/response-time', getResponseTimeAnalytics);

module.exports = router;
