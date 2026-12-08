const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const appointmentEvents = require('../events/appointmentEvents');
const {
  NEXT_STATUS_MAP,
  APPOINTMENT_STATUSES,
  normalizeDateToUTCMidnight,
} = require('../constants/appointmentConstants');

function generateAppointmentNo() {
  const timestampPart = Date.now().toString().slice(-6);
  const randomPart = Math.floor(100 + Math.random() * 900);
  return `MS${timestampPart}${randomPart}`;
}

async function bookAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot, visitType = 'in-person', notes = '' } = req.body;
    const normalizedDate = req.normalizedAppointmentDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist.',
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: `${doctor.name} is currently unavailable for appointments.`,
      });
    }

    const existingClash = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingClash) {
      return res.status(409).json({
        success: false,
        message: `Time slot ${timeSlot} is already booked for ${doctor.name} on this date.`,
      });
    }

    // Fee is always calculated authoritatively on the server.
    const computedFee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    let created = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        created = await Appointment.create({
          appointmentNo: generateAppointmentNo(),
          patientId: req.user.id,
          doctorId,
          date: normalizedDate,
          timeSlot,
          visitType,
          fee: computedFee,
          status: 'booked',
          notes: typeof notes === 'string' ? notes.trim() : '',
        });
        break;
      } catch (createErr) {
        const isAppointmentNoDup =
          createErr.code === 11000 &&
          (createErr.keyPattern?.appointmentNo || createErr.keyValue?.appointmentNo);
        if (!isAppointmentNoDup || attempt === 2) {
          throw createErr;
        }
      }
    }

    const populated = await Appointment.findById(created._id).populate(
      'doctorId',
      'name specialization'
    );

    // Emit asynchronously without blocking the HTTP 201 response.
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: created.appointmentNo,
      doctorName: doctor.name,
      date: created.date,
      timeSlot: created.timeSlot,
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      appointmentNo: created.appointmentNo,
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appointment.status}'. Only 'booked' appointments can be cancelled.`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    const populated = await Appointment.findById(appointment._id).populate(
      'doctorId',
      'name specialization'
    );

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function advanceAppointmentStatus(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    const expectedNext = NEXT_STATUS_MAP[appointment.status];
    if (!expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Cannot update status from terminal state '${appointment.status}'.`,
      });
    }

    const requestedStatus = req.body?.status;
    if (requestedStatus !== undefined && requestedStatus !== expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${requestedStatus}'. Next allowed status is '${expectedNext}'.`,
      });
    }

    appointment.status = expectedNext;
    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('patientId', 'name phone email')
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      message: `Appointment moved to '${expectedNext}'.`,
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function getDoctorAppointments(req, res, next) {
  try {
    const filter = {};
    if (req.query.status && APPOINTMENT_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const appointments = await Appointment.find(filter)
      .sort({ date: 1, timeSlot: 1, createdAt: -1 })
      .populate('patientId', 'name phone email')
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
}

async function getBookedSlots(req, res, next) {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid doctorId query parameter is required.',
      });
    }

    const normalized = normalizeDateToUTCMidnight(date);
    if (!normalized) {
      return res.status(400).json({
        success: false,
        message: 'Valid date query parameter (YYYY-MM-DD) is required.',
      });
    }

    const docs = await Appointment.find({
      doctorId,
      date: normalized.dateObj,
      status: { $ne: 'cancelled' },
    })
      .select('timeSlot -_id')
      .lean();

    return res.status(200).json({
      success: true,
      data: docs.map((d) => d.timeSlot),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  advanceAppointmentStatus,
  getDoctorAppointments,
  getBookedSlots,
};
