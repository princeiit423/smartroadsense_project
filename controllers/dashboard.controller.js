const RobotData = require('../models/RobotData');
const UserReport = require('../models/UserReport');
const Comment = require('../models/Comment');

const buildCommentMap = (comments) => {
  return comments.reduce((map, comment) => {
    const key = `${comment.reportType}_${comment.reportId}`;
    if (!map[key]) map[key] = [];
    map[key].push(comment);
    return map;
  }, {});
};

exports.renderDashboard = async (req, res) => {
  const robotData = await RobotData.find().sort({ timestamp: -1 }).limit(50);
  const userReports = await UserReport.find().sort({ timestamp: -1 }).limit(50);
  const comments = await Comment.find().sort({ timestamp: -1 }).populate('user', 'name');
  const commentMap = buildCommentMap(comments);
  res.render('dashboard/dashboard', { title: 'Dashboard', robotData, userReports, comments: commentMap });
};

exports.apiDashboard = async (req, res) => {
  const robotData = await RobotData.find().sort({ timestamp: -1 }).limit(200);
  const userReports = await UserReport.find().sort({ timestamp: -1 }).limit(200);
  const comments = await Comment.find().sort({ timestamp: -1 }).populate('user', 'name');
  res.json({ robotData, userReports, comments });
};
