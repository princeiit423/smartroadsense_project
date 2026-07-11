const express = require('express');
const router = express.Router();
const authCtrl = require('../controllers/auth.controller');

// show pages
router.get('/signup', authCtrl.showSignup);
router.post('/signup', authCtrl.signup);
router.get('/login', authCtrl.showLogin);
router.post('/login', authCtrl.login);
router.get('/logout', authCtrl.logout);
router.get('/profile', ensureAuth, authCtrl.profile);

// middleware
function ensureAuth(req,res,next){
  if(req.session && req.session.user) return next();
  res.redirect('/login');
}

module.exports = router;
