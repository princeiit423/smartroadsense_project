const User = require('../models/User');
const UserReport = require('../models/UserReport');
const RobotData = require('../models/RobotData');
const Comment = require('../models/Comment');

exports.renderAdmin = async (req, res) => {
  const users = await User.find().limit(200).sort({ createdAt: -1 });
  const reports = await UserReport.find().sort({ timestamp: -1 }).limit(200);
  const robot = await RobotData.find().sort({ timestamp: -1 }).limit(200);
  const comments = await Comment.find().sort({ timestamp: -1 }).limit(200);
  res.render('admin/admin', { title: 'Admin', users, reports, robot, comments });
};

exports.deleteUser = async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.redirect('/admin');
};

exports.deleteReport = async (req, res) => {
  await UserReport.findByIdAndDelete(req.params.id);
  res.redirect('/admin');
};

exports.verifyReport = async (req, res) => {
  await UserReport.findByIdAndUpdate(req.params.id, { verified: true });
  res.redirect('/admin');
};

exports.deleteComment = async (req, res) => {
  await Comment.findByIdAndDelete(req.params.id);
  res.redirect('/admin');
};
