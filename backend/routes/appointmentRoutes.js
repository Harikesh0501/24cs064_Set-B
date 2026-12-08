const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  advanceAppointmentStatus,
  getDoctorAppointments,
  getBookedSlots,
} = require('../controllers/appointmentController');

const router = express.Router();

router.get('/my', authGuard, authorize('patient'), getMyAppointments);
router.get('/booked-slots', authGuard, getBookedSlots);
router.get('/', authGuard, authorize('doctor', 'admin'), getDoctorAppointments);
router.post('/', authGuard, authorize('patient'), validateAppointment, bookAppointment);
router.patch('/:id/cancel', authGuard, cancelAppointment);
router.patch('/:id/status', authGuard, authorize('doctor'), advanceAppointmentStatus);

module.exports = router;
