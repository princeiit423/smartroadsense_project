const mongoose = require('mongoose');

const RobotDataSchema = new mongoose.Schema({
  source: { type: String, default: 'robot' },
  location: String,
  lat: Number,
  lng: Number,
  description: String,
  potholeDepth: Number,
  waterLevel: Number,
  image: String,
  risk: { type: String, enum: ['low','medium','high'], default: 'low' },
  timestamp: { type: Date, default: Date.now },
  verified: { type: Boolean, default: true } // robot data auto-verified
});

module.exports = mongoose.model('RobotData', RobotDataSchema);
