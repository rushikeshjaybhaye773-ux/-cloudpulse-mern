const express = require('express');
const { getIncidents, getIncidentById, updateIncident } = require('../controllers/incidentController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getIncidents);
router.route('/:id').get(getIncidentById).patch(updateIncident);

module.exports = router;
