const express = require('express');
const router = express.Router();
const adminCtrl = require('../controllers/admin.controller');

function ensureAdmin(req,res,next){
  if(req.session && req.session.user && req.session.user.role==='admin') return next();
  return res.redirect('/login');
}

router.get('/', ensureAdmin, adminCtrl.renderAdmin);
router.get('/user/delete/:id', ensureAdmin, adminCtrl.deleteUser);
router.get('/report/delete/:id', ensureAdmin, adminCtrl.deleteReport);
router.get('/report/verify/:id', ensureAdmin, adminCtrl.verifyReport);
router.get('/comment/delete/:id', ensureAdmin, adminCtrl.deleteComment);

module.exports = router;
