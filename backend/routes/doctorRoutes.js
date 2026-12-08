const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const {
  listDoctors,
  toggleDoctorAvailability,
} = require('../controllers/doctorController');

const router = express.Router();

router.get('/', listDoctors);
router.patch('/:id', authGuard, authorize('doctor'), toggleDoctorAvailability);

module.exports = router;
