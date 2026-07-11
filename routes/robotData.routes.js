const express = require('express');
const router = express.Router();
const upload = require('../config/multer');
const robotCtrl = require('../controllers/robot.controller');

router.post('/add', robotCtrl.addRobotData);
router.post('/detect-image', upload.single('image'), robotCtrl.detectImage);
router.get('/all', robotCtrl.getRobotData);

module.exports = router;
