import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  TIME_SLOTS,
  calculatePayableFee,
  formatDateDDMMYYYY,
  getTodayInputDate,
} from '../constants/appointment';

function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorLoadError, setDoctorLoadError] = useState('');

  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayInputDate);
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');
  const [notes, setNotes] = useState('');

  const [bookedSlots, setBookedSlots] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingResult, setBookingResult] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadDoctors() {
      setLoadingDoctors(true);
      setDoctorLoadError('');
      try {
        const res = await api.get('/doctors');
        if (!active) return;
        const list = res.data?.data || [];
        setDoctors(list);
        const firstAvailable = list.find((d) => d.isAvailable) || list[0];
        if (firstAvailable) {
          setDoctorId(firstAvailable._id);
        }
      } catch {
        if (active) {
          setDoctorLoadError('Unable to load doctors list. Please refresh and try again.');
        }
      } finally {
        if (active) {
          setLoadingDoctors(false);
        }
      }
    }
    loadDoctors();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchBookedSlots() {
      if (!doctorId || !date || !token) {
        setBookedSlots([]);
        return;
      }
      try {
        const res = await api.get('/appointments/booked-slots', {
          params: { doctorId, date },
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) {
          setBookedSlots(res.data?.data || []);
        }
      } catch {
        if (active) {
          setBookedSlots([]);
        }
      }
    }
    fetchBookedSlots();
    return () => {
      active = false;
    };
  }, [doctorId, date, token, bookingResult]);

  // Derived strictly during render (not stored in separate useState)
  const selectedDoctor = doctors.find((d) => d._id === doctorId) || null;
  const payableFee = selectedDoctor
    ? calculatePayableFee(selectedDoctor.consultationFee, visitType)
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingResult(null);
    setSubmitting(true);

    try {
      const res = await api.post(
        '/appointments',
        { doctorId, date, timeSlot, visitType, notes },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBookingResult({
        appointmentNo: res.data.appointmentNo || res.data.data?.appointmentNo,
        data: res.data.data,
      });
      setNotes('');
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setBookingError(
        err.response?.data?.message || 'Unable to book appointment. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Schedule Visit</span>
          <h1>Book an Appointment</h1>
          <p className="muted">
            Choose a specialist, visit date, time slot, and consultation mode.
          </p>
        </div>
        <Link to="/my-appointments" className="btn btn-outline">
          View My Appointments
        </Link>
      </div>

      {doctorLoadError && (
        <div className="alert alert-error" role="alert">
          {doctorLoadError}
        </div>
      )}

      {loadingDoctors ? (
        <div className="loading-card">
          <div className="spinner" aria-hidden="true" />
          <span>Loading clinic doctors and consultation fees…</span>
        </div>
      ) : (
        <div className="booking-grid">
          <form onSubmit={handleSubmit} className="panel-card form-stack">
            <div className="form-group">
              <label htmlFor="doctor">Specialist Doctor</label>
              <select
                id="doctor"
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setBookingError('');
                  setBookingResult(null);
                }}
                required
              >
                <option value="" disabled>
                  -- Select a doctor --
                </option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                    {!doc.isAvailable ? ' [Unavailable]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="date">Appointment Date</label>
                <input
                  id="date"
                  type="date"
                  min={getTodayInputDate()}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setBookingError('');
                    setBookingResult(null);
                  }}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="visitType">Visit Type</label>
                <select
                  id="visitType"
                  value={visitType}
                  onChange={(e) => setVisitType(e.target.value)}
                >
                  <option value="in-person">In-Person Visit</option>
                  <option value="video">Video Consultation (20% off)</option>
                </select>
              </div>
            </div>

            <div className="visit-toggle-grid" role="group" aria-label="Visit mode quick select">
              <button
                type="button"
                className={`visit-option ${visitType === 'in-person' ? 'selected' : ''}`}
                onClick={() => setVisitType('in-person')}
              >
                <span className="visit-option-title">In-Person Clinic Visit</span>
                <span className="visit-option-sub">100% standard consultation fee</span>
              </button>
              <button
                type="button"
                className={`visit-option ${visitType === 'video' ? 'selected' : ''}`}
                onClick={() => setVisitType('video')}
              >
                <span className="visit-option-title">Video Consultation</span>
                <span className="visit-option-sub">80% fee (20% tele-visit discount)</span>
              </button>
            </div>

            <div className="form-group">
              <label htmlFor="timeSlot">Time Slot</label>
              <select
                id="timeSlot"
                value={timeSlot}
                onChange={(e) => {
                  setTimeSlot(e.target.value);
                  setBookingError('');
                }}
                required
              >
                {TIME_SLOTS.map((slot) => {
                  const isTaken = bookedSlots.includes(slot);
                  return (
                    <option key={slot} value={slot}>
                      {slot} {isTaken ? '(Booked)' : '(Available)'}
                    </option>
                  );
                })}
              </select>

              <div className="slot-pills" aria-label="Quick slot selector">
                {TIME_SLOTS.map((slot) => {
                  const isTaken = bookedSlots.includes(slot);
                  const isSelected = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`slot-pill ${isSelected ? 'selected' : ''} ${
                        isTaken ? 'taken' : ''
                      }`}
                      onClick={() => {
                        setTimeSlot(slot);
                        setBookingError('');
                      }}
                    >
                      <span>{slot}</span>
                      <span className="slot-tag">{isTaken ? 'Taken' : 'Open'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="notes">Clinical Notes / Symptoms (Optional)</label>
              <textarea
                id="notes"
                rows={2}
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief reason for visit..."
              />
            </div>

            {bookingError && (
              <div className="alert alert-error" role="alert">
                {bookingError}
              </div>
            )}

            {bookingResult && (
              <div className="alert alert-success" role="status">
                <strong>Appointment Confirmed.</strong> Reference:{' '}
                <span className="mono">{bookingResult.appointmentNo}</span>.{' '}
                <Link to="/my-appointments" className="inline-link">
                  View in My Appointments →
                </Link>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? 'Confirming Booking…' : 'Confirm Appointment'}
            </button>
          </form>

          <aside className="panel-card summary-card">
            <span className="eyebrow">Live Calculation</span>
            <h2>Booking Summary</h2>
            {selectedDoctor ? (
              <div className="summary-list">
                <div className="summary-row">
                  <span>Specialist</span>
                  <strong>{selectedDoctor.name}</strong>
                </div>
                <div className="summary-row">
                  <span>Specialization</span>
                  <span>{selectedDoctor.specialization}</span>
                </div>
                <div className="summary-row">
                  <span>Availability</span>
                  <span
                    className={`availability-dot ${
                      selectedDoctor.isAvailable ? 'available' : 'unavailable'
                    }`}
                  >
                    {selectedDoctor.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </div>
                <div className="summary-row">
                  <span>Date & Time</span>
                  <span>
                    {formatDateDDMMYYYY(date)} · {timeSlot}
                  </span>
                </div>
                <div className="summary-row">
                  <span>Visit Type</span>
                  <span className="capitalize">{visitType}</span>
                </div>
                <div className="summary-row">
                  <span>Base Consultation Fee</span>
                  <span>₹{selectedDoctor.consultationFee}</span>
                </div>
                <div className="summary-divider" />
                <div className="payable-banner">
                  <span>Payable fee:</span>
                  <strong>₹{payableFee}</strong>
                </div>
                <p className="muted small">
                  {visitType === 'video'
                    ? '20% video consultation reduction applied automatically.'
                    : 'Standard in-clinic consultation fee applies.'}
                </p>
              </div>
            ) : (
              <p className="muted">Choose a doctor to preview fee and slot availability.</p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

export default BookAppointmentPage;
