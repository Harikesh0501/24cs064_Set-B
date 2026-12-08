import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  TIME_SLOTS,
  calculatePayableFee,
  formatDateDDMMYYYY,
  getTodayInputDate,
} from '../constants/appointment';

function BookAppointmentPage() {
  const { token, user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const preselectedDoctorId = location.state?.preselectedDoctorId || '';
  const preselectedVisitType = location.state?.preselectedVisitType || '';

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorLoadError, setDoctorLoadError] = useState('');
  const [cacheMeta, setCacheMeta] = useState({ status: '', latencyMs: null });
  const [selectedDepartment, setSelectedDepartment] = useState('All');

  const [doctorId, setDoctorId] = useState(preselectedDoctorId);
  const [date, setDate] = useState(getTodayInputDate);
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState(
    preselectedVisitType === 'video' ? 'video' : 'in-person'
  );
  const [notes, setNotes] = useState('');

  const [bookedSlots, setBookedSlots] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingResult, setBookingResult] = useState(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const loadDoctors = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoadingDoctors(true);
      setDoctorLoadError('');
      const start = performance.now();
      try {
        const res = await api.get('/doctors');
        const latencyMs = Math.round(performance.now() - start);
        const cacheStatus = (res.headers?.['x-cache'] || '').toUpperCase();
        setCacheMeta({ status: cacheStatus, latencyMs });

        const list = res.data?.data || [];
        setDoctors(list);

        setDoctorId((prevId) => {
          if (prevId && list.some((d) => d._id === prevId)) return prevId;
          const firstAvailable = list.find((d) => d.isAvailable) || list[0];
          return firstAvailable ? firstAvailable._id : '';
        });

        if (isRefresh && cacheStatus) {
          showToast(`Doctors refreshed (X-Cache: ${cacheStatus} · ${latencyMs} ms)`);
        }
      } catch {
        setDoctorLoadError('Unable to load doctors list. Please refresh and try again.');
      } finally {
        setLoadingDoctors(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadDoctors(false);
  }, [loadDoctors]);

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

  const departments = ['All', ...new Set(doctors.map((d) => d.specialization))];
  const visibleDoctors =
    selectedDepartment === 'All'
      ? doctors
      : doctors.filter((d) => d.specialization === selectedDepartment);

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
      const apptNo = res.data.appointmentNo || res.data.data?.appointmentNo;
      setBookingResult({
        appointmentNo: apptNo,
        data: res.data.data,
      });
      setNotes('');
      showToast(`Appointment ${apptNo} booked successfully`, 'success');
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      const msg = err.response?.data?.message || 'Unable to book appointment. Please try again.';
      setBookingError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyBookingRef = async () => {
    if (!bookingResult?.appointmentNo) return;
    try {
      await navigator.clipboard.writeText(bookingResult.appointmentNo);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 1500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section className="page-container">
      <div className="page-header no-print">
        <div>
          <span className="eyebrow">Schedule Visit</span>
          <h1>Book an Appointment</h1>
          <p className="muted">
            Filter by speciality, inspect live slot availability, and verify your consultation fee.
          </p>
        </div>
        <div className="header-actions">
          {cacheMeta.status && (
            <span className="cache-badge" title="Response header X-Cache from GET /api/v1/doctors">
              X-Cache: <strong>{cacheMeta.status}</strong>
              {cacheMeta.latencyMs !== null && ` · ${cacheMeta.latencyMs}ms`}
            </span>
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => loadDoctors(true)}
          >
            Refresh Doctors
          </button>
          <Link to="/my-appointments" className="btn btn-outline">
            My Appointments
          </Link>
        </div>
      </div>

      {doctorLoadError && (
        <div className="alert alert-error no-print" role="alert">
          {doctorLoadError}
        </div>
      )}

      {loadingDoctors ? (
        <div className="loading-card no-print">
          <div className="spinner" aria-hidden="true" />
          <span>Loading clinic doctors and consultation fees…</span>
        </div>
      ) : (
        <div className="booking-grid">
          <form onSubmit={handleSubmit} className="panel-card form-stack no-print">
            <div className="form-group">
              <div className="label-row">
                <label htmlFor="doctor">Specialist Doctor</label>
                <span className="muted small">{visibleDoctors.length} listed</span>
              </div>

              <div className="dept-pills" role="group" aria-label="Filter doctors by specialization">
                {departments.map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    className={`queue-tab ${selectedDepartment === dept ? 'active' : ''}`}
                    onClick={() => setSelectedDepartment(dept)}
                  >
                    {dept}
                  </button>
                ))}
              </div>

              <div className="doctor-picker-grid">
                {visibleDoctors.map((doc) => {
                  const isSelected = doc._id === doctorId;
                  return (
                    <button
                      key={doc._id}
                      type="button"
                      className={`doctor-pick-card ${isSelected ? 'selected' : ''} ${
                        !doc.isAvailable ? 'unavailable-card' : ''
                      }`}
                      onClick={() => {
                        setDoctorId(doc._id);
                        setBookingError('');
                        setBookingResult(null);
                      }}
                    >
                      <div className="pick-top">
                        <strong>{doc.name}</strong>
                        <span className="pick-fee">₹{doc.consultationFee}</span>
                      </div>
                      <div className="pick-bottom">
                        <span>{doc.specialization}</span>
                        <span className="pick-status">
                          {doc.isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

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
              <div className="alert alert-success confirmation-box" role="status">
                <div>
                  <strong>Appointment Confirmed.</strong> Reference:{' '}
                  <span className="mono">{bookingResult.appointmentNo}</span>
                </div>
                <div className="confirmation-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleCopyBookingRef}
                  >
                    {copiedRef ? 'Copied!' : 'Copy ID'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => window.print()}
                  >
                    Print Slip
                  </button>
                  <Link to="/my-appointments" className="inline-link">
                    My Appointments →
                  </Link>
                </div>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? 'Confirming Booking…' : 'Confirm Appointment'}
            </button>
          </form>

          <aside className="panel-card summary-card print-slip">
            <div className="print-only-header">
              <h2>MediSlot Clinic — Appointment Slip</h2>
              <p>Patient: {user?.name || 'Patient'}</p>
            </div>
            <span className="eyebrow no-print">Live Calculation</span>
            <h2 className="no-print">Booking Summary</h2>
            {selectedDoctor ? (
              <div className="summary-list">
                {bookingResult?.appointmentNo && (
                  <div className="summary-row">
                    <span>Reference No.</span>
                    <strong className="mono">{bookingResult.appointmentNo}</strong>
                  </div>
                )}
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
