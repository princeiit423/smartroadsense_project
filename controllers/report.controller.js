const https = require('https');
const UserReport = require('../models/UserReport');
const User = require('../models/User');
const Comment = require('../models/Comment');

const reverseGeocode = (lat, lng) => {
  return new Promise((resolve) => {
    if (lat === null || lng === null) {
      return resolve(null);
    }

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const options = {
      headers: {
        'User-Agent': 'SmartRoadSense/1.0 (support@smartroadsense.local)'
      }
    };

    https.get(url, options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          resolve(json.display_name || null);
        } catch (error) {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
};

exports.uploadReport = async (req, res) => {
  try {
    const filePath = req.file ? req.file.path : null;
    const lat = parseFloat(req.body.lat) || null;
    const lng = parseFloat(req.body.lng) || null;
    const data = {
      user: req.session.user ? req.session.user.id : null,
      name: req.body.name || (req.session.user ? req.session.user.name : 'Anonymous'),
      location: req.body.location,
      address: null,
      lat,
      lng,
      description: req.body.description,
      image: filePath,
      risk: req.body.risk || 'low',
      verified: false
    };

    if (lat !== null && lng !== null) {
      const address = await reverseGeocode(lat, lng);
      if (address) data.address = address;
    }

    const report = await UserReport.create(data);
    // track contributed time for logged-in user
    if (req.session.user) {
      await User.findByIdAndUpdate(req.session.user.id, { $inc: { contributedTime: 30 } }); // +30s per report (example)
    }
    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.status(500).send('Error');
  }
};

exports.deleteReport = async (req, res) => {
  try {
    const report = await UserReport.findById(req.params.id);
    if (!report) {
      return res.redirect('/dashboard');
    }

    const currentUser = req.session.user;
    if (!currentUser) {
      return res.redirect('/login');
    }

    const isOwner = report.user && currentUser.id && String(report.user) === currentUser.id;
    const isAdmin = currentUser.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).send('Forbidden');
    }

    await report.deleteOne();
    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.status(500).send('Error deleting report');
  }
};

exports.viewReport = async (req, res) => {
  try {
    const report = await UserReport.findById(req.params.id).populate('user', 'name');
    if (!report) {
      return res.status(404).send('Report not found');
    }

    const comments = await Comment.find({ reportType: 'user', reportId: report._id }).sort({ timestamp: -1 });
    res.render('report-details', { title: 'Report Details', report, comments });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error loading report details');
  }
};

exports.getAllReports = async (req, res) => {
  const reports = await UserReport.find().sort({ timestamp: -1 }).populate('user','name');
  res.json(reports);
};
