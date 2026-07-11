require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const Report = './models/UserReport.js';
const Comment = './models/Comment.js';


const cors = require('cors');

const connectDB = require('./config/db');

const authRoutes = require('./routes/auth.routes');
const reportRoutes = require('./routes/userReport.routes');
const robotRoutes = require('./routes/robotData.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const adminRoutes = require('./routes/admin.routes');
const commentRoutes = require('./routes/comment.routes');

const app = express();
connectDB();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cors());

// session
app.use(session({
  secret: process.env.SESSION_SECRET || 'secret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGO_URI }),
  cookie: { maxAge: 1000 * 60 * 60 * 24 } // 1 day
}));

// expose user to views
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});



app.use('/', authRoutes);
app.use('/api/user', reportRoutes);
app.use('/api/robot', robotRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/admin', adminRoutes);
app.use('/api/comment', commentRoutes);
app.use('/reports', reportRoutes);

app.get('/', (req, res) => {
  res.render('index', { title: 'SmartRoadSense' });
});



const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log('Server running on port', PORT));
