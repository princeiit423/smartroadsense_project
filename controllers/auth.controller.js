const User = require('../models/User');
const bcrypt = require('bcrypt');

exports.showSignup = (req, res) => res.render('auth/signup', { title: 'Sign Up' });
exports.showLogin = (req, res) => res.render('auth/login', { title: 'Login' });

exports.signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.render('auth/signup', { error: 'Email already used' });
    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hash });
    req.session.user = { id: user._id, name: user.name, role: user.role };
    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.render('auth/signup', { error: 'Something went wrong' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.render('auth/login', { error: 'Invalid creds' });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.render('auth/login', { error: 'Invalid creds' });
    req.session.user = { id: user._id, name: user.name, role: user.role };
    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.render('auth/login', { error: 'Something went wrong' });
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => res.redirect('/'));
};

exports.profile = async (req, res) => {
  const user = await User.findById(req.session.user.id);
  res.render('auth/profile', { title: 'Profile', user });
};
