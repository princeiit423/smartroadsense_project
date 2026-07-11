const Comment = require('../models/Comment');
exports.addComment = async (req, res) => {
  try {
    const data = {
      reportType: req.body.reportType,
      reportId: req.body.reportId,
      user: req.session.user ? req.session.user.id : null,
      name: req.session.user ? req.session.user.name : 'Guest',
      text: req.body.text
    };
    await Comment.create(data);
    res.redirect('/dashboard');
  } catch (err) {
    res.status(500).send('err');
  }
};
