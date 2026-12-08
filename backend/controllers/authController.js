const jwt = require('jsonwebtoken');
const User = require('../models/User');

function buildSafeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

function signAuthToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body || {};

    // Public registration always creates a patient regardless of client-sent role.
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: 'patient',
    });

    const token = signAuthToken(user);

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully.',
      token,
      user: buildSafeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
      '+password'
    );

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: buildSafeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user: buildSafeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, getMe };
