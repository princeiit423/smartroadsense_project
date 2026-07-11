const mongoose = require('mongoose');

const UserReportSchema = new mongoose.Schema({
  source: { type: String, default: 'user' },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String,
  location: String,
  address: String,
  lat: Number,
  lng: Number,
  description: String,
  image: String,
  risk: { type: String, enum: ['low','medium','high'], default: 'low' },
  timestamp: { type: Date, default: Date.now },
  verified: { type: Boolean, default: false } // admin can verify
});

module.exports = mongoose.model('UserReport', UserReportSchema);
