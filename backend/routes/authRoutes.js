const express = require('express');
const authGuard = require('../middleware/authGuard');
const { register, login, getMe } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authGuard, getMe);

module.exports = router;
