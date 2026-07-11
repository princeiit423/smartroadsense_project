const express = require('express');
const router = express.Router();
const commentCtrl = require('../controllers/comment.controller');

router.post('/add', commentCtrl.addComment);

module.exports = router;
