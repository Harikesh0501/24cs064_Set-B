const Doctor = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../config/cache');

async function listDoctors(req, res, next) {
  try {
    let doctors = cache.get(DOCTORS_CACHE_KEY);

    if (doctors) {
      res.setHeader('X-Cache', 'HIT');
    } else {
      doctors = await Doctor.find().sort({ name: 1 }).lean();
      cache.set(DOCTORS_CACHE_KEY, doctors);
      res.setHeader('X-Cache', 'MISS');
    }

    const result =
      req.query.available === 'true'
        ? doctors.filter((doctor) => doctor.isAvailable)
        : doctors;

    return res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleDoctorAvailability(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    doctor.isAvailable =
      typeof req.body?.isAvailable === 'boolean'
        ? req.body.isAvailable
        : !doctor.isAvailable;

    await doctor.save();
    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: 'Doctor availability updated and cache invalidated.',
      data: doctor,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listDoctors, toggleDoctorAvailability };
