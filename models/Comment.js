const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema({
  reportType: { type: String, enum: ['robot','user'], required: true },
  reportId: { type: mongoose.Schema.Types.ObjectId, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, default: 'Guest' },
  text: String,
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Comment', CommentSchema);
