const express = require('express');
const router = express.Router();
const dashCtrl = require('../controllers/dashboard.controller');

router.get('/', dashCtrl.renderDashboard);
router.get('/api', dashCtrl.apiDashboard);

module.exports = router;
