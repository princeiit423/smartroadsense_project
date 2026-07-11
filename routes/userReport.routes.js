const express = require('express');
const router = express.Router();
const upload = require('../config/multer');
const reportCtrl = require('../controllers/report.controller');

function ensureAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  res.redirect('/login');
}

router.post('/upload', upload.single('image'), reportCtrl.uploadReport);
router.post('/delete/:id', ensureAuth, reportCtrl.deleteReport);
router.get('/all', reportCtrl.getAllReports);
router.get('/:id', reportCtrl.viewReport);

module.exports = router;
