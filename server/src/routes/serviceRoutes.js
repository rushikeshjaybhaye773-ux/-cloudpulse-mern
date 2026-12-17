const express = require('express');
const {
  getServices,
  createService,
  getServiceById,
  updateService,
  deleteService,
  triggerServiceCheck,
  getServiceHistory,
} = require('../controllers/serviceController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.route('/').get(getServices).post(createService);
router.route('/:id').get(getServiceById).put(updateService).delete(deleteService);
router.post('/:id/check', triggerServiceCheck);
router.get('/:id/history', getServiceHistory);

module.exports = router;
